-- V2: Music catalogue tables (artists, genres, albums, songs, and multi-artist/genre junctions)

CREATE TABLE artists (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL,
    bio VARCHAR(1000) NULL,
    artwork_url VARCHAR(500) NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    external_provider VARCHAR(50) NULL,
    external_id VARCHAR(150) NULL,
    release_status VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    published_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_artists PRIMARY KEY (id),
    CONSTRAINT uq_artists_public_id UNIQUE (public_id),
    CONSTRAINT uq_artists_external UNIQUE (external_provider, external_id)
);

CREATE TABLE genres (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_genres PRIMARY KEY (id),
    CONSTRAINT uq_genres_public_id UNIQUE (public_id),
    CONSTRAINT uq_genres_name UNIQUE (name)
);

CREATE TABLE albums (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    primary_artist_id BIGINT NOT NULL,
    album_type VARCHAR(20) NOT NULL,
    release_date DATE NULL,
    release_year INT NULL,
    description VARCHAR(1000) NULL,
    artwork_url VARCHAR(500) NULL,
    external_provider VARCHAR(50) NULL,
    external_id VARCHAR(150) NULL,
    release_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    approved_at TIMESTAMP(6) NULL,
    scheduled_at TIMESTAMP(6) NULL,
    published_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_albums PRIMARY KEY (id),
    CONSTRAINT uq_albums_public_id UNIQUE (public_id),
    CONSTRAINT uq_albums_external UNIQUE (external_provider, external_id),
    CONSTRAINT fk_albums_primary_artist FOREIGN KEY (primary_artist_id) REFERENCES artists (id) ON DELETE RESTRICT
);

CREATE TABLE songs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    album_id BIGINT NULL,
    track_number INT NULL,
    duration_seconds INT NOT NULL,
    explicit_content BOOLEAN NOT NULL DEFAULT FALSE,
    audio_storage_key VARCHAR(500) NULL,
    artwork_url VARCHAR(500) NULL,
    release_date DATE NULL,
    external_provider VARCHAR(50) NULL,
    external_id VARCHAR(150) NULL,
    release_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    play_count BIGINT NOT NULL DEFAULT 0,
    approved_at TIMESTAMP(6) NULL,
    scheduled_at TIMESTAMP(6) NULL,
    published_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_songs PRIMARY KEY (id),
    CONSTRAINT uq_songs_public_id UNIQUE (public_id),
    CONSTRAINT uq_songs_external UNIQUE (external_provider, external_id),
    CONSTRAINT fk_songs_album FOREIGN KEY (album_id) REFERENCES albums (id) ON DELETE SET NULL
);

CREATE TABLE song_artists (
    song_id BIGINT NOT NULL,
    artist_id BIGINT NOT NULL,
    credit_role VARCHAR(20) NOT NULL,
    display_order INT NOT NULL DEFAULT 1,
    CONSTRAINT pk_song_artists PRIMARY KEY (song_id, artist_id, credit_role),
    CONSTRAINT fk_song_artists_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE,
    CONSTRAINT fk_song_artists_artist FOREIGN KEY (artist_id) REFERENCES artists (id) ON DELETE CASCADE
);

CREATE TABLE song_genres (
    song_id BIGINT NOT NULL,
    genre_id BIGINT NOT NULL,
    CONSTRAINT pk_song_genres PRIMARY KEY (song_id, genre_id),
    CONSTRAINT fk_song_genres_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE,
    CONSTRAINT fk_song_genres_genre FOREIGN KEY (genre_id) REFERENCES genres (id) ON DELETE CASCADE
);

CREATE INDEX idx_artists_name ON artists (name);
CREATE INDEX idx_artists_status ON artists (release_status, published_at);
CREATE INDEX idx_albums_title ON albums (title);
CREATE INDEX idx_albums_primary_artist ON albums (primary_artist_id);
CREATE INDEX idx_albums_status ON albums (release_status, published_at);
CREATE INDEX idx_songs_title ON songs (title);
CREATE INDEX idx_songs_album ON songs (album_id, track_number);
CREATE INDEX idx_songs_status ON songs (release_status, published_at);
CREATE INDEX idx_songs_release_date ON songs (release_date);
CREATE INDEX idx_song_artists_artist ON song_artists (artist_id);
CREATE INDEX idx_song_genres_genre ON song_genres (genre_id);
