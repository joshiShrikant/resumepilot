package com.resumepilot.configuration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.exception.ErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
@RequiredArgsConstructor
public class RateLimitingFilter extends OncePerRequestFilter {

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (appProperties.rateLimit() == null || !appProperties.rateLimit().enabled()) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        int limit = 0;
        String bucket = null;

        if (path.startsWith("/api/v1/auth/")) {
            limit = Math.max(5, appProperties.rateLimit().authRequestsPerMinute());
            bucket = "auth";
        } else if (path.startsWith("/api/v1/ai/")
                || path.equals("/api/v1/resumes/generate")
                || path.equals("/api/v1/mock-tests/generate")
                || path.endsWith("/regenerate-section")
                || path.equals("/api/v1/master-resume/upload")) {
            limit = Math.max(5, appProperties.rateLimit().aiRequestsPerMinute());
            bucket = "ai";
        }

        if (bucket != null) {
            String key = bucket + ":" + resolveClientIp(request);
            if (!allowRequest(key, limit)) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                ErrorResponse error = new ErrorResponse(
                        Instant.now(),
                        HttpStatus.TOO_MANY_REQUESTS.value(),
                        HttpStatus.TOO_MANY_REQUESTS.getReasonPhrase(),
                        "RATE_LIMIT_EXCEEDED",
                        "Too many requests. Please wait a minute before trying again.",
                        path,
                        null
                );
                objectMapper.writeValue(response.getOutputStream(), error);
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean allowRequest(String key, int maxPerMinute) {
        long nowMinute = Instant.now().getEpochSecond() / 60;
        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || existing.minuteWindow != nowMinute) {
                return new WindowCounter(nowMinute);
            }
            return existing;
        });
        return counter.count.incrementAndGet() <= maxPerMinute;
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private static final class WindowCounter {
        final long minuteWindow;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long minuteWindow) {
            this.minuteWindow = minuteWindow;
        }
    }
}

