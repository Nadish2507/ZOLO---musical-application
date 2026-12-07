package com.zolo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Represents a song saved/liked by a user.
 */
@Entity
@Table(name = "liked_songs")
public class LikedSong {

    @EmbeddedId
    private LikedSongId id;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @MapsId("songId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "song_id", nullable = false)
    private Song song;

    @Column(name = "liked_at", nullable = false, updatable = false)
    private Instant likedAt;

    protected LikedSong() {
    }

    public LikedSong(User user, Song song) {
        this.id = new LikedSongId(user.getId(), song.getId());
        this.user = user;
        this.song = song;
    }

    @PrePersist
    void onCreate() {
        if (this.likedAt == null) {
            this.likedAt = Instant.now();
        }
    }

    public LikedSongId getId() { return id; }
    public User getUser() { return user; }
    public Song getSong() { return song; }
    public Instant getLikedAt() { return likedAt; }
}
