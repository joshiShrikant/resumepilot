package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MasterResumeRepository extends JpaRepository<MasterResume, Long> {
    Optional<MasterResume> findByUserIdAndDeletedAtIsNull(Long userId);
    void deleteByUserId(Long userId);
}

