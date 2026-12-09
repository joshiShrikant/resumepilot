package com.resumepilot.autoapply;

import java.net.URI;
import java.util.Locale;

public final class AtsPlatformDetector {

    private AtsPlatformDetector() {
    }

    public static String detect(String url) {
        if (url == null || url.isBlank()) {
            return "GENERIC";
        }
        String lower = url.toLowerCase(Locale.ROOT);
        String host = extractHost(lower);

        if (host.contains("greenhouse.io") || lower.contains("gh_jid=")) {
            return "GREENHOUSE";
        }
        if (host.contains("lever.co")) {
            return "LEVER";
        }
        if (host.contains("ashbyhq.com")) {
            return "ASHBY";
        }
        if (host.contains("smartrecruiters.com")) {
            return "SMARTRECRUITERS";
        }
        if (host.contains("myworkdayjobs.com") || host.contains("myworkdaysite.com") || lower.contains("workday")) {
            return "WORKDAY";
        }
        if (host.contains("linkedin.com")) {
            return "LINKEDIN";
        }
        if (host.contains("indeed.com")) {
            return "INDEED";
        }
        if (host.contains("workable.com")) {
            return "WORKABLE";
        }
        if (host.contains("icims.com")) {
            return "ICIMS";
        }
        if (host.contains("bamboohr.com")) {
            return "BAMBOOHR";
        }
        return "GENERIC";
    }

    public static String resolveApplyUrl(String url, String extractedApplyUrl, String platform) {
        String candidate = (extractedApplyUrl != null && !extractedApplyUrl.isBlank())
                ? extractedApplyUrl.trim()
                : (url != null ? url.trim() : "");
        if ("LEVER".equals(platform) && candidate.matches("^https?://jobs(\\.eu)?\\.lever\\.co/[^/]+/[^/?#]+/?$")) {
            return candidate.replaceAll("/+$", "") + "/apply";
        }
        if ("ASHBY".equals(platform) && candidate.matches("^https?://jobs\\.ashbyhq\\.com/[^/]+/[^/?#]+/?$")) {
            return candidate.replaceAll("/+$", "") + "/application";
        }
        return candidate;
    }

    public static String describeCoPilotSupport(String platform) {
        return switch (platform) {
            case "GREENHOUSE" -> "High Co-Pilot support: auto-fills profile, attaches PDFs, drafts custom questions, stops before CAPTCHA/email code & Submit.";
            case "LEVER" -> "High Co-Pilot support: auto-fills contact/links/custom questions and attaches PDF resume directly on /apply.";
            case "ASHBY" -> "High Co-Pilot support: fills React form fields & file uploads; review any custom screening questions before Submit.";
            case "SMARTRECRUITERS" -> "Good Co-Pilot support: fills personal details & attaches resume; review multi-step screening before Submit.";
            case "WORKDAY" -> "Assisted Co-Pilot support: sign in to the employer's Workday portal first, then run Extension Auto-Fill on each step.";
            case "LINKEDIN" -> "Co-Pilot Tab Capture + Easy Apply helper: capture JD from your active tab without headless bots, review & submit manually.";
            case "INDEED" -> "Co-Pilot Tab Capture + Apply form helper: open in your signed-in browser, capture JD/fill form, and submit manually.";
            default -> "Standard Co-Pilot support: fills matched profile fields, attaches PDF resume when present, and provides 1-click AI answers.";
        };
    }

    private static String extractHost(String lowerUrl) {
        try {
            URI uri = URI.create(lowerUrl);
            return uri.getHost() != null ? uri.getHost() : lowerUrl;
        } catch (Exception e) {
            return lowerUrl;
        }
    }
}
