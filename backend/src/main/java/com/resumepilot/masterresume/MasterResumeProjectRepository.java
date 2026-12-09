package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MasterResumeProjectRepository extends JpaRepository<MasterResumeProject, Long> {
    List<MasterResumeProject> findByVersionIdOrderByDisplayOrderAsc(Long versionId);
    void deleteByVersionId(Long versionId);
}

