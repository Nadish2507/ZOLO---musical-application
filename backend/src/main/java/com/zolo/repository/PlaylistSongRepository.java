package com.zolo.repository;

import com.zolo.entity.PlaylistSong;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlaylistSongRepository extends JpaRepository<PlaylistSong, Long> {
    List<PlaylistSong> findByPlaylistIdOrderByPositionAsc(Long playlistId);
    Optional<PlaylistSong> findByPlaylistIdAndSongId(Long playlistId, Long songId);
    void deleteByPlaylistIdAndSongId(Long playlistId, Long songId);

    @Query("""
            SELECT ps FROM PlaylistSong ps
            JOIN FETCH ps.song s
            WHERE ps.playlist.id = :playlistId
            ORDER BY ps.position ASC, ps.id ASC
            """)
    List<PlaylistSong> findByPlaylistIdWithSongOrderByPositionAsc(@Param("playlistId") Long playlistId);

    @Query("""
            SELECT ps FROM PlaylistSong ps
            JOIN FETCH ps.song s
            WHERE ps.playlist.id IN :playlistIds
            ORDER BY ps.playlist.id ASC, ps.position ASC, ps.id ASC
            """)
    List<PlaylistSong> findByPlaylistIdInWithSongOrderByPositionAsc(@Param("playlistIds") Collection<Long> playlistIds);

    @Query("""
            SELECT ps.playlist.id, ps.song.id FROM PlaylistSong ps
            WHERE ps.playlist.id IN :playlistIds
              AND ps.song.releaseStatus = :status
            ORDER BY ps.playlist.id ASC, ps.position ASC, ps.id ASC
            """)
    List<Object[]> findPublishedSongIdsByPlaylistIds(
            @Param("playlistIds") Collection<Long> playlistIds,
            @Param("status") ReleaseStatus status
    );
}
