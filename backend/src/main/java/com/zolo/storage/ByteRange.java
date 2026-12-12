package com.zolo.storage;

import java.util.Optional;
import org.springframework.http.HttpStatus;

/**
 * Parses and resolves HTTP Range headers (RFC 9110) for partial-content audio seeking.
 */
public record ByteRange(Long start, Long end, Long suffixLength) {

    public static Optional<ByteRange> parse(String rangeHeader) {
        if (rangeHeader == null || rangeHeader.isBlank()) {
            return Optional.empty();
        }
        String trimmed = rangeHeader.trim();
        if (!trimmed.startsWith("bytes=")) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Unsupported Range unit. Only 'bytes=' ranges are supported."
            );
        }
        String spec = trimmed.substring("bytes=".length()).trim();
        if (spec.isEmpty() || spec.contains(",")) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Invalid or multi-part Range header."
            );
        }

        int dashIdx = spec.indexOf('-');
        if (dashIdx < 0) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Malformed byte range header."
            );
        }

        String startPart = spec.substring(0, dashIdx).trim();
        String endPart = spec.substring(dashIdx + 1).trim();

        try {
            if (startPart.isEmpty()) {
                long suffix = Long.parseLong(endPart);
                if (suffix <= 0) {
                    throw new AudioValidationException(
                            HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                            "Suffix byte length must be positive."
                    );
                }
                return Optional.of(new ByteRange(null, null, suffix));
            }

            long start = Long.parseLong(startPart);
            if (start < 0) {
                throw new AudioValidationException(
                        HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                        "Range start cannot be negative."
                );
            }
            if (endPart.isEmpty()) {
                return Optional.of(new ByteRange(start, null, null));
            }
            long end = Long.parseLong(endPart);
            if (end < start) {
                throw new AudioValidationException(
                        HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                        "Range end cannot be before range start."
                );
            }
            return Optional.of(new ByteRange(start, end, null));
        } catch (NumberFormatException ex) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Invalid byte offset in Range header."
            );
        }
    }

    public ResolvedByteRange resolve(long totalLength) {
        if (totalLength <= 0) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Cannot resolve byte range for empty media."
            );
        }
        if (suffixLength != null) {
            long startPos = Math.max(0L, totalLength - suffixLength);
            return new ResolvedByteRange(startPos, totalLength - 1, totalLength);
        }
        if (start == null || start >= totalLength) {
            throw new AudioValidationException(
                    HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
                    "Requested byte range exceeds content length."
            );
        }
        long resolvedEnd = end == null ? totalLength - 1 : Math.min(end, totalLength - 1);
        return new ResolvedByteRange(start, resolvedEnd, totalLength);
    }

    public record ResolvedByteRange(long start, long end, long totalLength) {
        public long contentLength() {
            return (end - start) + 1;
        }

        public String toContentRangeHeader() {
            return "bytes " + start + "-" + end + "/" + totalLength;
        }

        public String toRangeHeaderValue() {
            return "bytes=" + start + "-" + end;
        }
    }
}
