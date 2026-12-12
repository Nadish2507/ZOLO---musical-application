package com.zolo.storage;

import java.io.InputStream;
import java.util.function.Supplier;

public record AudioUploadCommand(
        String objectKey,
        String originalFilename,
        String mimeType,
        long contentLength,
        Supplier<InputStream> contentStreamSupplier
) {
}
