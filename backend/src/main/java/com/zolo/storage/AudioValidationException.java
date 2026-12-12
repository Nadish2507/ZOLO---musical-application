package com.zolo.storage;

import com.zolo.exception.ApiException;
import org.springframework.http.HttpStatus;

public class AudioValidationException extends ApiException {
    public AudioValidationException(HttpStatus status, String message) {
        super(status, message);
    }
}
