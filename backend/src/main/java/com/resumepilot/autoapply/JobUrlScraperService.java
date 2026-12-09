package com.resumepilot.autoapply;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.ScrapedJobNormalizationResult;
import com.resumepilot.autoapply.dto.AutoApplyDtos.ScrapedJobPreviewDto;
import com.resumepilot.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Fetches public job posting URLs safely (with SSRF checks) and extracts structured job details
 * using ATS APIs (where public), Schema.org JobPosting JSON-LD, OpenGraph metadata, and AI normalization.
 * Honestly reports BLOCKED/PARTIAL status when sites enforce Cloudflare/CAPTCHA/auth walls or JS-only rendering.
 */
@Slf4j
@Service
public class JobUrlScraperService {

    @FunctionalInterface
    public interface HttpFetcher {
        FetchedResponse fetch(URI uri) throws Exception;
    }

    @FunctionalInterface
    public interface HostResolver {
        InetAddress[] resolveAll(String host) throws Exception;
    }

    public record FetchedResponse(int statusCode, String body, Map<String, List<String>> headers) {
    }

    private static final int MAX_REDIRECTS = 3;
    private static final int MAX_BODY_CHARS = 1_200_000;
    private static final Pattern GREENHOUSE_JOB_URL = Pattern.compile(
            "^https?://(?:boards|job-boards)(?:\\.eu)?\\.greenhouse\\.io/([^/]+)/jobs/(\\d+).*",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern JSON_LD_PATTERN = Pattern.compile(
            "<script[^>]+type=[\"']application/ld\\+json[\"'][^>]*>(.*?)</script>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern TITLE_TAG_PATTERN = Pattern.compile(
            "<title[^>]*>(.*?)</title>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern META_TAG_PATTERN = Pattern.compile(
            "<meta\\b([^>]+)>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern ANCHOR_TAG_PATTERN = Pattern.compile(
            "<a\\b([^>]*)href=[\"']([^\"'#]+)[\"']([^>]*)>(.*?)</a>",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern ATTR_PATTERN = Pattern.compile(
            "([a-zA-Z0-9_:-]+)\\s*=\\s*([\"'])(.*?)\\2",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );
    private static final Pattern HTML_ENTITY_DEC = Pattern.compile("&#(\\d+);");
    private static final Pattern HTML_ENTITY_HEX = Pattern.compile("&#x([0-9a-fA-F]+);");

    private final ObjectMapper objectMapper;
    private final AIProvider aiProvider;
    private final HttpFetcher httpFetcher;
    private final HostResolver hostResolver;

    @Autowired
    public JobUrlScraperService(ObjectMapper objectMapper, AIProvider aiProvider) {
        this(objectMapper, aiProvider, defaultHttpFetcher(), InetAddress::getAllByName);
    }

    JobUrlScraperService(
            ObjectMapper objectMapper,
            AIProvider aiProvider,
            HttpFetcher httpFetcher,
            HostResolver hostResolver
    ) {
        this.objectMapper = objectMapper;
        this.aiProvider = aiProvider;
        this.httpFetcher = httpFetcher;
        this.hostResolver = hostResolver;
    }

    public ScrapedJobPreviewDto inspectUrl(String rawUrl, Long userId) {
        String sourceUrl = normalizeHttpUrl(rawUrl);
        URI validatedUri = validateSafePublicUri(sourceUrl);
        String platform = AtsPlatformDetector.detect(sourceUrl);
        String supportNote = AtsPlatformDetector.describeCoPilotSupport(platform);

        // Try public Greenhouse Job Board JSON API first when URL matches Greenhouse pattern
        if ("GREENHOUSE".equals(platform)) {
            ScrapedJobPreviewDto ghResult = tryGreenhousePublicApi(sourceUrl, platform, supportNote);
            if (ghResult != null) {
                return ghResult;
            }
        }

        FetchedResponse fetched;
        try {
            fetched = fetchWithSafeRedirects(validatedUri);
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            log.info("Could not fetch job URL '{}': {}", sourceUrl, ex.getMessage());
            String applyUrl = AtsPlatformDetector.resolveApplyUrl(sourceUrl, null, platform);
            return new ScrapedJobPreviewDto(
                    sourceUrl,
                    applyUrl,
                    platform,
                    supportNote,
                    "BLOCKED",
                    "Could not reach the URL directly from server (" + ex.getMessage() + "). Paste the job description below or use the Chrome Co-Pilot Extension 'Capture Job' button on your open tab.",
                    inferCompanyFromUrl(sourceUrl),
                    "",
                    "",
                    "",
                    "",
                    List.of()
            );
        }

        int code = fetched.statusCode();
        String body = fetched.body() == null ? "" : fetched.body();
        String lowerBody = body.toLowerCase(Locale.ROOT);

        if (code == 401 || code == 403 || code == 429 || looksBlockedOrAuthWalled(lowerBody)) {
            String applyUrl = AtsPlatformDetector.resolveApplyUrl(sourceUrl, null, platform);
            return new ScrapedJobPreviewDto(
                    sourceUrl,
                    applyUrl,
                    platform,
                    supportNote,
                    "BLOCKED",
                    "This site uses bot protection, CAPTCHA, or requires login (HTTP " + code + "). Paste the job description manually below or open the link in Chrome and click 'Capture Job' in the ResumePilot Co-Pilot extension.",
                    inferCompanyFromUrl(sourceUrl),
                    "",
                    "",
                    "",
                    "",
                    List.of()
            );
        }

        if (code < 200 || code >= 400 || body.isBlank()) {
            String applyUrl = AtsPlatformDetector.resolveApplyUrl(sourceUrl, null, platform);
            return new ScrapedJobPreviewDto(
                    sourceUrl,
                    applyUrl,
                    platform,
                    supportNote,
                    "PARTIAL",
                    "Received HTTP " + code + " with minimal content. Paste the job description below or capture it in Chrome.",
                    inferCompanyFromUrl(sourceUrl),
                    "",
                    "",
                    "",
                    "",
                    List.of()
            );
        }

        JsonLdJobData jsonLd = extractJsonLdJobPosting(body);
        Map<String, String> metas = extractMetaTags(body);
        String pageTitle = extractHtmlTitle(body);
        String extractedApplyUrl = findApplyLink(body, validatedUri);
        String resolvedApplyUrl = AtsPlatformDetector.resolveApplyUrl(sourceUrl, extractedApplyUrl, platform);

        String companyHint = firstNonBlank(
                jsonLd.company(),
                metas.get("og:site_name"),
                inferCompanyFromTitle(pageTitle),
                inferCompanyFromUrl(sourceUrl)
        );
        String titleHint = firstNonBlank(
                jsonLd.title(),
                metas.get("og:title"),
                cleanPageTitle(pageTitle, companyHint)
        );
        String locationHint = firstNonBlank(jsonLd.location(), "");
        String employmentHint = firstNonBlank(jsonLd.employmentType(), "");

        boolean hasStructuredJsonLd = !jsonLd.description().isBlank();
        String rawText = hasStructuredJsonLd
                ? jsonLd.description()
                : extractReadableBodyText(body);

        int minLength = hasStructuredJsonLd ? 30 : 80;
        if (rawText.length() < minLength) {
            return new ScrapedJobPreviewDto(
                    sourceUrl,
                    resolvedApplyUrl,
                    platform,
                    supportNote,
                    "PARTIAL",
                    "This career site loads content via client-side JavaScript or auth. Paste the job description below or capture it directly from your active Chrome tab.",
                    companyHint,
                    titleHint,
                    locationHint,
                    employmentHint,
                    rawText,
                    List.of()
            );
        }

        String finalCompany = companyHint;
        String finalTitle = titleHint;
        String finalLocation = locationHint;
        String finalEmployment = employmentHint;
        String finalDesc = rawText;

        try {
            ScrapedJobNormalizationResult normalized = aiProvider.normalizeScrapedJobPosting(
                    rawText, companyHint, titleHint, locationHint, sourceUrl, userId
            );
            if (normalized != null) {
                finalCompany = firstNonBlank(normalized.companyName(), finalCompany);
                finalTitle = firstNonBlank(normalized.jobTitle(), finalTitle);
                finalLocation = firstNonBlank(normalized.jobLocation(), finalLocation);
                finalEmployment = firstNonBlank(normalized.employmentType(), finalEmployment);
                if (normalized.cleanDescriptionText() != null && normalized.cleanDescriptionText().length() >= minLength) {
                    finalDesc = normalized.cleanDescriptionText();
                }
            }
        } catch (Exception ex) {
            log.debug("AI normalization fallback to raw scraped text: {}", ex.getMessage());
        }

        return new ScrapedJobPreviewDto(
                sourceUrl,
                resolvedApplyUrl,
                platform,
                supportNote,
                "SCRAPED",
                "Extracted job posting (" + platform + "). Review details and click 'Prepare Auto-Apply Packet'.",
                finalCompany,
                finalTitle,
                finalLocation,
                finalEmployment,
                finalDesc,
                List.of()
        );
    }

    private ScrapedJobPreviewDto tryGreenhousePublicApi(String sourceUrl, String platform, String supportNote) {
        Matcher m = GREENHOUSE_JOB_URL.matcher(sourceUrl);
        if (!m.matches()) {
            return null;
        }
        String boardToken = m.group(1);
        String jobId = m.group(2);
        String apiHost = sourceUrl.toLowerCase(Locale.ROOT).contains("job-boards.eu.")
                ? "https://boards-api.eu.greenhouse.io"
                : "https://boards-api.greenhouse.io";
        String apiUrl = apiHost + "/v1/boards/" + boardToken + "/jobs/" + jobId + "?questions=true";

        try {
            URI apiUri = validateSafePublicUri(apiUrl);
            FetchedResponse res = fetchWithSafeRedirects(apiUri);
            if (res.statusCode() != 200 || res.body() == null || res.body().isBlank()) {
                return null;
            }
            JsonNode root = objectMapper.readTree(res.body());
            String title = root.path("title").asText("").trim();
            String company = root.path("company_name").asText("").trim();
            if (company.isBlank()) {
                company = formatSlugAsName(boardToken);
            }
            String location = root.path("location").path("name").asText("").trim();
            String absoluteUrl = root.path("absolute_url").asText("").trim();
            String contentHtml = decodeHtmlEntities(root.path("content").asText(""));
            String cleanDescription = htmlToPlainText(contentHtml);
            if (title.isBlank() && cleanDescription.isBlank()) {
                return null;
            }

            List<String> detectedQuestions = new ArrayList<>();
            JsonNode questionsNode = root.path("questions");
            if (questionsNode.isArray()) {
                for (JsonNode qNode : questionsNode) {
                    String label = htmlToPlainText(qNode.path("label").asText("")).trim();
                    if (!label.isBlank() && !isTrivialProfileQuestionLabel(label)) {
                        detectedQuestions.add(label);
                    }
                }
            }

            String applyUrl = !absoluteUrl.isBlank() ? absoluteUrl : sourceUrl;
            if (!applyUrl.contains("#app")) {
                applyUrl = applyUrl + "#app";
            }

            return new ScrapedJobPreviewDto(
                    sourceUrl,
                    applyUrl,
                    platform,
                    supportNote,
                    "SCRAPED",
                    "Loaded structured job details & " + detectedQuestions.size() + " custom application question(s) directly from Greenhouse.",
                    company,
                    title,
                    location,
                    "",
                    cleanDescription,
                    detectedQuestions
            );
        } catch (Exception ex) {
            log.debug("Greenhouse JSON API fallback to HTML for '{}': {}", sourceUrl, ex.getMessage());
            return null;
        }
    }

    private FetchedResponse fetchWithSafeRedirects(URI initialUri) throws Exception {
        URI current = initialUri;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            validateSafePublicUri(current.toString());
            FetchedResponse res = httpFetcher.fetch(current);
            if (res.statusCode() >= 300 && res.statusCode() < 400 && res.headers() != null) {
                String location = res.headers().entrySet().stream()
                        .filter(e -> e.getKey() != null && e.getKey().equalsIgnoreCase("location"))
                        .flatMap(e -> e.getValue().stream())
                        .findFirst()
                        .orElse(null);
                if (location == null || location.isBlank()) {
                    return res;
                }
                current = current.resolve(location.trim());
                continue;
            }
            return res;
        }
        throw new BadRequestException("Too many redirects while inspecting job URL");
    }

    public URI validateSafePublicUri(String rawUrl) {
        URI uri;
        try {
            uri = URI.create(rawUrl.trim());
        } catch (Exception e) {
            throw new BadRequestException("Invalid job URL format");
        }
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new BadRequestException("Only HTTP and HTTPS job URLs are supported");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BadRequestException("Job URL must include a valid host name");
        }
        String lowerHost = host.toLowerCase(Locale.ROOT);
        if ("localhost".equals(lowerHost) || lowerHost.endsWith(".localhost")
                || lowerHost.endsWith(".local") || lowerHost.endsWith(".internal")) {
            throw new BadRequestException("Private or local network URLs are not permitted");
        }
        try {
            InetAddress[] addresses = hostResolver.resolveAll(host);
            if (addresses == null || addresses.length == 0) {
                throw new BadRequestException("Could not resolve host: " + host);
            }
            for (InetAddress addr : addresses) {
                if (isPrivateOrUnsafeAddress(addr)) {
                    throw new BadRequestException("Access to private or internal network addresses is blocked");
                }
            }
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadRequestException("Could not resolve host '" + host + "': " + ex.getMessage());
        }
        return uri;
    }

    private boolean isPrivateOrUnsafeAddress(InetAddress addr) {
        if (addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] bytes = addr.getAddress();
        if (bytes.length == 4) {
            int b0 = bytes[0] & 0xFF;
            int b1 = bytes[1] & 0xFF;
            // 100.64.0.0/10 (Carrier-grade NAT), 0.0.0.0/8, 169.254.0.0/16
            if (b0 == 0 || (b0 == 100 && b1 >= 64 && b1 <= 127) || (b0 == 169 && b1 == 254)) {
                return true;
            }
        } else if (bytes.length == 16) {
            // Unique Local Address fc00::/7
            int b0 = bytes[0] & 0xFE;
            if (b0 == 0xFC) {
                return true;
            }
        }
        return false;
    }

    private String normalizeHttpUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BadRequestException("Job URL cannot be empty");
        }
        String trimmed = raw.trim();
        if (!trimmed.toLowerCase(Locale.ROOT).startsWith("http://")
                && !trimmed.toLowerCase(Locale.ROOT).startsWith("https://")) {
            trimmed = "https://" + trimmed;
        }
        return trimmed;
    }

    private boolean looksBlockedOrAuthWalled(String lowerBody) {
        return lowerBody.contains("cf-browser-verification")
                || lowerBody.contains("attention required! | cloudflare")
                || lowerBody.contains("just a moment...")
                || lowerBody.contains("verify you are human")
                || lowerBody.contains("authwall")
                || (lowerBody.contains("sign in to linkedin") && lowerBody.length() < 80_000);
    }

    private JsonLdJobData extractJsonLdJobPosting(String html) {
        Matcher matcher = JSON_LD_PATTERN.matcher(html);
        while (matcher.find()) {
            String rawJson = matcher.group(1).trim();
            if (rawJson.isBlank()) continue;
            try {
                JsonNode root = objectMapper.readTree(rawJson);
                JsonNode posting = findJobPostingNode(root, 0);
                if (posting != null) {
                    String title = posting.path("title").asText("").trim();
                    String company = posting.path("hiringOrganization").path("name").asText("").trim();
                    String employmentType = extractTextOrArray(posting.path("employmentType"));
                    String location = extractJobLocation(posting.path("jobLocation"));
                    String description = htmlToPlainText(decodeHtmlEntities(posting.path("description").asText("")));
                    return new JsonLdJobData(company, title, location, employmentType, description);
                }
            } catch (Exception ignored) {
                // Continue scanning other script tags
            }
        }
        return new JsonLdJobData("", "", "", "", "");
    }

    private JsonNode findJobPostingNode(JsonNode node, int depth) {
        if (node == null || depth > 5) return null;
        if (node.isArray()) {
            for (JsonNode child : node) {
                JsonNode found = findJobPostingNode(child, depth + 1);
                if (found != null) return found;
            }
            return null;
        }
        if (node.isObject()) {
            JsonNode typeNode = node.path("@type");
            if (typeNode.isTextual() && "JobPosting".equalsIgnoreCase(typeNode.asText())) {
                return node;
            }
            if (typeNode.isArray()) {
                for (JsonNode t : typeNode) {
                    if ("JobPosting".equalsIgnoreCase(t.asText())) {
                        return node;
                    }
                }
            }
            if (node.has("@graph")) {
                return findJobPostingNode(node.get("@graph"), depth + 1);
            }
        }
        return null;
    }

    private String extractJobLocation(JsonNode locNode) {
        if (locNode == null || locNode.isMissingNode() || locNode.isNull()) return "";
        if (locNode.isArray() && !locNode.isEmpty()) {
            locNode = locNode.get(0);
        }
        if (locNode.isTextual()) return locNode.asText("").trim();
        JsonNode addr = locNode.path("address");
        if (addr.isMissingNode() || addr.isNull()) {
            return locNode.path("name").asText("").trim();
        }
        List<String> parts = new ArrayList<>();
        for (String key : List.of("addressLocality", "addressRegion", "addressCountry")) {
            String val = addr.path(key).asText("").trim();
            if (!val.isBlank()) {
                parts.add(val);
            }
        }
        return String.join(", ", parts);
    }

    private String extractTextOrArray(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) return "";
        if (node.isTextual()) return node.asText("").trim();
        if (node.isArray() && !node.isEmpty()) {
            List<String> items = new ArrayList<>();
            for (JsonNode n : node) {
                if (n.isTextual() && !n.asText().isBlank()) items.add(n.asText().trim());
            }
            return String.join(", ", items);
        }
        return "";
    }

    private Map<String, String> extractMetaTags(String html) {
        Map<String, String> map = new HashMap<>();
        Matcher metaMatcher = META_TAG_PATTERN.matcher(html);
        while (metaMatcher.find()) {
            String attrs = metaMatcher.group(1);
            String key = null;
            String content = null;
            Matcher attrMatcher = ATTR_PATTERN.matcher(attrs);
            while (attrMatcher.find()) {
                String name = attrMatcher.group(1).toLowerCase(Locale.ROOT);
                String val = decodeHtmlEntities(attrMatcher.group(3)).trim();
                if ("property".equals(name) || "name".equals(name)) {
                    key = val.toLowerCase(Locale.ROOT);
                } else if ("content".equals(name)) {
                    content = val;
                }
            }
            if (key != null && content != null && !content.isBlank()) {
                map.putIfAbsent(key, content);
            }
        }
        return map;
    }

    private String extractHtmlTitle(String html) {
        Matcher m = TITLE_TAG_PATTERN.matcher(html);
        return m.find() ? htmlToPlainText(decodeHtmlEntities(m.group(1))).trim() : "";
    }

    private String findApplyLink(String html, URI baseUri) {
        Matcher m = ANCHOR_TAG_PATTERN.matcher(html);
        String bestFallback = "";
        while (m.find()) {
            String preAttrs = m.group(1) == null ? "" : m.group(1).toLowerCase(Locale.ROOT);
            String href = decodeHtmlEntities(m.group(2)).trim();
            String postAttrs = m.group(3) == null ? "" : m.group(3).toLowerCase(Locale.ROOT);
            String linkText = htmlToPlainText(m.group(4)).toLowerCase(Locale.ROOT).trim();

            if (href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("tel:")) {
                continue;
            }
            String hrefLower = href.toLowerCase(Locale.ROOT);
            boolean pointsToAts = hrefLower.contains("greenhouse.io")
                    || hrefLower.contains("lever.co")
                    || hrefLower.contains("ashbyhq.com")
                    || hrefLower.contains("myworkdayjobs.com")
                    || hrefLower.contains("smartrecruiters.com")
                    || hrefLower.contains("/apply");
            boolean saysApply = linkText.contains("apply now")
                    || linkText.equals("apply")
                    || linkText.contains("apply for this")
                    || preAttrs.contains("apply")
                    || postAttrs.contains("apply");

            if (pointsToAts || saysApply) {
                try {
                    String resolved = baseUri.resolve(href).toString();
                    if (pointsToAts) {
                        return resolved;
                    }
                    if (bestFallback.isBlank()) {
                        bestFallback = resolved;
                    }
                } catch (Exception ignored) {
                    // Ignore malformed relative href
                }
            }
        }
        return bestFallback;
    }

    private String extractReadableBodyText(String html) {
        String body = html
                .replaceAll("(?is)<script\\b[^>]*>.*?</script>", " ")
                .replaceAll("(?is)<style\\b[^>]*>.*?</style>", " ")
                .replaceAll("(?is)<noscript\\b[^>]*>.*?</noscript>", " ")
                .replaceAll("(?is)<svg\\b[^>]*>.*?</svg>", " ")
                .replaceAll("(?is)<nav\\b[^>]*>.*?</nav>", " ")
                .replaceAll("(?is)<footer\\b[^>]*>.*?</footer>", " ");
        return htmlToPlainText(decodeHtmlEntities(body));
    }

    static String htmlToPlainText(String html) {
        if (html == null || html.isBlank()) return "";
        String withNewlines = html
                .replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</(p|div|li|h[1-6]|tr|section|article)>", "\n")
                .replaceAll("(?i)<li\\b[^>]*>", "- ")
                .replaceAll("<[^>]+>", " ");
        return decodeHtmlEntities(withNewlines)
                .replaceAll("[ \\t\\x0B\\f\\r]+", " ")
                .replaceAll("\\n[ \\t]+", "\n")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    private static String decodeHtmlEntities(String input) {
        if (input == null || input.isBlank()) return "";
        String out = input
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&apos;", "'")
                .replace("&nbsp;", " ")
                .replace("&ndash;", "-")
                .replace("&mdash;", "-");

        Matcher dec = HTML_ENTITY_DEC.matcher(out);
        StringBuilder sbDec = new StringBuilder();
        while (dec.find()) {
            try {
                int cp = Integer.parseInt(dec.group(1));
                dec.appendReplacement(sbDec, Matcher.quoteReplacement(new String(Character.toChars(cp))));
            } catch (Exception e) {
                dec.appendReplacement(sbDec, "");
            }
        }
        dec.appendTail(sbDec);

        Matcher hex = HTML_ENTITY_HEX.matcher(sbDec.toString());
        StringBuilder sbHex = new StringBuilder();
        while (hex.find()) {
            try {
                int cp = Integer.parseInt(hex.group(1), 16);
                hex.appendReplacement(sbHex, Matcher.quoteReplacement(new String(Character.toChars(cp))));
            } catch (Exception e) {
                hex.appendReplacement(sbHex, "");
            }
        }
        hex.appendTail(sbHex);
        return sbHex.toString();
    }

    private boolean isTrivialProfileQuestionLabel(String label) {
        String lower = label.toLowerCase(Locale.ROOT).trim();
        return lower.equals("first name") || lower.equals("last name") || lower.equals("email")
                || lower.equals("phone") || lower.equals("resume/cv") || lower.equals("resume")
                || lower.equals("cover letter") || lower.startsWith("linkedin");
    }

    private String inferCompanyFromUrl(String url) {
        try {
            URI uri = URI.create(url);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            String path = uri.getPath() == null ? "" : uri.getPath();
            if (host.contains("greenhouse.io") || host.contains("lever.co") || host.contains("ashbyhq.com")) {
                for (String seg : path.split("/")) {
                    if (!seg.isBlank()) {
                        return formatSlugAsName(seg);
                    }
                }
            }
            if (host.contains("myworkdayjobs.com")) {
                String sub = host.split("\\.")[0];
                return formatSlugAsName(sub);
            }
            String cleanHost = host.replaceFirst("^www\\.", "")
                    .replaceFirst("^careers\\.", "")
                    .replaceFirst("^jobs\\.", "");
            int dot = cleanHost.indexOf('.');
            String core = dot > 0 ? cleanHost.substring(0, dot) : cleanHost;
            return formatSlugAsName(core);
        } catch (Exception e) {
            return "";
        }
    }

    private String inferCompanyFromTitle(String title) {
        if (title == null || title.isBlank()) return "";
        int atIdx = title.toLowerCase(Locale.ROOT).lastIndexOf(" at ");
        if (atIdx > 2 && atIdx + 4 < title.length()) {
            String tail = title.substring(atIdx + 4).split("[|\\-–]")[0].trim();
            if (tail.length() >= 2 && tail.length() <= 60) {
                return tail;
            }
        }
        return "";
    }

    private String cleanPageTitle(String pageTitle, String company) {
        if (pageTitle == null || pageTitle.isBlank()) return "";
        String cleaned = pageTitle.split("[|\\-–]")[0].trim();
        if (company != null && !company.isBlank()) {
            cleaned = cleaned.replaceAll("(?i)\\s+at\\s+" + Pattern.quote(company) + "$", "").trim();
        }
        return cleaned;
    }

    private String formatSlugAsName(String slug) {
        if (slug == null || slug.isBlank()) return "";
        String[] parts = slug.replace("_", "-").split("-");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p.isBlank()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        }
        return sb.toString();
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return "";
    }

    private static HttpFetcher defaultHttpFetcher() {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        return uri -> {
            HttpRequest req = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(12))
                    .header("User-Agent", "Mozilla/5.0 (compatible; ResumePilotCoPilot/1.0)")
                    .header("Accept", "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8")
                    .header("Accept-Language", "en-US,en;q=0.9")
                    .GET()
                    .build();
            HttpResponse<byte[]> response = client.send(req, HttpResponse.BodyHandlers.ofByteArray());
            byte[] raw = response.body() == null ? new byte[0] : response.body();
            String text = new String(raw, 0, Math.min(raw.length, MAX_BODY_CHARS), StandardCharsets.UTF_8);
            return new FetchedResponse(response.statusCode(), text, response.headers().map());
        };
    }

    private record JsonLdJobData(String company, String title, String location, String employmentType, String description) {
    }
}
