package com.zolo.repository;

import com.zolo.entity.CatalogImportJob;
import com.zolo.entity.enums.ImportJobStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CatalogImportJobRepository extends JpaRepository<CatalogImportJob, Long> {
    List<CatalogImportJob> findBySourceIdOrderByCreatedAtDesc(Long sourceId);
    List<CatalogImportJob> findByJobStatusOrderByCreatedAtAsc(ImportJobStatus jobStatus);
}
