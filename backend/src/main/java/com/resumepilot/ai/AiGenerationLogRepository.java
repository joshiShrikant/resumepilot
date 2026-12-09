package com.resumepilot.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AiGenerationLogRepository extends JpaRepository<AiGenerationLog, Long> {

    List<AiGenerationLog> findTop20ByUserIdOrderByCreatedAtDesc(Long userId);

    void deleteByUserId(Long userId);
}

