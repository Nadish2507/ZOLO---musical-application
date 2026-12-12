package com.zolo.repository;

import com.zolo.entity.Album;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlbumRepository extends JpaRepository<Album, Long> {
    Optional<Album> findByPublicId(String publicId);
    List<Album> findByPrimaryArtistIdAndReleaseStatusOrderByReleaseDateDesc(Long primaryArtistId, ReleaseStatus releaseStatus);
    List<Album> findByReleaseStatusOrderByReleaseDateDesc(ReleaseStatus releaseStatus);
    long countByReleaseStatus(ReleaseStatus releaseStatus);

    @Query("""
            SELECT a FROM Album a
            LEFT JOIN FETCH a.primaryArtist
            ORDER BY a.title ASC, a.id ASC
            """)
    List<Album> findAllDetailedOrderByTitleAsc();

    @Query("""
            SELECT a FROM Album a
            JOIN FETCH a.primaryArtist pa
            WHERE a.publicId = :publicId
              AND a.releaseStatus = :status
              AND pa.releaseStatus = :status
            """)
    Optional<Album> findPublishedDetailedByPublicId(
            @Param("publicId") String publicId,
            @Param("status") ReleaseStatus status
    );

    @Query("""
            SELECT a FROM Album a
            JOIN FETCH a.primaryArtist pa
            WHERE a.releaseStatus = :status
              AND pa.releaseStatus = :status
            ORDER BY a.publishedAt DESC, a.title ASC, a.id ASC
            """)
    List<Album> findPublishedDefaultOrder(
            @Param("status") ReleaseStatus status,
            Pageable pageable
    );

    @Query("""
            SELECT a FROM Album a
            JOIN FETCH a.primaryArtist pa
            WHERE a.releaseStatus = :status
              AND pa.releaseStatus = :status
            ORDER BY a.releaseYear DESC, a.releaseDate DESC, a.publishedAt DESC, a.id ASC
            """)
    List<Album> findPublishedReleaseOrder(
            @Param("status") ReleaseStatus status,
            Pageable pageable
    );

    @Query("""
            SELECT a FROM Album a
            JOIN FETCH a.primaryArtist pa
            WHERE a.primaryArtist.id = :artistId
              AND a.releaseStatus = :status
              AND pa.releaseStatus = :status
            ORDER BY a.releaseYear DESC, a.releaseDate DESC, a.id ASC
            """)
    List<Album> findPublishedByArtistId(
            @Param("artistId") Long artistId,
            @Param("status") ReleaseStatus status
    );

    @Query("""
            SELECT a FROM Album a
            JOIN FETCH a.primaryArtist pa
            WHERE a.releaseStatus = :status
              AND pa.releaseStatus = :status
              AND (
                  LOWER(a.title) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
                  OR LOWER(pa.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
              )
            ORDER BY a.releaseYear DESC, a.title ASC
            """)
    List<Album> searchPublished(
            @Param("status") ReleaseStatus status,
            @Param("pattern") String pattern,
            Pageable pageable
    );
}
