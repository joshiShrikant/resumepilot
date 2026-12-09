package com.resumepilot.auth;

public interface PasswordResetNotifier {
    void sendPasswordResetNotification(String email, String rawResetToken);
}

