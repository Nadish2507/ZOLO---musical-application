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
 * Represents an artist followed by a user.
 */
@Entity
@Table(name = "followed_artists")
public class FollowedArtist {

    @EmbeddedId
    private FollowedArtistId id;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @MapsId("artistId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "artist_id", nullable = false)
    private Artist artist;

    @Column(name = "followed_at", nullable = false, updatable = false)
    private Instant followedAt;

    protected FollowedArtist() {
    }

    public FollowedArtist(User user, Artist artist) {
        this.id = new FollowedArtistId(user.getId(), artist.getId());
        this.user = user;
        this.artist = artist;
    }

    @PrePersist
    void onCreate() {
        if (this.followedAt == null) {
            this.followedAt = Instant.now();
        }
    }

    public FollowedArtistId getId() { return id; }
    public User getUser() { return user; }
    public Artist getArtist() { return artist; }
    public Instant getFollowedAt() { return followedAt; }
}
