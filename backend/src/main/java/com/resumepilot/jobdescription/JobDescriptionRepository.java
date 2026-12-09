package com.resumepilot.jobdescription;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface JobDescriptionRepository extends JpaRepository<JobDescription, Long> {

    Optional<JobDescription> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    @Query("""
            SELECT j FROM JobDescription j
            WHERE j.userId = :userId
              AND j.deletedAt IS NULL
              AND (:query IS NULL OR :query = ''
                   OR LOWER(j.companyName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(j.jobTitle) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:status IS NULL OR :status = '' OR j.status = :status)
            """)
    Page<JobDescription> searchUserJobs(
            @Param("userId") Long userId,
            @Param("query") String query,
            @Param("status") String status,
            Pageable pageable
    );

    long countByUserIdAndDeletedAtIsNull(Long userId);

    List<JobDescription> findTop5ByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId);

    void deleteByUserId(Long userId);
}

