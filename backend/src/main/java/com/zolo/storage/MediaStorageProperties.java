package com.zolo.storage;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * External object storage configuration properties bound from environment variables.
 */
@ConfigurationProperties(prefix = "zolo.storage")
public record MediaStorageProperties(
        String provider,
        String cloudName,
        String apiKey,
        String apiSecret,
        String uploadFolder,
        long signedUrlTtlSeconds,
        long maxFileSizeBytes,
        List<String> allowedMimeTypes
) {
    public static final long DEFAULT_SIGNED_URL_TTL_SECONDS = 300L;
    public static final long DEFAULT_MAX_FILE_SIZE_BYTES = 50L * 1024L * 1024L;
    public static final String DEFAULT_UPLOAD_FOLDER = "zolo/audio";
    public static final List<String> DEFAULT_ALLOWED_MIME_TYPES = List.of(
            "audio/mpeg",
            "audio/mp3",
            "audio/wav",
            "audio/x-wav",
            "audio/wave",
            "audio/vnd.wave",
            "audio/flac",
            "audio/x-flac",
            "audio/ogg",
            "application/ogg",
            "audio/aac",
            "audio/mp4",
            "audio/x-m4a"
    );

    public String effectiveProvider() {
        return provider == null || provider.isBlank() ? "cloudinary" : provider.trim().toLowerCase(Locale.ROOT);
    }

    public String effectiveUploadFolder() {
        return uploadFolder == null || uploadFolder.isBlank() ? DEFAULT_UPLOAD_FOLDER : uploadFolder.trim();
    }

    public long effectiveSignedUrlTtlSeconds() {
        return signedUrlTtlSeconds > 0 ? signedUrlTtlSeconds : DEFAULT_SIGNED_URL_TTL_SECONDS;
    }

    public long effectiveMaxFileSizeBytes() {
        return maxFileSizeBytes > 0 ? maxFileSizeBytes : DEFAULT_MAX_FILE_SIZE_BYTES;
    }

    public Set<String> normalizedAllowedMimeTypes() {
        List<String> source = (allowedMimeTypes == null || allowedMimeTypes.isEmpty())
                ? DEFAULT_ALLOWED_MIME_TYPES
                : allowedMimeTypes;
        return source.stream()
                .filter(type -> type != null && !type.isBlank())
                .map(type -> type.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toUnmodifiableSet());
    }
}
