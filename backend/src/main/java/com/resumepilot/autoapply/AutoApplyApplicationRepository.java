package com.resumepilot.autoapply;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AutoApplyApplicationRepository extends JpaRepository<AutoApplyApplication, Long> {

    Optional<AutoApplyApplication> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    List<AutoApplyApplication> findTop20ByUserIdAndDeletedAtIsNullOrderByUpdatedAtDesc(Long userId);

    @Query("""
            SELECT a FROM AutoApplyApplication a
            WHERE a.userId = :userId
              AND a.deletedAt IS NULL
              AND (:query IS NULL OR :query = ''
                   OR LOWER(a.companyName) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(a.jobTitle) LIKE LOWER(CONCAT('%', :query, '%'))
                   OR LOWER(a.atsPlatform) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:status IS NULL OR :status = '' OR a.status = :status)
            """)
    Page<AutoApplyApplication> searchUserApplications(
            @Param("userId") Long userId,
            @Param("query") String query,
            @Param("status") String status,
            Pageable pageable
    );

    long countByUserIdAndStatusAndDeletedAtIsNull(Long userId, String status);

    long countByUserIdAndDeletedAtIsNull(Long userId);

    void deleteByUserId(Long userId);
}
