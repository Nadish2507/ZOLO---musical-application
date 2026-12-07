package com.zolo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

/**
 * Composite primary key for user followed-artist entries.
 */
@Embeddable
public class FollowedArtistId implements Serializable {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "artist_id", nullable = false)
    private Long artistId;

    protected FollowedArtistId() {
    }

    public FollowedArtistId(Long userId, Long artistId) {
        this.userId = userId;
        this.artistId = artistId;
    }

    public Long getUserId() { return userId; }
    public Long getArtistId() { return artistId; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof FollowedArtistId that)) return false;
        return Objects.equals(userId, that.userId) && Objects.equals(artistId, that.artistId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, artistId);
    }
}
