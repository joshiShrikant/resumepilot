package com.resumepilot.configuration;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        JwtProperties jwt,
        CorsProperties cors,
        UploadProperties upload,
        AiProperties ai,
        RateLimitProperties rateLimit,
        SecurityProperties security
) {
    public record JwtProperties(
            String secret,
            long accessExpirationMs,
            long refreshExpirationMs,
            String issuer
    ) {
    }

    public record CorsProperties(
            List<String> allowedOrigins
    ) {
    }

    public record UploadProperties(
            String directory,
            long maxSizeBytes
    ) {
    }

    public record AiProperties(
            String provider,
            GeminiProperties gemini
    ) {
        public record GeminiProperties(
                String apiKey,
                String model,
                String baseUrl,
                int timeoutSeconds,
                int maxRetries
        ) {
        }
    }

    public record RateLimitProperties(
            boolean enabled,
            int authRequestsPerMinute,
            int aiRequestsPerMinute
    ) {
    }

    public record SecurityProperties(
            boolean exposeResetTokenInResponse
    ) {
    }
}

