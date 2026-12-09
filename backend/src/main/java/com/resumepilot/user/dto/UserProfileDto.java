package com.resumepilot.user.dto;

public record UserProfileDto(
        String fullName,
        String email,
        String headline,
        String phone,
        String location,
        String linkedinUrl,
        String githubUrl,
        String portfolioUrl,
        String bio,
        String photoUrl
) {
    public UserProfileDto(
            String fullName,
            String email,
            String headline,
            String phone,
            String location,
            String linkedinUrl,
            String githubUrl,
            String portfolioUrl,
            String bio
    ) {
        this(fullName, email, headline, phone, location, linkedinUrl, githubUrl, portfolioUrl, bio, null);
    }
}

