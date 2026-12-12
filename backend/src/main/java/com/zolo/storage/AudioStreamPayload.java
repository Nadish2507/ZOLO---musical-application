package com.zolo.storage;

import java.io.InputStream;

public record AudioStreamPayload(
        InputStream inputStream,
        ByteRange.ResolvedByteRange resolvedRange,
        String mimeType,
        boolean partialContent
) {
}
