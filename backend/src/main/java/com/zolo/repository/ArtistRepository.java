package com.zolo.repository;

import com.zolo.entity.Artist;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArtistRepository extends JpaRepository<Artist, Long> {
    Optional<Artist> findByPublicId(String publicId);
    boolean existsByPublicId(String publicId);
}
