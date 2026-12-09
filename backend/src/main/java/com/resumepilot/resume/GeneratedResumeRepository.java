package com.resumepilot.resume;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GeneratedResumeRepository extends JpaRepository<GeneratedResume, Long> {

    Optional<GeneratedResume> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    @Query("""
            SELECT g FROM GeneratedResume g
            WHERE g.userId = :userId
              AND g.deletedAt IS NULL
              AND (:query IS NULL OR :query = ''
                   OR LOWER(g.companyName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(g.jobTitle) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(g.title) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:status IS NULL OR :status = '' OR g.status = :status)
            """)
    Page<GeneratedResume> searchUserResumes(
            @Param("userId") Long userId,
            @Param("query") String query,
            @Param("status") String status,
            Pageable pageable
    );

    boolean existsByMasterResumeVersionId(Long masterResumeVersionId);

    long countByUserIdAndDeletedAtIsNull(Long userId);

    @Query("SELECT AVG(g.estimatedAtsScore) FROM GeneratedResume g WHERE g.userId = :userId AND g.deletedAt IS NULL AND g.estimatedAtsScore IS NOT NULL")
    Double findAverageAtsScoreByUserId(@Param("userId") Long userId);

    List<GeneratedResume> findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(Long userId);

    void deleteByUserId(Long userId);
}

