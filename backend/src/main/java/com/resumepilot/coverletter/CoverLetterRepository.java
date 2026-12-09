package com.resumepilot.coverletter;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CoverLetterRepository extends JpaRepository<CoverLetter, Long> {

    Optional<CoverLetter> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    @Query("""
            SELECT c FROM CoverLetter c
            WHERE c.userId = :userId
              AND c.deletedAt IS NULL
              AND (:query IS NULL OR :query = ''
                   OR LOWER(c.companyName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(c.jobTitle) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(c.title) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:status IS NULL OR :status = '' OR c.status = :status)
              AND (:languageCode IS NULL OR :languageCode = '' OR c.languageCode = :languageCode)
            """)
    Page<CoverLetter> searchUserCoverLetters(
            @Param("userId") Long userId,
            @Param("query") String query,
            @Param("status") String status,
            @Param("languageCode") String languageCode,
            Pageable pageable
    );

    boolean existsByMasterResumeVersionId(Long masterResumeVersionId);

    long countByUserIdAndDeletedAtIsNull(Long userId);

    List<CoverLetter> findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(Long userId);

    void deleteByUserId(Long userId);
}

