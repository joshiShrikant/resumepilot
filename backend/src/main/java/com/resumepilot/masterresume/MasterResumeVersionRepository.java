package com.resumepilot.masterresume;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MasterResumeVersionRepository extends JpaRepository<MasterResumeVersion, Long> {

    List<MasterResumeVersion> findByMasterResumeIdOrderByVersionNumberDesc(Long masterResumeId);

    Optional<MasterResumeVersion> findByIdAndMasterResumeUserId(Long versionId, Long userId);

    Optional<MasterResumeVersion> findFirstByMasterResumeIdAndCurrentTrueOrderByVersionNumberDesc(Long masterResumeId);

    long countByMasterResumeId(Long masterResumeId);

    @Modifying
    @Query("UPDATE MasterResumeVersion v SET v.current = false WHERE v.masterResume.id = :masterResumeId AND v.current = true")
    void clearCurrentFlag(@Param("masterResumeId") Long masterResumeId);
}

