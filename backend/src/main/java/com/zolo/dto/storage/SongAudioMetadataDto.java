package com.zolo.dto.storage;

import com.zolo.entity.enums.AudioFormat;
import com.zolo.entity.enums.AudioUploadStatus;
import java.time.Instant;

public record SongAudioMetadataDto(
        String assetId,
        String songId,
        String storageProvider,
        String storageObjectKey,
        String originalFilename,
        String mimeType,
        AudioFormat audioFormat,
        long fileSizeBytes,
        int durationSeconds,
        String sha256Checksum,
        AudioUploadStatus uploadStatus,
        String failureReason,
        Instant createdAt,
        Instant updatedAt
) {
}
