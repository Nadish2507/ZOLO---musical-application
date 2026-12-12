-- V5: Audio storage asset metadata table (provider-independent metadata; binary audio stored in external object storage)

CREATE TABLE song_audio_assets (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    song_id BIGINT NOT NULL,
    storage_provider VARCHAR(40) NOT NULL,
    storage_object_key VARCHAR(500) NOT NULL,
    provider_asset_id VARCHAR(255) NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    audio_format VARCHAR(20) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    duration_seconds INT NOT NULL,
    sha256_checksum VARCHAR(64) NOT NULL,
    upload_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    failure_reason VARCHAR(500) NULL,
    uploaded_by_user_id BIGINT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_song_audio_assets PRIMARY KEY (id),
    CONSTRAINT uq_song_audio_assets_public_id UNIQUE (public_id),
    CONSTRAINT uq_song_audio_assets_provider_key UNIQUE (storage_provider, storage_object_key),
    CONSTRAINT fk_audio_assets_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE,
    CONSTRAINT fk_audio_assets_uploader FOREIGN KEY (uploaded_by_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_audio_assets_song_status ON song_audio_assets (song_id, upload_status, updated_at);
CREATE INDEX idx_audio_assets_status_created ON song_audio_assets (upload_status, created_at);
CREATE INDEX idx_audio_assets_sha256 ON song_audio_assets (sha256_checksum);
