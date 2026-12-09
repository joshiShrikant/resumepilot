package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MasterResumeCertificationRepository extends JpaRepository<MasterResumeCertification, Long> {
    List<MasterResumeCertification> findByVersionIdOrderByDisplayOrderAsc(Long versionId);
    void deleteByVersionId(Long versionId);
}

