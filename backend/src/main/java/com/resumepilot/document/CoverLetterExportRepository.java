package com.resumepilot.document;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CoverLetterExportRepository extends JpaRepository<CoverLetterExport, Long> {

    List<CoverLetterExport> findByCoverLetterIdAndUserIdOrderByCreatedAtDesc(Long coverLetterId, Long userId);

    void deleteByUserId(Long userId);
}

