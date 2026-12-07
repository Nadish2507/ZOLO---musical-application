package com.zolo.repository;

import com.zolo.entity.LikedSong;
import com.zolo.entity.LikedSongId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LikedSongRepository extends JpaRepository<LikedSong, LikedSongId> {
    List<LikedSong> findByUserIdOrderByLikedAtDesc(Long userId);
    boolean existsByUserIdAndSongId(Long userId, Long songId);
    void deleteByUserIdAndSongId(Long userId, Long songId);
}
