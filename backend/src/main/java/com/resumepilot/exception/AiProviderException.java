package com.resumepilot.exception;

import org.springframework.http.HttpStatus;

public class AiProviderException extends AppException {
    public AiProviderException(HttpStatus status, String errorCode, String message) {
        super(status, errorCode, message);
    }

    public AiProviderException(String message, Throwable cause) {
        super(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_ERROR", message, cause);
    }
}

