package com.resumepilot.ai;

import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AiLoggingService implements UserDataCleanupHook {

    private final AiGenerationLogRepository logRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordSuccess(
            Long userId,
            String operationType,
            String providerName,
            String modelName,
            String promptVersion,
            Integer promptTokens,
            Integer completionTokens,
            Integer totalTokens,
            long latencyMs,
            String metadataSummary
    ) {
        if (userId == null) {
            return;
        }
        AiGenerationLog entry = AiGenerationLog.builder()
                .userId(userId)
                .operationType(operationType)
                .providerName(providerName)
                .modelName(modelName)
                .promptVersion(promptVersion)
                .status("SUCCESS")
                .promptTokens(promptTokens)
                .completionTokens(completionTokens)
                .totalTokens(totalTokens)
                .latencyMs(latencyMs)
                .metadataSummary(truncate(metadataSummary, 950))
                .build();
        logRepository.save(entry);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(
            Long userId,
            String operationType,
            String providerName,
            String modelName,
            String promptVersion,
            long latencyMs,
            String errorMessage,
            String metadataSummary
    ) {
        if (userId == null) {
            return;
        }
        AiGenerationLog entry = AiGenerationLog.builder()
                .userId(userId)
                .operationType(operationType)
                .providerName(providerName)
                .modelName(modelName)
                .promptVersion(promptVersion)
                .status("FAILED")
                .latencyMs(latencyMs)
                .errorMessage(truncate(errorMessage, 950))
                .metadataSummary(truncate(metadataSummary, 950))
                .build();
        logRepository.save(entry);
    }

    private String truncate(String val, int max) {
        if (val == null) {
            return null;
        }
        return val.length() <= max ? val : val.substring(0, max);
    }

    @Override
    public int getOrder() {
        return 2;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        logRepository.deleteByUserId(userId);
    }
}
