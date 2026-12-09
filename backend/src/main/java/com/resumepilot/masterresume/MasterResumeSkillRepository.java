package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MasterResumeSkillRepository extends JpaRepository<MasterResumeSkill, Long> {
    List<MasterResumeSkill> findByVersionIdOrderByDisplayOrderAsc(Long versionId);
    void deleteByVersionId(Long versionId);
}

