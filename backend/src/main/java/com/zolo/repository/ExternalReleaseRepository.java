package com.zolo.repository;

import com.zolo.entity.ExternalRelease;
import com.zolo.entity.enums.DiscoveryStatus;
import com.zolo.entity.enums.ReleaseStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExternalReleaseRepository extends JpaRepository<ExternalRelease, Long> {
    Optional<ExternalRelease> findBySourceIdAndExternalId(Long sourceId, String externalId);
    List<ExternalRelease> findByFingerprint(String fingerprint);
    List<ExternalRelease> findByDiscoveryStatusAndReleaseStatus(DiscoveryStatus discoveryStatus, ReleaseStatus releaseStatus);
}
