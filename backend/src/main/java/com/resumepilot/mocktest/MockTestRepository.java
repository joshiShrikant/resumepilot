package com.resumepilot.mocktest;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MockTestRepository extends JpaRepository<MockTest, Long> {

    Optional<MockTest> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    @Query("""
            SELECT m FROM MockTest m
            WHERE m.userId = :userId
              AND m.deletedAt IS NULL
            AND (:query IS NULL OR :query = ''
                 OR LOWER(m.title) LIKE LOWER(CONCAT('%', :query, '%'))
                 OR LOWER(m.jobPosition) LIKE LOWER(CONCAT('%', :query, '%'))
                 OR LOWER(m.difficulty) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:status IS NULL OR :status = '' OR m.status = :status)
            """)
    Page<MockTest> searchUserTests(
            @Param("userId") Long userId,
            @Param("query") String query,
            @Param("status") String status,
            Pageable pageable
    );

    long countByUserIdAndDeletedAtIsNull(Long userId);

    long countByUserIdAndStatusInAndDeletedAtIsNull(Long userId, java.util.Collection<String> statuses);

    @Query("SELECT AVG(m.scorePercentage) FROM MockTest m WHERE m.userId = :userId AND m.deletedAt IS NULL AND m.status IN ('COMPLETED', 'EXPIRED')")
    Double findAverageScoreByUserId(@Param("userId") Long userId);

    @Query("SELECT MAX(m.scorePercentage) FROM MockTest m WHERE m.userId = :userId AND m.deletedAt IS NULL AND m.status IN ('COMPLETED', 'EXPIRED')")
    Integer findBestScoreByUserId(@Param("userId") Long userId);

    void deleteByUserId(Long userId);
}
