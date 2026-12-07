package com.zolo.repository;

import com.zolo.entity.Playlist;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlaylistRepository extends JpaRepository<Playlist, Long> {
    Optional<Playlist> findByPublicId(String publicId);
    List<Playlist> findByOwnerIdOrderByUpdatedAtDesc(Long ownerId);
    List<Playlist> findByIsPublicTrueOrderByUpdatedAtDesc();
}
