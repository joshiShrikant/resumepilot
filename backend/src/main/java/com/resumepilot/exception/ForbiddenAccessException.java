package com.resumepilot.exception;

import org.springframework.http.HttpStatus;

public class ForbiddenAccessException extends AppException {
    public ForbiddenAccessException(String message) {
        super(HttpStatus.FORBIDDEN, "ACCESS_DENIED", message);
    }
}

