package com.zolo.service;

import com.zolo.dto.storage.StreamSessionResponseDto;
import com.zolo.entity.SongAudioAsset;
import com.zolo.exception.UnauthorizedException;
import com.zolo.security.JwtService;
import com.zolo.security.UserPrincipal;
import com.zolo.storage.AudioObjectDescriptor;
import com.zolo.storage.AudioStorageProvider;
import com.zolo.storage.AudioStorageProviderRegistry;
import com.zolo.storage.AudioStreamPayload;
import com.zolo.storage.ByteRange;
import com.zolo.storage.MediaStorageProperties;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.stereotype.Service;

/**
 * Enforces playback authorization and mediates provider-independent audio object lookup,
 * short-lived stream session issuance, and HTTP Range stream opening without exposing secrets.
 */
@Service
public class AudioStorageAccessService {

    private final AudioMetadataService audioMetadataService;
    private final AudioStorageProviderRegistry providerRegistry;
    private final MediaStorageProperties storageProperties;
    private final JwtService jwtService;

    public AudioStorageAccessService(
            AudioMetadataService audioMetadataService,
            AudioStorageProviderRegistry providerRegistry,
            MediaStorageProperties storageProperties,
            JwtService jwtService
    ) {
        this.audioMetadataService = audioMetadataService;
        this.providerRegistry = providerRegistry;
        this.storageProperties = storageProperties;
        this.jwtService = jwtService;
    }

    public StreamSessionResponseDto authorizeAndCreateStreamSession(
            String songPublicId,
            UserPrincipal principal
    ) {
        SongAudioAsset asset = requireAuthorizedAsset(songPublicId, principal);
        long ttlSeconds = storageProperties.effectiveSignedUrlTtlSeconds();
        String ticket = jwtService.generateStreamTicket(
                principal.getEmail(),
                principal.getId(),
                songPublicId,
                Duration.ofSeconds(ttlSeconds)
        );
        String streamUrl = "/songs/" + URLEncoder.encode(songPublicId, StandardCharsets.UTF_8)
                + "/stream?st=" + URLEncoder.encode(ticket, StandardCharsets.UTF_8);
        return new StreamSessionResponseDto(
                songPublicId,
                streamUrl,
                asset.getMimeType(),
                asset.getFileSizeBytes(),
                asset.getDurationSeconds(),
                ttlSeconds
        );
    }

    public AudioObjectDescriptor authorizeAndInspectAudio(
            String songPublicId,
            UserPrincipal principal
    ) {
        SongAudioAsset asset = requireAuthorizedAsset(songPublicId, principal);
        AudioStorageProvider provider = providerRegistry.getProvider(asset.getStorageProvider());
        return provider.headObject(asset.getStorageObjectKey());
    }

    public AudioStreamPayload authorizeAndOpenRangeStream(
            String songPublicId,
            UserPrincipal principal,
            String rangeHeader
    ) {
        SongAudioAsset asset = requireAuthorizedAsset(songPublicId, principal);
        AudioStorageProvider provider = providerRegistry.getProvider(asset.getStorageProvider());
        ByteRange range = ByteRange.parse(rangeHeader).orElse(null);
        return provider.openRangeStream(asset.getStorageObjectKey(), range);
    }

    public String authorizeAndCreateSignedUrl(
            String songPublicId,
            UserPrincipal principal
    ) {
        SongAudioAsset asset = requireAuthorizedAsset(songPublicId, principal);
        AudioStorageProvider provider = providerRegistry.getProvider(asset.getStorageProvider());
        return provider.createSignedPlaybackUrl(
                asset.getStorageObjectKey(),
                Duration.ofSeconds(storageProperties.effectiveSignedUrlTtlSeconds())
        );
    }

    private SongAudioAsset requireAuthorizedAsset(String songPublicId, UserPrincipal principal) {
        if (principal == null) {
            throw new UnauthorizedException("Authentication is required to access audio playback.");
        }
        boolean isAdmin = principal.getAuthorities().stream()
                .anyMatch(auth -> "ROLE_ADMIN".equals(auth.getAuthority()));
        return audioMetadataService.requireActiveReadyAsset(songPublicId, isAdmin);
    }
}
