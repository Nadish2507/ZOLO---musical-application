package com.zolo.storage;

import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Resolves configured AudioStorageProvider implementations by provider identifier.
 */
@Component
public class AudioStorageProviderRegistry {

    private final MediaStorageProperties properties;
    private final List<AudioStorageProvider> providers;

    public AudioStorageProviderRegistry(
            MediaStorageProperties properties,
            List<AudioStorageProvider> providers
    ) {
        this.properties = properties;
        this.providers = providers == null ? List.of() : List.copyOf(providers);
    }

    public AudioStorageProvider activeProvider() {
        return getProvider(properties.effectiveProvider());
    }

    public AudioStorageProvider getProvider(String providerName) {
        if (providerName == null || providerName.isBlank()) {
            throw new AudioStorageException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "No audio storage provider is configured."
            );
        }
        String normalizedTarget = providerName.trim().toLowerCase(Locale.ROOT);
        return providers.stream()
                .filter(provider -> {
                    String candidate = provider.providerName();
                    return candidate != null
                            && !candidate.isBlank()
                            && candidate.trim().toLowerCase(Locale.ROOT).equals(normalizedTarget);
                })
                .findFirst()
                .orElseThrow(() -> new AudioStorageException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Unsupported audio storage provider: " + providerName
                ));
    }
}
