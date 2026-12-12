package com.zolo.storage;

import java.time.Duration;

/**
 * Provider-independent audio storage SPI separating object-storage mechanics
 * from catalogue and streaming business logic.
 */
public interface AudioStorageProvider {

    String providerName();

    StoredAudioObject store(AudioUploadCommand command);

    AudioObjectDescriptor headObject(String objectKey);

    AudioStreamPayload openRangeStream(String objectKey, ByteRange byteRange);

    String createSignedPlaybackUrl(String objectKey, Duration ttl);

    void delete(String objectKey);
}
