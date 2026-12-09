package com.resumepilot.resume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GeneratedResumeVersionRepository extends JpaRepository<GeneratedResumeVersion, Long> {

    List<GeneratedResumeVersion> findByGeneratedResumeIdOrderByVersionNumberDesc(Long generatedResumeId);

    Optional<GeneratedResumeVersion> findByIdAndGeneratedResumeId(Long id, Long generatedResumeId);
}

