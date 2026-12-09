package com.resumepilot.coverletter;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CoverLetterVersionRepository extends JpaRepository<CoverLetterVersion, Long> {

    List<CoverLetterVersion> findByCoverLetterIdOrderByVersionNumberDesc(Long coverLetterId);

    Optional<CoverLetterVersion> findByIdAndCoverLetterId(Long id, Long coverLetterId);
}

