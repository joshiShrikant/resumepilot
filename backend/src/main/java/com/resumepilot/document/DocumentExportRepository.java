package com.resumepilot.document;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocumentExportRepository extends JpaRepository<DocumentExport, Long> {

    List<DocumentExport> findByGeneratedResumeIdAndUserIdOrderByCreatedAtDesc(Long generatedResumeId, Long userId);

    void deleteByUserId(Long userId);
}

