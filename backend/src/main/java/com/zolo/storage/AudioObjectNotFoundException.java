package com.zolo.storage;

import com.zolo.exception.ResourceNotFoundException;

public class AudioObjectNotFoundException extends ResourceNotFoundException {
    public AudioObjectNotFoundException(String message) {
        super(message);
    }
}
