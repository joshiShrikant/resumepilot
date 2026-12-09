package com.resumepilot.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateUserProfileRequest(
        @NotBlank(message = "Full name is required")
        @Size(max = 150)
        String fullName,

        @Size(max = 200)
        String headline,

        @Size(max = 40)
        String phone,

        @Size(max = 150)
        String location,

        @Size(max = 500)
        String linkedinUrl,

        @Size(max = 500)
        String githubUrl,

        @Size(max = 500)
        String portfolioUrl,

        @Size(max = 4000)
        String bio,

        String photoUrl
) {
    public UpdateUserProfileRequest(
            String fullName,
            String headline,
            String phone,
            String location,
            String linkedinUrl,
            String githubUrl,
            String portfolioUrl,
            String bio
    ) {
        this(fullName, headline, phone, location, linkedinUrl, githubUrl, portfolioUrl, bio, null);
    }
}

