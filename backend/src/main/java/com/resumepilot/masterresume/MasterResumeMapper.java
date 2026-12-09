package com.resumepilot.masterresume;

import com.resumepilot.common.JsonUtils;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class MasterResumeMapper {

    private final JsonUtils jsonUtils;

    public MasterResumeDto toDto(
            MasterResume master,
            MasterResumeVersion version,
            List<MasterResumeSkill> skills,
            List<MasterResumeExperience> experiences,
            List<MasterResumeProject> projects,
            List<MasterResumeEducation> education,
            List<MasterResumeCertification> certifications
    ) {
        PersonalDetailsPayload personal = new PersonalDetailsPayload(
                version.getFullName(),
                version.getEmail(),
                version.getPhone(),
                version.getLocation(),
                version.getLinkedinUrl(),
                version.getGithubUrl(),
                version.getPortfolioUrl(),
                version.getPhotoUrl(),
                version.isIncludePhoto()
        );

        return new MasterResumeDto(
                master.getId(),
                version.getId(),
                version.getVersionNumber(),
                version.getVersionLabel(),
                master.getOriginalFileName(),
                master.getLastExtractedAt(),
                personal,
                version.getProfessionalSummary(),
                skills.stream().map(s -> new SkillPayload(
                        s.getId(), s.getCategory(), s.getSkillName(),
                        s.getProficiencyLevel(), s.getYearsOfExperience(), s.getDisplayOrder()
                )).toList(),
                experiences.stream().map(e -> new ExperiencePayload(
                        e.getId(), e.getCompanyName(), e.getJobTitle(), e.getLocation(),
                        e.getStartDate(), e.getEndDate(), e.isCurrent(),
                        jsonUtils.fromStringListJson(e.getResponsibilitiesJson()),
                        jsonUtils.fromStringListJson(e.getAchievementsJson()),
                        jsonUtils.fromStringListJson(e.getTechnologiesJson()),
                        e.getDisplayOrder()
                )).toList(),
                projects.stream().map(p -> new ProjectPayload(
                        p.getId(), p.getProjectName(), p.getRole(), p.getDescription(),
                        p.getStartDate(), p.getEndDate(), p.isCurrent(),
                        jsonUtils.fromStringListJson(p.getTechnologiesJson()),
                        jsonUtils.fromStringListJson(p.getResponsibilitiesJson()),
                        jsonUtils.fromStringListJson(p.getAchievementsJson()),
                        p.getProjectUrl(), p.getDisplayOrder()
                )).toList(),
                education.stream().map(ed -> new EducationPayload(
                        ed.getId(), ed.getInstitution(), ed.getDegree(), ed.getFieldOfStudy(),
                        ed.getLocation(), ed.getStartDate(), ed.getEndDate(),
                        ed.getGpa(), ed.getHonors(), ed.getDisplayOrder()
                )).toList(),
                certifications.stream().map(c -> new CertificationPayload(
                        c.getId(), c.getName(), c.getIssuingOrganization(),
                        c.getIssueDate(), c.getExpirationDate(),
                        c.getCredentialId(), c.getCredentialUrl(), c.getDisplayOrder()
                )).toList(),
                jsonUtils.fromStringListJson(version.getAwardsJson()),
                jsonUtils.fromStringListJson(version.getOtherInfoJson()),
                version.getSourceType(),
                version.getUpdatedAt()
        );
    }

    public MasterResumeVersionSummaryDto toVersionSummary(MasterResumeVersion v) {
        return new MasterResumeVersionSummaryDto(
                v.getId(),
                v.getVersionNumber(),
                v.getVersionLabel(),
                v.isCurrent(),
                v.getSourceType(),
                v.getCreatedAt(),
                v.getUpdatedAt()
        );
    }
}

