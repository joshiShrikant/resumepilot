package com.resumepilot.exception;

import org.springframework.http.HttpStatus;

public class FileValidationException extends AppException {
    public FileValidationException(String message) {
        super(HttpStatus.BAD_REQUEST, "INVALID_FILE", message);
    }

    public FileValidationException(String message, Throwable cause) {
        super(HttpStatus.BAD_REQUEST, "INVALID_FILE", message, cause);
    }
}

