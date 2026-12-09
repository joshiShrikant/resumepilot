package com.resumepilot.auth.dto;

public record UserSummaryDto(
        Long id,
        String email,
        String fullName,
        String role
) {
}

