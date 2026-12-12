package com.zolo.entity.enums;

public enum AudioFormat {
    MP3("mp3"),
    WAV("wav"),
    FLAC("flac"),
    OGG("ogg"),
    AAC("aac"),
    M4A("m4a");

    private final String extension;

    AudioFormat(String extension) {
        this.extension = extension;
    }

    public String getExtension() {
        return extension;
    }
}
