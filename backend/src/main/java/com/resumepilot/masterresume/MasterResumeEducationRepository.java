package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MasterResumeEducationRepository extends JpaRepository<MasterResumeEducation, Long> {
    List<MasterResumeEducation> findByVersionIdOrderByDisplayOrderAsc(Long versionId);
    void deleteByVersionId(Long versionId);
}

