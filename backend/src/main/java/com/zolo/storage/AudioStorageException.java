package com.zolo.storage;

import com.zolo.exception.ApiException;
import org.springframework.http.HttpStatus;

public class AudioStorageException extends ApiException {
    public AudioStorageException(String message) {
        super(HttpStatus.BAD_GATEWAY, message);
    }

    public AudioStorageException(HttpStatus status, String message) {
        super(status, message);
    }
}
