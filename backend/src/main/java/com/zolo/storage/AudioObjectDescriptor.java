package com.zolo.storage;

public record AudioObjectDescriptor(
        String objectKey,
        long contentLength,
        String mimeType,
        String etag,
        boolean supportsRange
) {
}
