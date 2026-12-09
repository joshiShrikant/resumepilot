package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MasterResumeExperienceRepository extends JpaRepository<MasterResumeExperience, Long> {
    List<MasterResumeExperience> findByVersionIdOrderByDisplayOrderAsc(Long versionId);
    void deleteByVersionId(Long versionId);
}

