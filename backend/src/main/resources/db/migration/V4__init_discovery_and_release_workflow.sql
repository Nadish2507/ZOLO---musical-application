-- V4: Automated hybrid music discovery and release lifecycle moderation tables

CREATE TABLE music_sources (
    id BIGINT NOT NULL AUTO_INCREMENT,
    source_code VARCHAR(50) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    base_url VARCHAR(255) NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    priority INT NOT NULL DEFAULT 100,
    last_synced_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_music_sources PRIMARY KEY (id),
    CONSTRAINT uq_music_sources_code UNIQUE (source_code)
);

CREATE TABLE catalog_import_jobs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    source_id BIGINT NOT NULL,
    job_type VARCHAR(40) NOT NULL,
    job_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    items_discovered INT NOT NULL DEFAULT 0,
    items_imported INT NOT NULL DEFAULT 0,
    error_message VARCHAR(1000) NULL,
    started_at TIMESTAMP(6) NULL,
    finished_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_catalog_import_jobs PRIMARY KEY (id),
    CONSTRAINT fk_import_jobs_source FOREIGN KEY (source_id) REFERENCES music_sources (id) ON DELETE RESTRICT
);

CREATE TABLE external_releases (
    id BIGINT NOT NULL AUTO_INCREMENT,
    source_id BIGINT NOT NULL,
    import_job_id BIGINT NULL,
    external_id VARCHAR(150) NOT NULL,
    release_type VARCHAR(20) NOT NULL,
    title VARCHAR(250) NOT NULL,
    artist_names VARCHAR(500) NULL,
    fingerprint VARCHAR(128) NULL,
    discovery_status VARCHAR(30) NOT NULL DEFAULT 'DISCOVERED',
    release_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    linked_album_id BIGINT NULL,
    linked_song_id BIGINT NULL,
    discovered_at TIMESTAMP(6) NOT NULL,
    imported_at TIMESTAMP(6) NULL,
    approved_at TIMESTAMP(6) NULL,
    scheduled_at TIMESTAMP(6) NULL,
    published_at TIMESTAMP(6) NULL,
    raw_payload_json TEXT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_external_releases PRIMARY KEY (id),
    CONSTRAINT uq_external_releases_source_ext UNIQUE (source_id, external_id),
    CONSTRAINT fk_external_releases_source FOREIGN KEY (source_id) REFERENCES music_sources (id) ON DELETE RESTRICT,
    CONSTRAINT fk_external_releases_job FOREIGN KEY (import_job_id) REFERENCES catalog_import_jobs (id) ON DELETE SET NULL,
    CONSTRAINT fk_external_releases_album FOREIGN KEY (linked_album_id) REFERENCES albums (id) ON DELETE SET NULL,
    CONSTRAINT fk_external_releases_song FOREIGN KEY (linked_song_id) REFERENCES songs (id) ON DELETE SET NULL
);

CREATE TABLE release_submissions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    external_release_id BIGINT NULL,
    submitted_by_user_id BIGINT NULL,
    reviewed_by_user_id BIGINT NULL,
    target_type VARCHAR(20) NOT NULL,
    target_public_id VARCHAR(100) NULL,
    release_status VARCHAR(30) NOT NULL DEFAULT 'PENDING_REVIEW',
    moderation_notes VARCHAR(1000) NULL,
    submitted_at TIMESTAMP(6) NOT NULL,
    approved_at TIMESTAMP(6) NULL,
    scheduled_at TIMESTAMP(6) NULL,
    published_at TIMESTAMP(6) NULL,
    reviewed_at TIMESTAMP(6) NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_release_submissions PRIMARY KEY (id),
    CONSTRAINT fk_submissions_external_release FOREIGN KEY (external_release_id) REFERENCES external_releases (id) ON DELETE SET NULL,
    CONSTRAINT fk_submissions_submitted_by FOREIGN KEY (submitted_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_submissions_reviewed_by FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_import_jobs_source_status ON catalog_import_jobs (source_id, job_status, created_at);
CREATE INDEX idx_external_releases_fingerprint ON external_releases (fingerprint);
CREATE INDEX idx_external_releases_statuses ON external_releases (discovery_status, release_status);
CREATE INDEX idx_external_releases_scheduled ON external_releases (release_status, scheduled_at);
CREATE INDEX idx_release_submissions_status ON release_submissions (release_status, submitted_at);
