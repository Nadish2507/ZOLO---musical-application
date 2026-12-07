-- V3: Playlists and personal music library tables

CREATE TABLE playlists (
    id BIGINT NOT NULL AUTO_INCREMENT,
    public_id VARCHAR(100) NOT NULL,
    owner_id BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(500) NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    artwork_url VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_playlists PRIMARY KEY (id),
    CONSTRAINT uq_playlists_public_id UNIQUE (public_id),
    CONSTRAINT fk_playlists_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE playlist_songs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    playlist_id BIGINT NOT NULL,
    song_id BIGINT NOT NULL,
    position INT NOT NULL,
    added_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_playlist_songs PRIMARY KEY (id),
    CONSTRAINT uq_playlist_songs_pair UNIQUE (playlist_id, song_id),
    CONSTRAINT fk_playlist_songs_playlist FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE,
    CONSTRAINT fk_playlist_songs_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE
);

CREATE TABLE liked_songs (
    user_id BIGINT NOT NULL,
    song_id BIGINT NOT NULL,
    liked_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_liked_songs PRIMARY KEY (user_id, song_id),
    CONSTRAINT fk_liked_songs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_liked_songs_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE
);

CREATE TABLE followed_artists (
    user_id BIGINT NOT NULL,
    artist_id BIGINT NOT NULL,
    followed_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_followed_artists PRIMARY KEY (user_id, artist_id),
    CONSTRAINT fk_followed_artists_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_followed_artists_artist FOREIGN KEY (artist_id) REFERENCES artists (id) ON DELETE CASCADE
);

CREATE TABLE listening_history (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    song_id BIGINT NOT NULL,
    playback_session_id VARCHAR(100) NOT NULL,
    played_at TIMESTAMP(6) NOT NULL,
    duration_listened_seconds INT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_listening_history PRIMARY KEY (id),
    CONSTRAINT uq_listening_history_session UNIQUE (playback_session_id),
    CONSTRAINT fk_listening_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_listening_history_song FOREIGN KEY (song_id) REFERENCES songs (id) ON DELETE CASCADE
);

CREATE INDEX idx_playlists_owner ON playlists (owner_id, updated_at);
CREATE INDEX idx_playlists_public ON playlists (is_public, updated_at);
CREATE INDEX idx_playlist_songs_order ON playlist_songs (playlist_id, position);
CREATE INDEX idx_liked_songs_user_time ON liked_songs (user_id, liked_at);
CREATE INDEX idx_followed_artists_user_time ON followed_artists (user_id, followed_at);
CREATE INDEX idx_listening_history_user_time ON listening_history (user_id, played_at);
CREATE INDEX idx_listening_history_song ON listening_history (song_id);
