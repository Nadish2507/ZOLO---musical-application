package com.zolo.storage;

public record StoredAudioObject(
        String providerName,
        String objectKey,
        String providerAssetId,
        long bytesStored,
        String etag
) {
}
