package com.resumepilot.autoapply;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AutoApplyProfileRepository extends JpaRepository<AutoApplyProfile, Long> {

    Optional<AutoApplyProfile> findByUserId(Long userId);

    void deleteByUserId(Long userId);
}
