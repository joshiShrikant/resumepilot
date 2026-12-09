package com.resumepilot.resume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GeneratedResumeSectionRepository extends JpaRepository<GeneratedResumeSection, Long> {

    List<GeneratedResumeSection> findByVersionIdOrderByDisplayOrderAsc(Long versionId);

    void deleteByVersionId(Long versionId);
}

