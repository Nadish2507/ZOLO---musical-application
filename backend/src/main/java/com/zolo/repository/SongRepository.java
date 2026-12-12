package com.zolo.repository;

import com.zolo.entity.Song;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SongRepository extends JpaRepository<Song, Long> {
    Optional<Song> findByPublicId(String publicId);
    List<Song> findByAlbumIdOrderByTrackNumberAsc(Long albumId);
    List<Song> findByReleaseStatusOrderByReleaseDateDesc(ReleaseStatus releaseStatus);
    long countByReleaseStatus(ReleaseStatus releaseStatus);

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            WHERE s.publicId = :publicId
            """)
    Optional<Song> findDetailedByPublicId(@Param("publicId") String publicId);

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.album a
            LEFT JOIN FETCH a.primaryArtist
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            WHERE s.publicId = :publicId
              AND s.releaseStatus = :status
            """)
    Optional<Song> findDetailedByPublicIdAndReleaseStatus(
            @Param("publicId") String publicId,
            @Param("status") ReleaseStatus status
    );

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.album a
            LEFT JOIN FETCH a.primaryArtist
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            WHERE s.id IN :ids
            """)
    List<Song> findAllDetailedByIdIn(@Param("ids") Collection<Long> ids);

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.album a
            LEFT JOIN FETCH a.primaryArtist
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            ORDER BY s.createdAt DESC, s.id DESC
            """)
    List<Song> findAllDetailedOrderByCreatedAtDesc();

    @Query("""
            SELECT s.id FROM Song s
            WHERE s.releaseStatus = :status
            ORDER BY s.publishedAt DESC, s.releaseDate DESC, s.id ASC
            """)
    List<Long> findPublishedIds(@Param("status") ReleaseStatus status, Pageable pageable);

    @Query("""
            SELECT s.id FROM Song s
            WHERE s.releaseStatus = :status
              AND EXISTS (
                  SELECT 1 FROM Genre g
                  WHERE g MEMBER OF s.genres
                    AND g.publicId = :genrePublicId
              )
            ORDER BY s.publishedAt DESC, s.releaseDate DESC, s.id ASC
            """)
    List<Long> findPublishedIdsByGenrePublicId(
            @Param("status") ReleaseStatus status,
            @Param("genrePublicId") String genrePublicId,
            Pageable pageable
    );

    @Query("""
            SELECT s.id FROM Song s
            WHERE s.releaseStatus = :status
            ORDER BY s.playCount DESC, s.releaseDate DESC, s.publishedAt DESC, s.id ASC
            """)
    List<Long> findTrendingPublishedIds(@Param("status") ReleaseStatus status, Pageable pageable);

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.album a
            LEFT JOIN FETCH a.primaryArtist
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            WHERE s.album.id = :albumId
              AND s.releaseStatus = :status
            ORDER BY s.trackNumber ASC, s.id ASC
            """)
    List<Song> findDetailedByAlbumIdAndReleaseStatus(
            @Param("albumId") Long albumId,
            @Param("status") ReleaseStatus status
    );

    @Query("""
            SELECT s.id FROM Song s
            WHERE s.releaseStatus = :status
              AND EXISTS (
                  SELECT 1 FROM SongArtist sa
                  WHERE sa.song = s
                    AND sa.artist.id = :artistId
              )
            ORDER BY s.playCount DESC, s.releaseDate DESC, s.id ASC
            """)
    List<Long> findPublishedIdsByArtistId(
            @Param("status") ReleaseStatus status,
            @Param("artistId") Long artistId
    );

    @Query("""
            SELECT s.id FROM Song s
            LEFT JOIN s.album a
            WHERE s.releaseStatus = :status
              AND (
                  LOWER(s.title) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
                  OR (a IS NOT NULL AND a.releaseStatus = :status
                      AND LOWER(a.title) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!')
                  OR EXISTS (
                      SELECT 1 FROM SongArtist sa
                      JOIN sa.artist ar
                      WHERE sa.song = s
                        AND ar.releaseStatus = :status
                        AND LOWER(ar.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
                  )
                  OR EXISTS (
                      SELECT 1 FROM Genre g
                      WHERE g MEMBER OF s.genres
                        AND LOWER(g.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
                  )
              )
            ORDER BY s.playCount DESC, s.releaseDate DESC, s.id ASC
            """)
    List<Long> searchPublishedIds(
            @Param("status") ReleaseStatus status,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Query("""
            SELECT s.album.id, COUNT(s.id) FROM Song s
            WHERE s.album.id IN :albumIds
              AND s.releaseStatus = :status
            GROUP BY s.album.id
            """)
    List<Object[]> countPublishedTracksByAlbumIds(
            @Param("albumIds") Collection<Long> albumIds,
            @Param("status") ReleaseStatus status
    );

    @Query("""
            SELECT g.id, COUNT(s.id) FROM Song s
            JOIN s.genres g
            WHERE s.releaseStatus = :status
            GROUP BY g.id
            """)
    List<Object[]> countPublishedTracksGroupedByGenre(@Param("status") ReleaseStatus status);
}
