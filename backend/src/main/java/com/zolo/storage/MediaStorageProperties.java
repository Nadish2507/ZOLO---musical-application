package com.zolo.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "zolo.storage")
public record MediaStorageProperties(
        String provider,
        String cloudName,
        long signedUrlTtlSeconds
) {
}
