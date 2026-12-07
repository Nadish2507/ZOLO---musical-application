package com.zolo.repository;

import com.zolo.entity.MusicSource;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MusicSourceRepository extends JpaRepository<MusicSource, Long> {
    Optional<MusicSource> findBySourceCode(String sourceCode);
    List<MusicSource> findByEnabledTrueOrderByPriorityAsc();
}
