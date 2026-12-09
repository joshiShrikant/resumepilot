package com.resumepilot.ats;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobRequiredSkillRepository extends JpaRepository<JobRequiredSkill, Long> {

    List<JobRequiredSkill> findByJobAnalysisIdOrderByIdAsc(Long jobAnalysisId);

    void deleteByJobAnalysisId(Long jobAnalysisId);
}

