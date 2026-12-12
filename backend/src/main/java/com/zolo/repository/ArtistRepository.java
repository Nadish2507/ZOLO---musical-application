package com.zolo.repository;

import com.zolo.entity.Artist;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ArtistRepository extends JpaRepository<Artist, Long> {
    Optional<Artist> findByPublicId(String publicId);
    Optional<Artist> findByPublicIdAndReleaseStatus(String publicId, ReleaseStatus releaseStatus);
    boolean existsByPublicId(String publicId);
    long countByReleaseStatus(ReleaseStatus releaseStatus);
    List<Artist> findAllByOrderByNameAsc();

    List<Artist> findByReleaseStatusOrderByVerifiedDescNameAsc(ReleaseStatus releaseStatus, Pageable pageable);

    @Query("""
            SELECT a FROM Artist a
            WHERE a.releaseStatus = :status
              AND LOWER(a.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
            ORDER BY a.verified DESC, a.name ASC
            """)
    List<Artist> searchPublished(
            @Param("status") ReleaseStatus status,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Query("""
            SELECT a FROM Artist a
            WHERE a.releaseStatus = :status
              AND a.id <> :excludeArtistId
              AND EXISTS (
                  SELECT 1 FROM SongArtist sa
                  JOIN sa.song s
                  JOIN s.genres g
                  WHERE sa.artist = a
                    AND s.releaseStatus = :status
                    AND g.id IN :genreIds
              )
            ORDER BY a.verified DESC, a.name ASC
            """)
    List<Artist> findRelatedPublishedByGenreIds(
            @Param("status") ReleaseStatus status,
            @Param("excludeArtistId") Long excludeArtistId,
            @Param("genreIds") Collection<Long> genreIds,
            Pageable pageable
    );
}
