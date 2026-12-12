package com.zolo.dto.storage;

public record StreamSessionResponseDto(
        String songId,
        String streamUrl,
        String mimeType,
        long fileSizeBytes,
        int durationSeconds,
        long expiresInSeconds
) {
}
