package com.zolo.repository;

import com.zolo.entity.ListeningHistory;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ListeningHistoryRepository extends JpaRepository<ListeningHistory, Long> {
    List<ListeningHistory> findByUserIdOrderByPlayedAtDesc(Long userId);
    Optional<ListeningHistory> findByPlaybackSessionId(String playbackSessionId);
}
