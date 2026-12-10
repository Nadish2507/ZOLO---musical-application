package com.zolo.repository;

import com.zolo.entity.Playlist;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlaylistRepository extends JpaRepository<Playlist, Long> {
    Optional<Playlist> findByPublicId(String publicId);
    List<Playlist> findByOwnerIdOrderByUpdatedAtDesc(Long ownerId);
    List<Playlist> findByIsPublicTrueOrderByUpdatedAtDesc();
    long countByIsPublicTrue();

    @Query("""
            SELECT p FROM Playlist p
            WHERE p.isPublic = TRUE
            ORDER BY p.updatedAt DESC, p.id ASC
            """)
    List<Playlist> findPublicPlaylists(Pageable pageable);

    @Query("""
            SELECT p FROM Playlist p
            WHERE p.isPublic = TRUE
              AND (
                  LOWER(p.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
                  OR (p.description IS NOT NULL AND LOWER(p.description) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!')
              )
            ORDER BY p.updatedAt DESC, p.id ASC
            """)
    List<Playlist> searchPublicPlaylists(@Param("pattern") String pattern, Pageable pageable);
}
