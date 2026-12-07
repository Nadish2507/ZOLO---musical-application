package com.zolo.repository;

import com.zolo.entity.Album;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlbumRepository extends JpaRepository<Album, Long> {
    Optional<Album> findByPublicId(String publicId);
    List<Album> findByPrimaryArtistIdAndReleaseStatusOrderByReleaseDateDesc(Long primaryArtistId, ReleaseStatus releaseStatus);
    List<Album> findByReleaseStatusOrderByReleaseDateDesc(ReleaseStatus releaseStatus);
}
