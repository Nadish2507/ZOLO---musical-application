package com.zolo.repository;

import com.zolo.entity.ReleaseSubmission;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReleaseSubmissionRepository extends JpaRepository<ReleaseSubmission, Long> {
    List<ReleaseSubmission> findByReleaseStatusOrderBySubmittedAtAsc(ReleaseStatus releaseStatus);
    List<ReleaseSubmission> findByTargetPublicId(String targetPublicId);
}
