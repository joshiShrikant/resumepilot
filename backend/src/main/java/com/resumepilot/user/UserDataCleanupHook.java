package com.resumepilot.user;

/**
 * Allows downstream modules (generated resumes, job descriptions, master resumes)
 * to clean up user-owned records in strict dependency order without creating circular dependencies.
 */
public interface UserDataCleanupHook {
    int getOrder();
    void cleanupUserData(Long userId);
}

