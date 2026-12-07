package com.zolo.entity;

import com.zolo.entity.enums.ImportJobStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Audit log entry for an automated catalog discovery or metadata import job.
 */
@Entity
@Table(name = "catalog_import_jobs")
public class CatalogImportJob {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_id", nullable = false)
    private MusicSource source;

    @Column(name = "job_type", nullable = false, length = 40)
    private String jobType;

    @Enumerated(EnumType.STRING)
    @Column(name = "job_status", nullable = false, length = 30)
    private ImportJobStatus jobStatus = ImportJobStatus.PENDING;

    @Column(name = "items_discovered", nullable = false)
    private int itemsDiscovered = 0;

    @Column(name = "items_imported", nullable = false)
    private int itemsImported = 0;

    @Column(name = "error_message", length = 1000)
    private String errorMessage;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public MusicSource getSource() { return source; }
    public void setSource(MusicSource source) { this.source = source; }
    public String getJobType() { return jobType; }
    public void setJobType(String jobType) { this.jobType = jobType; }
    public ImportJobStatus getJobStatus() { return jobStatus; }
    public void setJobStatus(ImportJobStatus jobStatus) { this.jobStatus = jobStatus; }
    public int getItemsDiscovered() { return itemsDiscovered; }
    public void setItemsDiscovered(int itemsDiscovered) { this.itemsDiscovered = itemsDiscovered; }
    public int getItemsImported() { return itemsImported; }
    public void setItemsImported(int itemsImported) { this.itemsImported = itemsImported; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
    public void setFinishedAt(Instant finishedAt) { this.finishedAt = finishedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
