package com.resumepilot.coverletter;

import com.resumepilot.masterresume.MasterResumeVersionUsageChecker;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CoverLetterMasterVersionUsageChecker implements MasterResumeVersionUsageChecker {

    private final CoverLetterRepository coverLetterRepository;

    @Override
    public boolean isVersionReferenced(Long masterResumeVersionId) {
        return coverLetterRepository.existsByMasterResumeVersionId(masterResumeVersionId);
    }
}

