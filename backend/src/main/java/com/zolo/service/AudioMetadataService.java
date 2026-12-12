package com.zolo.service;

import com.zolo.dto.storage.SongAudioMetadataDto;
import com.zolo.entity.Song;
import com.zolo.entity.SongAudioAsset;
import com.zolo.entity.User;
import com.zolo.entity.enums.AudioUploadStatus;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.repository.SongAudioAssetRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.storage.AudioFileValidator.ValidatedAudioFile;
import com.zolo.storage.AudioObjectNotFoundException;
import com.zolo.storage.StoredAudioObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages persistence of audio storage metadata in MySQL without storing binary media.
 */
@Service
public class AudioMetadataService {

    private final SongAudioAssetRepository audioAssetRepository;
    private final SongRepository songRepository;
    private final UserRepository userRepository;

    public AudioMetadataService(
            SongAudioAssetRepository audioAssetRepository,
            SongRepository songRepository,
            UserRepository userRepository
    ) {
        this.audioAssetRepository = audioAssetRepository;
        this.songRepository = songRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public Song requireSong(String songPublicId) {
        return songRepository.findByPublicId(songPublicId)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));
    }

    @Transactional
    public SongAudioAsset createPendingAsset(
            String songPublicId,
            String providerName,
            String objectKey,
            ValidatedAudioFile validatedFile,
            Integer durationOverrideSeconds,
            Long uploaderUserId
    ) {
        Song song = requireSong(songPublicId);
        int effectiveDuration = durationOverrideSeconds != null && durationOverrideSeconds > 0
                ? durationOverrideSeconds
                : Math.max(0, song.getDurationSeconds());

        User uploader = uploaderUserId != null ? userRepository.getReferenceById(uploaderUserId) : null;
        SongAudioAsset asset = new SongAudioAsset(
                "aud-" + UUID.randomUUID().toString().substring(0, 12),
                song,
                providerName,
                objectKey,
                validatedFile.sanitizedFilename(),
                validatedFile.mimeType(),
                validatedFile.audioFormat(),
                validatedFile.fileSizeBytes(),
                effectiveDuration,
                validatedFile.sha256Checksum(),
                uploader
        );
        return audioAssetRepository.saveAndFlush(asset);
    }

    @Transactional
    public SongAudioAsset markReady(
            String assetPublicId,
            StoredAudioObject stored,
            Integer durationOverrideSeconds
    ) {
        SongAudioAsset asset = audioAssetRepository.findByPublicId(assetPublicId)
                .orElseThrow(() -> new AudioObjectNotFoundException("Audio metadata record not found."));

        Song song = asset.getSong();
        List<SongAudioAsset> previousAssets = audioAssetRepository.findBySongIdOrderByCreatedAtDesc(song.getId());
        for (SongAudioAsset existing : previousAssets) {
            if (!existing.getId().equals(asset.getId()) && existing.getUploadStatus() == AudioUploadStatus.READY) {
                existing.setUploadStatus(AudioUploadStatus.DELETED);
            }
        }

        asset.setStorageProvider(stored.providerName());
        asset.setStorageObjectKey(stored.objectKey());
        asset.setProviderAssetId(stored.providerAssetId());
        asset.setUploadStatus(AudioUploadStatus.READY);
        asset.setFailureReason(null);
        if (durationOverrideSeconds != null && durationOverrideSeconds > 0) {
            asset.setDurationSeconds(durationOverrideSeconds);
            song.setDurationSeconds(durationOverrideSeconds);
        }

        song.setAudioStorageKey(stored.objectKey());
        songRepository.saveAndFlush(song);
        return audioAssetRepository.saveAndFlush(asset);
    }

    @Transactional
    public void markFailed(String assetPublicId, String reason) {
        audioAssetRepository.findByPublicId(assetPublicId).ifPresent(asset -> {
            asset.setUploadStatus(AudioUploadStatus.FAILED);
            asset.setFailureReason(truncateReason(reason));
            audioAssetRepository.saveAndFlush(asset);
        });
    }

    @Transactional(readOnly = true)
    public SongAudioAsset requireActiveReadyAsset(String songPublicId, boolean includeUnpublished) {
        Song song = requireSong(songPublicId);
        if (!includeUnpublished && song.getReleaseStatus() != ReleaseStatus.PUBLISHED) {
            throw new ResourceNotFoundException("Song not found.");
        }
        return audioAssetRepository
                .findFirstBySongIdAndUploadStatusOrderByUpdatedAtDesc(song.getId(), AudioUploadStatus.READY)
                .orElseThrow(() -> new AudioObjectNotFoundException("No ready audio asset exists for this song."));
    }

    @Transactional(readOnly = true)
    public SongAudioMetadataDto getActiveMetadataForSong(String songPublicId) {
        SongAudioAsset asset = requireActiveReadyAsset(songPublicId, true);
        return toDto(asset, songPublicId);
    }

    @Transactional(readOnly = true)
    public Optional<SongAudioMetadataDto> findLatestMetadataForSong(String songPublicId) {
        Song song = requireSong(songPublicId);
        return findLatestAssetEntity(song.getId()).map(asset -> toDto(asset, songPublicId));
    }

    @Transactional(readOnly = true)
    public Optional<SongAudioMetadataDto> findLatestAssetEntityDto(Long songId, String songPublicId) {
        return findLatestAssetEntity(songId).map(asset -> toDto(asset, songPublicId));
    }

    private Optional<SongAudioAsset> findLatestAssetEntity(Long songId) {
        Optional<SongAudioAsset> ready = audioAssetRepository
                .findFirstBySongIdAndUploadStatusOrderByUpdatedAtDesc(songId, AudioUploadStatus.READY);
        if (ready.isPresent()) {
            return ready;
        }
        return audioAssetRepository.findBySongIdOrderByCreatedAtDesc(songId).stream()
                .filter(asset -> asset.getUploadStatus() != AudioUploadStatus.DELETED)
                .findFirst();
    }

    @Transactional
    public List<RemovedAudioObject> removeActiveAudio(String songPublicId) {
        Song song = requireSong(songPublicId);
        List<SongAudioAsset> assets = audioAssetRepository.findBySongIdOrderByCreatedAtDesc(song.getId());
        List<RemovedAudioObject> removed = new ArrayList<>();
        for (SongAudioAsset asset : assets) {
            if (asset.getUploadStatus() == AudioUploadStatus.READY) {
                asset.setUploadStatus(AudioUploadStatus.DELETED);
                audioAssetRepository.saveAndFlush(asset);
                removed.add(new RemovedAudioObject(asset.getStorageProvider(), asset.getStorageObjectKey()));
            }
        }
        if (song.getAudioStorageKey() != null) {
            song.setAudioStorageKey(null);
            songRepository.saveAndFlush(song);
        }
        return removed;
    }

    public record RemovedAudioObject(String storageProvider, String storageObjectKey) {
    }

    public SongAudioMetadataDto toDto(SongAudioAsset asset) {
        return toDto(asset, asset.getSong().getPublicId());
    }

    public SongAudioMetadataDto toDto(SongAudioAsset asset, String songPublicId) {
        return new SongAudioMetadataDto(
                asset.getPublicId(),
                songPublicId,
                asset.getStorageProvider(),
                asset.getStorageObjectKey(),
                asset.getOriginalFilename(),
                asset.getMimeType(),
                asset.getAudioFormat(),
                asset.getFileSizeBytes(),
                asset.getDurationSeconds(),
                asset.getSha256Checksum(),
                asset.getUploadStatus(),
                asset.getFailureReason(),
                asset.getCreatedAt(),
                asset.getUpdatedAt()
        );
    }

    private String truncateReason(String reason) {
        if (reason == null || reason.isBlank()) {
            return "Upload failed.";
        }
        return reason.length() > 500 ? reason.substring(0, 500) : reason;
    }
}
