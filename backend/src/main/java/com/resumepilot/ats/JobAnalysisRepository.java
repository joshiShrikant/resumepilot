package com.resumepilot.ats;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface JobAnalysisRepository extends JpaRepository<JobAnalysis, Long> {

    Optional<JobAnalysis> findTopByJobDescriptionIdOrderByCreatedAtDesc(Long jobDescriptionId);

    boolean existsByMasterResumeVersionId(Long masterResumeVersionId);

    @Query("SELECT AVG(a.estimatedAtsScore) FROM JobAnalysis a WHERE a.createdBy = :userId AND a.estimatedAtsScore IS NOT NULL")
    Double findAverageScoreByUserId(@Param("userId") Long userId);

    List<JobAnalysis> findByCreatedBy(Long userId);
}

