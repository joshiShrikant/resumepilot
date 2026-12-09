package com.resumepilot.template;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ResumeTemplateRepository extends JpaRepository<ResumeTemplate, Long> {

    List<ResumeTemplate> findByActiveTrueOrderByDisplayOrderAsc();

    Optional<ResumeTemplate> findByTemplateKey(String templateKey);

    boolean existsByTemplateKey(String templateKey);
}

