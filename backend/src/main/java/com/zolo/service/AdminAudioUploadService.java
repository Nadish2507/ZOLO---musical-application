package com.zolo.service;

import com.zolo.dto.storage.AdminSongAudioDto;
import com.zolo.dto.storage.SongAudioMetadataDto;
import com.zolo.entity.Song;
import com.zolo.entity.SongAudioAsset;
import com.zolo.entity.enums.AudioUploadStatus;
import com.zolo.exception.UnauthorizedException;
import com.zolo.mapper.CatalogMapper;
import com.zolo.repository.SongAudioAssetRepository;
import com.zolo.repository.SongRepository;
import com.zolo.security.UserPrincipal;
import com.zolo.service.AudioMetadataService.RemovedAudioObject;
import com.zolo.storage.AudioFileValidator;
import com.zolo.storage.AudioFileValidator.ValidatedAudioFile;
import com.zolo.storage.AudioStorageException;
import com.zolo.storage.AudioStorageProvider;
import com.zolo.storage.AudioStorageProviderRegistry;
import com.zolo.storage.AudioUploadCommand;
import com.zolo.storage.MediaStorageProperties;
import com.zolo.storage.StoredAudioObject;
import java.io.ByteArrayInputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * Coordinates authorized admin audio upload validation, provider storage, and metadata persistence.
 */
@Service
public class AdminAudioUploadService {

    private final AudioFileValidator fileValidator;
    private final AudioMetadataService audioMetadataService;
    private final AudioStorageProviderRegistry providerRegistry;
    private final MediaStorageProperties storageProperties;
    private final SongRepository songRepository;
    private final SongAudioAssetRepository audioAssetRepository;
    private final CatalogMapper catalogMapper;

    public AdminAudioUploadService(
            AudioFileValidator fileValidator,
            AudioMetadataService audioMetadataService,
            AudioStorageProviderRegistry providerRegistry,
            MediaStorageProperties storageProperties,
            SongRepository songRepository,
            SongAudioAssetRepository audioAssetRepository,
            CatalogMapper catalogMapper
    ) {
        this.fileValidator = fileValidator;
        this.audioMetadataService = audioMetadataService;
        this.providerRegistry = providerRegistry;
        this.storageProperties = storageProperties;
        this.songRepository = songRepository;
        this.audioAssetRepository = audioAssetRepository;
        this.catalogMapper = catalogMapper;
    }

    @PreAuthorize("hasRole('ADMIN')")
    public SongAudioMetadataDto uploadSongAudio(
            String songPublicId,
            MultipartFile file,
            Integer durationSeconds,
            UserPrincipal principal
    ) {
        requireAdmin(principal);
        ValidatedAudioFile validated = fileValidator.validate(file);
        AudioStorageProvider provider = providerRegistry.activeProvider();

        String objectKey = buildObjectKey(songPublicId, validated);
        SongAudioAsset pendingAsset = audioMetadataService.createPendingAsset(
                songPublicId,
                provider.providerName(),
                objectKey,
                validated,
                durationSeconds,
                principal.getId()
        );

        StoredAudioObject stored;
        try {
            stored = provider.store(new AudioUploadCommand(
                    objectKey,
                    validated.sanitizedFilename(),
                    validated.mimeType(),
                    validated.fileSizeBytes(),
                    () -> new ByteArrayInputStream(validated.bytes())
            ));
        } catch (RuntimeException ex) {
            audioMetadataService.markFailed(pendingAsset.getPublicId(), ex.getMessage());
            if (ex instanceof AudioStorageException storageEx) {
                throw storageEx;
            }
            throw new AudioStorageException("Unexpected audio storage failure during upload.");
        }

        try {
            SongAudioAsset ready = audioMetadataService.markReady(
                    pendingAsset.getPublicId(),
                    stored,
                    durationSeconds
            );
            return audioMetadataService.toDto(ready, songPublicId);
        } catch (RuntimeException ex) {
            try {
                provider.delete(stored.objectKey());
            } catch (RuntimeException ignored) {
                // Best-effort cleanup if metadata update fails
            }
            audioMetadataService.markFailed(pendingAsset.getPublicId(), ex.getMessage());
            throw ex;
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    public SongAudioMetadataDto getSongAudioMetadata(String songPublicId, UserPrincipal principal) {
        requireAdmin(principal);
        return audioMetadataService.getActiveMetadataForSong(songPublicId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<AdminSongAudioDto> listSongsForAudioManagement(UserPrincipal principal) {
        requireAdmin(principal);
        List<Song> songs = songRepository.findAllDetailedOrderByCreatedAtDesc();
        List<SongAudioAsset> assets = audioAssetRepository
                .findByUploadStatusNotOrderByUpdatedAtDesc(AudioUploadStatus.DELETED);

        Map<Long, SongAudioAsset> bestAssetBySongId = new LinkedHashMap<>();
        for (SongAudioAsset asset : assets) {
            Long songId = asset.getSong().getId();
            SongAudioAsset current = bestAssetBySongId.get(songId);
            if (current == null
                    || (current.getUploadStatus() != AudioUploadStatus.READY
                    && asset.getUploadStatus() == AudioUploadStatus.READY)) {
                bestAssetBySongId.put(songId, asset);
            }
        }

        return songs.stream()
                .map(song -> {
                    SongAudioAsset asset = bestAssetBySongId.get(song.getId());
                    return new AdminSongAudioDto(
                            catalogMapper.toSongCardDto(song),
                            song.getReleaseStatus(),
                            asset != null ? audioMetadataService.toDto(asset, song.getPublicId()) : null
                    );
                })
                .toList();
    }

    @PreAuthorize("hasRole('ADMIN')")
    public void deleteSongAudio(String songPublicId, UserPrincipal principal) {
        requireAdmin(principal);
        List<RemovedAudioObject> removed = audioMetadataService.removeActiveAudio(songPublicId);
        for (RemovedAudioObject ref : removed) {
            try {
                providerRegistry.getProvider(ref.storageProvider()).delete(ref.storageObjectKey());
            } catch (RuntimeException ignored) {
                // DB metadata is already removed; ignore remote cleanup failure for stale objects
            }
        }
    }

    private void requireAdmin(UserPrincipal principal) {
        if (principal == null) {
            throw new UnauthorizedException("Authentication is required.");
        }
        boolean isAdmin = principal.getAuthorities().stream()
                .anyMatch(auth -> "ROLE_ADMIN".equals(auth.getAuthority()));
        if (!isAdmin) {
            throw new AccessDeniedException("Admin privileges are required to manage audio uploads.");
        }
    }

    private String buildObjectKey(String songPublicId, ValidatedAudioFile validated) {
        String folder = storageProperties.effectiveUploadFolder().replaceAll("/+$", "");
        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 12);
        return folder + "/" + songPublicId + "/" + uniqueSuffix + "." + validated.audioFormat().getExtension();
    }
}
