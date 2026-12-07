package com.zolo.entity;

import com.zolo.entity.enums.DiscoveryStatus;
import com.zolo.entity.enums.ReleaseStatus;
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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Staged external release candidate discovered from an external music source before or after catalog import.
 */
@Entity
@Table(name = "external_releases")
public class ExternalRelease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_id", nullable = false)
    private MusicSource source;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "import_job_id")
    private CatalogImportJob importJob;

    @Column(name = "external_id", nullable = false, length = 150)
    private String externalId;

    @Column(name = "release_type", nullable = false, length = 20)
    private String releaseType;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(name = "artist_names", length = 500)
    private String artistNames;

    @Column(length = 128)
    private String fingerprint;

    @Enumerated(EnumType.STRING)
    @Column(name = "discovery_status", nullable = false, length = 30)
    private DiscoveryStatus discoveryStatus = DiscoveryStatus.DISCOVERED;

    @Enumerated(EnumType.STRING)
    @Column(name = "release_status", nullable = false, length = 30)
    private ReleaseStatus releaseStatus = ReleaseStatus.DRAFT;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "linked_album_id")
    private Album linkedAlbum;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "linked_song_id")
    private Song linkedSong;

    @Column(name = "discovered_at", nullable = false)
    private Instant discoveredAt;

    @Column(name = "imported_at")
    private Instant importedAt;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "raw_payload_json", columnDefinition = "TEXT")
    private String rawPayloadJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.discoveredAt == null) {
            this.discoveredAt = now;
        }
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public MusicSource getSource() { return source; }
    public void setSource(MusicSource source) { this.source = source; }
    public CatalogImportJob getImportJob() { return importJob; }
    public void setImportJob(CatalogImportJob importJob) { this.importJob = importJob; }
    public String getExternalId() { return externalId; }
    public void setExternalId(String externalId) { this.externalId = externalId; }
    public String getReleaseType() { return releaseType; }
    public void setReleaseType(String releaseType) { this.releaseType = releaseType; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getArtistNames() { return artistNames; }
    public void setArtistNames(String artistNames) { this.artistNames = artistNames; }
    public String getFingerprint() { return fingerprint; }
    public void setFingerprint(String fingerprint) { this.fingerprint = fingerprint; }
    public DiscoveryStatus getDiscoveryStatus() { return discoveryStatus; }
    public void setDiscoveryStatus(DiscoveryStatus discoveryStatus) { this.discoveryStatus = discoveryStatus; }
    public ReleaseStatus getReleaseStatus() { return releaseStatus; }
    public void setReleaseStatus(ReleaseStatus releaseStatus) { this.releaseStatus = releaseStatus; }
    public Album getLinkedAlbum() { return linkedAlbum; }
    public void setLinkedAlbum(Album linkedAlbum) { this.linkedAlbum = linkedAlbum; }
    public Song getLinkedSong() { return linkedSong; }
    public void setLinkedSong(Song linkedSong) { this.linkedSong = linkedSong; }
    public Instant getDiscoveredAt() { return discoveredAt; }
    public void setDiscoveredAt(Instant discoveredAt) { this.discoveredAt = discoveredAt; }
    public Instant getImportedAt() { return importedAt; }
    public void setImportedAt(Instant importedAt) { this.importedAt = importedAt; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
    public Instant getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; }
    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }
    public String getRawPayloadJson() { return rawPayloadJson; }
    public void setRawPayloadJson(String rawPayloadJson) { this.rawPayloadJson = rawPayloadJson; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
