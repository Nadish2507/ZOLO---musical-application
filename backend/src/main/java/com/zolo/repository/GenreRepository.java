package com.zolo.repository;

import com.zolo.entity.Genre;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GenreRepository extends JpaRepository<Genre, Long> {
    Optional<Genre> findByPublicId(String publicId);
    Optional<Genre> findByNameIgnoreCase(String name);
    List<Genre> findAllByOrderByNameAsc();

    @Query("""
            SELECT g FROM Genre g
            WHERE LOWER(g.name) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!'
               OR (g.description IS NOT NULL AND LOWER(g.description) LIKE LOWER(CONCAT('%', :pattern, '%')) ESCAPE '!')
            ORDER BY g.name ASC
            """)
    List<Genre> searchByQuery(@Param("pattern") String pattern, Pageable pageable);
}
