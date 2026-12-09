package com.resumepilot.jobdescription.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class JobDescriptionDtos {

    private JobDescriptionDtos() {
    }

    public record CreateJobDescriptionRequest(
            @NotBlank(message = "Company name is required")
            @Size(max = 200)
            String companyName,

            @NotBlank(message = "Job title is required")
            @Size(max = 200)
            String jobTitle,

            @Size(max = 150)
            String jobLocation,

            @Size(max = 1000)
            String jobUrl,

            @Size(max = 80)
            String employmentType,

            @NotBlank(message = "Job description text is required")
            @Size(min = 30, max = 60000, message = "Job description must be at least 30 characters")
            String descriptionText,

            @Size(max = 4000)
            String additionalInstructions
    ) {
    }

    public record UpdateJobDescriptionRequest(
            @NotBlank(message = "Company name is required")
            @Size(max = 200)
            String companyName,

            @NotBlank(message = "Job title is required")
            @Size(max = 200)
            String jobTitle,

            @Size(max = 150)
            String jobLocation,

            @Size(max = 1000)
            String jobUrl,

            @Size(max = 80)
            String employmentType,

            @NotBlank(message = "Job description text is required")
            @Size(min = 30, max = 60000, message = "Job description must be at least 30 characters")
            String descriptionText,

            @Size(max = 4000)
            String additionalInstructions,

            @Size(max = 40)
            String status
    ) {
    }

    public record JobDescriptionDto(
            Long id,
            String companyName,
            String jobTitle,
            String jobLocation,
            String jobUrl,
            String employmentType,
            String descriptionText,
            String additionalInstructions,
            String sourceFileName,
            String status,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}

