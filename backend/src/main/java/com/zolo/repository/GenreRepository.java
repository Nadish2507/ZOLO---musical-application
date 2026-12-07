package com.zolo.repository;

import com.zolo.entity.Genre;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GenreRepository extends JpaRepository<Genre, Long> {
    Optional<Genre> findByPublicId(String publicId);
    Optional<Genre> findByNameIgnoreCase(String name);
}
