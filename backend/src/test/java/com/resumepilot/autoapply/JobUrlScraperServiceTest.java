package com.resumepilot.autoapply;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.AiLoggingService;
import com.resumepilot.ai.MockAIProvider;
import com.resumepilot.ai.prompt.PromptTemplateRegistry;
import com.resumepilot.autoapply.dto.AutoApplyDtos.ScrapedJobPreviewDto;
import com.resumepilot.exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

class JobUrlScraperServiceTest {

    private ObjectMapper objectMapper;
    private AIProvider aiProvider;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        aiProvider = new MockAIProvider(new PromptTemplateRegistry(), mock(AiLoggingService.class));
    }

    @Test
    void blocksPrivateAndLoopbackUrlsAgainstSsrf() {
        JobUrlScraperService service = new JobUrlScraperService(
                objectMapper,
                aiProvider,
                uri -> new JobUrlScraperService.FetchedResponse(200, "<html></html>", Map.of()),
                host -> switch (host) {
                    case "169.254.169.254" -> new InetAddress[]{InetAddress.getByAddress(new byte[]{(byte) 169, (byte) 254, (byte) 169, (byte) 254})};
                    case "internal.corp" -> new InetAddress[]{InetAddress.getByAddress(new byte[]{10, 0, 0, 5})};
                    default -> new InetAddress[]{InetAddress.getByAddress(new byte[]{127, 0, 0, 1})};
                }
        );

        assertThatThrownBy(() -> service.inspectUrl("http://localhost:8082/api/v1/health", 1L))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.inspectUrl("http://169.254.169.254/latest/meta-data", 1L))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.inspectUrl("https://internal.corp/admin", 1L))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.inspectUrl("file:///etc/passwd", 1L))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void extractsStructuredJsonLdAndApplyUrlFromHtml() {
        String html = """
                <html>
                  <head>
                    <title>Senior Backend Engineer at Acme Cloud</title>
                    <script type="application/ld+json">
                    {
                      "@context": "https://schema.org/",
                      "@type": "JobPosting",
                      "title": "Senior Backend Engineer",
                      "hiringOrganization": { "@type": "Organization", "name": "Acme Cloud" },
                      "jobLocation": { "@type": "Place", "address": { "addressLocality": "Berlin", "addressCountry": "Germany" } },
                      "employmentType": "FULL_TIME",
                      "description": "<p>Build resilient Java 21, Spring Boot 3 microservices with MySQL and Docker.</p>"
                    }
                    </script>
                  </head>
                  <body>
                    <a href="https://jobs.lever.co/acme/12345678-1234-1234-1234-123456789abc">Apply Now</a>
                  </body>
                </html>
                """;

        JobUrlScraperService service = publicScraper(uri ->
                new JobUrlScraperService.FetchedResponse(200, html, Map.of()));

        ScrapedJobPreviewDto preview = service.inspectUrl("https://careers.acmecloud.example/jobs/backend", 1L);

        assertThat(preview.scrapeStatus()).isEqualTo("SCRAPED");
        assertThat(preview.companyName()).isEqualTo("Acme Cloud");
        assertThat(preview.jobTitle()).isEqualTo("Senior Backend Engineer");
        assertThat(preview.jobLocation()).isEqualTo("Berlin, Germany");
        assertThat(preview.descriptionText()).contains("Java 21", "Spring Boot 3");
        assertThat(preview.applyUrl()).isEqualTo("https://jobs.lever.co/acme/12345678-1234-1234-1234-123456789abc");
    }

    @Test
    void extractsGreenhousePublicJobAndCustomQuestions() {
        String ghApiJson = """
                {
                  "title": "Staff Java Engineer",
                  "company_name": "FinScale",
                  "location": { "name": "Remote EU" },
                  "absolute_url": "https://boards.greenhouse.io/finscale/jobs/987654",
                  "content": "&lt;p&gt;Architect Spring Boot APIs and Angular web apps for payment settlement.&lt;/p&gt;",
                  "questions": [
                    { "label": "First Name" },
                    { "label": "Why do you want to join FinScale?" },
                    { "label": "Do you require visa sponsorship?" }
                  ]
                }
                """;

        JobUrlScraperService service = publicScraper(uri ->
                new JobUrlScraperService.FetchedResponse(200, ghApiJson, Map.of()));

        ScrapedJobPreviewDto preview = service.inspectUrl("https://boards.greenhouse.io/finscale/jobs/987654", 1L);

        assertThat(preview.atsPlatform()).isEqualTo("GREENHOUSE");
        assertThat(preview.scrapeStatus()).isEqualTo("SCRAPED");
        assertThat(preview.companyName()).isEqualTo("FinScale");
        assertThat(preview.jobTitle()).isEqualTo("Staff Java Engineer");
        assertThat(preview.applyUrl()).isEqualTo("https://boards.greenhouse.io/finscale/jobs/987654#app");
        assertThat(preview.detectedQuestions()).containsExactly(
                "Why do you want to join FinScale?",
                "Do you require visa sponsorship?"
        );
    }

    @Test
    void reportsBlockedHonestlyOnBotProtectionOrHttp403() {
        JobUrlScraperService service = publicScraper(uri ->
                new JobUrlScraperService.FetchedResponse(403, "<html><title>Just a moment...</title></html>", Map.of()));

        ScrapedJobPreviewDto preview = service.inspectUrl("https://www.linkedin.com/jobs/view/123456", 1L);

        assertThat(preview.atsPlatform()).isEqualTo("LINKEDIN");
        assertThat(preview.scrapeStatus()).isEqualTo("BLOCKED");
        assertThat(preview.scrapeMessage()).contains("Capture Job");
    }

    private JobUrlScraperService publicScraper(JobUrlScraperService.HttpFetcher fetcher) {
        return new JobUrlScraperService(
                objectMapper,
                aiProvider,
                fetcher,
                host -> new InetAddress[]{InetAddress.getByAddress(new byte[]{93, (byte) 184, (byte) 216, 34})}
        );
    }
}
