package com.zolo.repository;

import com.zolo.entity.FollowedArtist;
import com.zolo.entity.FollowedArtistId;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FollowedArtistRepository extends JpaRepository<FollowedArtist, FollowedArtistId> {
    List<FollowedArtist> findByUserIdOrderByFollowedAtDesc(Long userId);
    boolean existsByUserIdAndArtistId(Long userId, Long artistId);
    void deleteByUserIdAndArtistId(Long userId, Long artistId);
}
