package com.resumepilot.masterresume.dto;

import com.resumepilot.ai.dto.AiResumeModels.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class MasterResumeDtos {

    private MasterResumeDtos() {
    }

    public record PersonalDetailsPayload(
            @Size(max = 150) String fullName,
            @Size(max = 255) String email,
            @Size(max = 40) String phone,
            @Size(max = 150) String location,
            @Size(max = 500) String linkedinUrl,
            @Size(max = 500) String githubUrl,
            @Size(max = 500) String portfolioUrl,
            String photoUrl,
            Boolean includePhoto
    ) {
        public PersonalDetailsPayload(
                String fullName,
                String email,
                String phone,
                String location,
                String linkedinUrl,
                String githubUrl,
                String portfolioUrl
        ) {
            this(fullName, email, phone, location, linkedinUrl, githubUrl, portfolioUrl, null, false);
        }
    }

    public record SkillPayload(
            Long id,
            @NotBlank @Size(max = 80) String category,
            @NotBlank @Size(max = 150) String skillName,
            @Size(max = 40) String proficiencyLevel,
            BigDecimal yearsOfExperience,
            Integer displayOrder
    ) {
    }

    public record ExperiencePayload(
            Long id,
            @NotBlank @Size(max = 200) String companyName,
            @NotBlank @Size(max = 200) String jobTitle,
            @Size(max = 150) String location,
            @Size(max = 40) String startDate,
            @Size(max = 40) String endDate,
            boolean current,
            List<String> responsibilities,
            List<String> achievements,
            List<String> technologies,
            Integer displayOrder
    ) {
    }

    public record ProjectPayload(
            Long id,
            @NotBlank @Size(max = 200) String projectName,
            @Size(max = 150) String role,
            @Size(max = 5000) String description,
            @Size(max = 40) String startDate,
            @Size(max = 40) String endDate,
            boolean current,
            List<String> technologies,
            List<String> responsibilities,
            List<String> achievements,
            @Size(max = 500) String projectUrl,
            Integer displayOrder
    ) {
    }

    public record EducationPayload(
            Long id,
            @NotBlank @Size(max = 255) String institution,
            @NotBlank @Size(max = 200) String degree,
            @Size(max = 200) String fieldOfStudy,
            @Size(max = 150) String location,
            @Size(max = 40) String startDate,
            @Size(max = 40) String endDate,
            @Size(max = 30) String gpa,
            @Size(max = 255) String honors,
            Integer displayOrder
    ) {
    }

    public record CertificationPayload(
            Long id,
            @NotBlank @Size(max = 255) String name,
            @Size(max = 255) String issuingOrganization,
            @Size(max = 40) String issueDate,
            @Size(max = 40) String expirationDate,
            @Size(max = 150) String credentialId,
            @Size(max = 500) String credentialUrl,
            Integer displayOrder
    ) {
    }

    public record UpdateMasterResumeRequest(
            @Size(max = 150) String versionLabel,
            Boolean createNewVersion,
            @Valid PersonalDetailsPayload personalDetails,
            @Size(max = 6000) String professionalSummary,
            @Valid List<SkillPayload> skills,
            @Valid List<ExperiencePayload> experiences,
            @Valid List<ProjectPayload> projects,
            @Valid List<EducationPayload> education,
            @Valid List<CertificationPayload> certifications,
            List<String> awardsAndAchievements,
            List<String> otherInformation
    ) {
    }

    public record AddSkillsRequest(
            @NotEmpty List<String> skills,
            String defaultCategory
    ) {
    }

    public record AddNotesRequest(
            @NotEmpty List<String> notes
    ) {
    }

    public record CreateMasterVersionRequest(
            @Size(max = 150) String versionLabel,
            Long sourceVersionId
    ) {
    }

    public record MasterResumeVersionSummaryDto(
            Long id,
            int versionNumber,
            String versionLabel,
            boolean current,
            String sourceType,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record MasterResumeDto(
            Long id,
            Long activeVersionId,
            int currentVersionNumber,
            String versionLabel,
            String originalFileName,
            Instant lastExtractedAt,
            PersonalDetailsPayload personalDetails,
            String professionalSummary,
            List<SkillPayload> skills,
            List<ExperiencePayload> experiences,
            List<ProjectPayload> projects,
            List<EducationPayload> education,
            List<CertificationPayload> certifications,
            List<String> awardsAndAchievements,
            List<String> otherInformation,
            String sourceType,
            Instant updatedAt
    ) {
    }

    public static MasterResumeSnapshot toSnapshot(MasterResumeDto dto) {
        if (dto == null) {
            return null;
        }
        PersonalDetailsDto personal = dto.personalDetails() == null
                ? new PersonalDetailsDto("", "", "", "", "", "", "")
                : new PersonalDetailsDto(
                dto.personalDetails().fullName(),
                dto.personalDetails().email(),
                dto.personalDetails().phone(),
                dto.personalDetails().location(),
                dto.personalDetails().linkedinUrl(),
                dto.personalDetails().githubUrl(),
                dto.personalDetails().portfolioUrl(),
                dto.personalDetails().photoUrl(),
                Boolean.TRUE.equals(dto.personalDetails().includePhoto())
        );
        return new MasterResumeSnapshot(
                personal,
                dto.professionalSummary(),
                dto.skills().stream().map(s -> new SkillDto(s.category(), s.skillName(), s.proficiencyLevel(), s.yearsOfExperience())).toList(),
                dto.experiences().stream().map(e -> new ExperienceDto(
                        e.companyName(), e.jobTitle(), e.location(), e.startDate(), e.endDate(),
                        e.current(), e.responsibilities(), e.achievements(), e.technologies()
                )).toList(),
                dto.projects().stream().map(p -> new ProjectDto(
                        p.projectName(), p.role(), p.description(),
                        p.startDate(), p.endDate(), p.current(),
                        p.technologies(), p.responsibilities(), p.achievements(), p.projectUrl()
                )).toList(),
                dto.education().stream().map(ed -> new EducationDto(
                        ed.institution(), ed.degree(), ed.fieldOfStudy(), ed.location(),
                        ed.startDate(), ed.endDate(), ed.gpa(), ed.honors()
                )).toList(),
                dto.certifications().stream().map(c -> new CertificationDto(
                        c.name(), c.issuingOrganization(), c.issueDate(), c.expirationDate(),
                        c.credentialId(), c.credentialUrl()
                )).toList(),
                dto.awardsAndAchievements(),
                dto.otherInformation()
        );
    }
}

