package com.resumepilot.resume;

import com.resumepilot.masterresume.MasterResumeVersionUsageChecker;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ResumeMasterVersionUsageChecker implements MasterResumeVersionUsageChecker {

    private final GeneratedResumeRepository generatedResumeRepository;

    @Override
    public boolean isVersionReferenced(Long masterResumeVersionId) {
        return generatedResumeRepository.existsByMasterResumeVersionId(masterResumeVersionId);
    }
}

