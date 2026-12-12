package com.zolo.repository;

import com.zolo.entity.SongAudioAsset;
import com.zolo.entity.enums.AudioUploadStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SongAudioAssetRepository extends JpaRepository<SongAudioAsset, Long> {
    Optional<SongAudioAsset> findByPublicId(String publicId);

    Optional<SongAudioAsset> findFirstBySongIdAndUploadStatusOrderByUpdatedAtDesc(
            Long songId,
            AudioUploadStatus uploadStatus
    );

    List<SongAudioAsset> findBySongIdOrderByCreatedAtDesc(Long songId);

    List<SongAudioAsset> findByUploadStatusNotOrderByUpdatedAtDesc(AudioUploadStatus status);

    boolean existsByStorageProviderAndStorageObjectKey(String storageProvider, String storageObjectKey);
}
