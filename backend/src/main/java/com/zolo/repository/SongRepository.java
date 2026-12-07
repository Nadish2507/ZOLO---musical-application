package com.zolo.repository;

import com.zolo.entity.Song;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SongRepository extends JpaRepository<Song, Long> {
    Optional<Song> findByPublicId(String publicId);
    List<Song> findByAlbumIdOrderByTrackNumberAsc(Long albumId);
    List<Song> findByReleaseStatusOrderByReleaseDateDesc(ReleaseStatus releaseStatus);

    @Query("""
            SELECT DISTINCT s FROM Song s
            LEFT JOIN FETCH s.artistCredits sa
            LEFT JOIN FETCH sa.artist
            LEFT JOIN FETCH s.genres
            WHERE s.publicId = :publicId
            """)
    Optional<Song> findDetailedByPublicId(@Param("publicId") String publicId);
}
