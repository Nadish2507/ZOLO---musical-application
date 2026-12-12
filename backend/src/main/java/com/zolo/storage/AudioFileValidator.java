package com.zolo.storage;

import com.zolo.entity.enums.AudioFormat;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/**
 * Validates uploaded audio files for presence, size bounds, allowed MIME types,
 * magic-byte file signatures, sanitized filenames, and SHA-256 integrity checksums.
 */
@Component
public class AudioFileValidator {

    private static final Map<String, AudioFormat> MIME_TO_FORMAT = Map.ofEntries(
            Map.entry("audio/mpeg", AudioFormat.MP3),
            Map.entry("audio/mp3", AudioFormat.MP3),
            Map.entry("audio/wav", AudioFormat.WAV),
            Map.entry("audio/x-wav", AudioFormat.WAV),
            Map.entry("audio/wave", AudioFormat.WAV),
            Map.entry("audio/vnd.wave", AudioFormat.WAV),
            Map.entry("audio/flac", AudioFormat.FLAC),
            Map.entry("audio/x-flac", AudioFormat.FLAC),
            Map.entry("audio/ogg", AudioFormat.OGG),
            Map.entry("application/ogg", AudioFormat.OGG),
            Map.entry("audio/aac", AudioFormat.AAC),
            Map.entry("audio/mp4", AudioFormat.M4A),
            Map.entry("audio/x-m4a", AudioFormat.M4A)
    );

    private final MediaStorageProperties storageProperties;

    public AudioFileValidator(MediaStorageProperties storageProperties) {
        this.storageProperties = storageProperties;
    }

    public ValidatedAudioFile validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new AudioValidationException(
                    HttpStatus.BAD_REQUEST,
                    "An audio file is required and cannot be empty."
            );
        }

        long maxBytes = storageProperties.effectiveMaxFileSizeBytes();
        if (file.getSize() > maxBytes) {
            throw new AudioValidationException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "Audio file exceeds the maximum allowed size of " + maxBytes + " bytes."
            );
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new AudioValidationException(
                    HttpStatus.BAD_REQUEST,
                    "Unable to read uploaded audio file bytes."
            );
        }

        return validateBytes(file.getOriginalFilename(), file.getContentType(), bytes);
    }

    public ValidatedAudioFile validateBytes(
            String originalFilename,
            String declaredMimeType,
            byte[] bytes
    ) {
        if (bytes == null || bytes.length == 0) {
            throw new AudioValidationException(
                    HttpStatus.BAD_REQUEST,
                    "Audio file content cannot be empty."
            );
        }

        long maxBytes = storageProperties.effectiveMaxFileSizeBytes();
        if (bytes.length > maxBytes) {
            throw new AudioValidationException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "Audio file exceeds the maximum allowed size of " + maxBytes + " bytes."
            );
        }

        String normalizedMime = normalizeMimeType(declaredMimeType);
        Set<String> allowedMimes = storageProperties.normalizedAllowedMimeTypes();
        if (normalizedMime == null || !allowedMimes.contains(normalizedMime)) {
            throw new AudioValidationException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported audio MIME type: " + (normalizedMime != null ? normalizedMime : "unknown")
            );
        }

        AudioFormat expectedFormat = MIME_TO_FORMAT.get(normalizedMime);
        if (expectedFormat == null) {
            throw new AudioValidationException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Audio format mapping unavailable for MIME type: " + normalizedMime
            );
        }

        if (!matchesSignature(bytes, expectedFormat)) {
            throw new AudioValidationException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Audio file signature does not match declared " + expectedFormat.name() + " format."
            );
        }

        String sanitizedFilename = sanitizeFilename(originalFilename, expectedFormat);
        String sha256 = computeSha256Hex(bytes);

        return new ValidatedAudioFile(
                sanitizedFilename,
                normalizedMime,
                expectedFormat,
                bytes.length,
                sha256,
                bytes
        );
    }

    private String normalizeMimeType(String rawMimeType) {
        if (rawMimeType == null || rawMimeType.isBlank()) {
            return null;
        }
        String base = rawMimeType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        return base.isEmpty() ? null : base;
    }

    private String sanitizeFilename(String rawFilename, AudioFormat format) {
        if (rawFilename == null || rawFilename.isBlank()) {
            return "track." + format.getExtension();
        }
        String normalized = rawFilename.replace('\\', '/');
        int lastSlash = normalized.lastIndexOf('/');
        String leaf = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        String cleaned = leaf.replaceAll("[^a-zA-Z0-9._-]", "_").replaceAll("^_+", "");
        if (cleaned.isEmpty() || cleaned.equals(".") || cleaned.equals("..")) {
            return "track." + format.getExtension();
        }
        return cleaned.length() > 200 ? cleaned.substring(0, 200) : cleaned;
    }

    private boolean matchesSignature(byte[] bytes, AudioFormat format) {
        return switch (format) {
            case WAV -> bytes.length >= 12
                    && asciiEquals(bytes, 0, "RIFF")
                    && asciiEquals(bytes, 8, "WAVE");
            case FLAC -> bytes.length >= 4 && asciiEquals(bytes, 0, "fLaC");
            case OGG -> bytes.length >= 4 && asciiEquals(bytes, 0, "OggS");
            case MP3 -> (bytes.length >= 3 && asciiEquals(bytes, 0, "ID3"))
                    || (bytes.length >= 2
                        && (bytes[0] & 0xFF) == 0xFF
                        && (bytes[1] & 0xE0) == 0xE0);
            case M4A -> bytes.length >= 12 && asciiEquals(bytes, 4, "ftyp");
            case AAC -> (bytes.length >= 2
                        && (bytes[0] & 0xFF) == 0xFF
                        && (bytes[1] & 0xF6) == 0xF0)
                    || (bytes.length >= 12 && asciiEquals(bytes, 4, "ftyp"));
        };
    }

    private boolean asciiEquals(byte[] bytes, int offset, String expected) {
        if (bytes.length < offset + expected.length()) {
            return false;
        }
        byte[] target = expected.getBytes(StandardCharsets.US_ASCII);
        for (int i = 0; i < target.length; i++) {
            if (bytes[offset + i] != target[i]) {
                return false;
            }
        }
        return true;
    }

    private String computeSha256Hex(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 MessageDigest unavailable.", ex);
        }
    }

    public record ValidatedAudioFile(
            String sanitizedFilename,
            String mimeType,
            AudioFormat audioFormat,
            long fileSizeBytes,
            String sha256Checksum,
            byte[] bytes
    ) {
    }
}
