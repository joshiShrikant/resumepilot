package com.resumepilot.ats;

import com.resumepilot.masterresume.MasterResumeVersionUsageChecker;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AtsMasterVersionUsageChecker implements MasterResumeVersionUsageChecker {

    private final JobAnalysisRepository jobAnalysisRepository;

    @Override
    public boolean isVersionReferenced(Long masterResumeVersionId) {
        return jobAnalysisRepository.existsByMasterResumeVersionId(masterResumeVersionId);
    }
}

