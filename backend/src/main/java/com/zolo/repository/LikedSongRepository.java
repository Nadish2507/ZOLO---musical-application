package com.zolo.repository;

import com.zolo.entity.LikedSong;
import com.zolo.entity.LikedSongId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LikedSongRepository extends JpaRepository<LikedSong, LikedSongId> {
    List<LikedSong> findByUserIdOrderByLikedAtDesc(Long userId);
    boolean existsByUserIdAndSongId(Long userId, Long songId);
    void deleteByUserIdAndSongId(Long userId, Long songId);

    @Query("""
            SELECT ls.song.id FROM LikedSong ls
            WHERE ls.user.id = :userId
            ORDER BY ls.likedAt DESC
            """)
    List<Long> findSongIdsByUserIdOrderByLikedAtDesc(@Param("userId") Long userId);
}
