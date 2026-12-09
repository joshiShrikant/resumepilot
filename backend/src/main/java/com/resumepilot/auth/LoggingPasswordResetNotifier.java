package com.resumepilot.auth;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class LoggingPasswordResetNotifier implements PasswordResetNotifier {

    @Override
    public void sendPasswordResetNotification(String email, String rawResetToken) {
        // Production integrations can plug in an SMTP/SES/SendGrid provider implementing PasswordResetNotifier.
        // Never log raw secrets or tokens in production logs.
        log.info("Password reset request dispatched for account {}", maskEmail(email));
    }

    private String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 1) {
            return "***";
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}

