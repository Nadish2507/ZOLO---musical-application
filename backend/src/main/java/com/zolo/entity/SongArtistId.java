package com.zolo.entity;

import com.zolo.entity.enums.CreditRole;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class SongArtistId implements Serializable {

    @Column(name = "song_id", nullable = false)
    private Long songId;

    @Column(name = "artist_id", nullable = false)
    private Long artistId;

    @Enumerated(EnumType.STRING)
    @Column(name = "credit_role", nullable = false, length = 20)
    private CreditRole creditRole;

    protected SongArtistId() {
    }

    public SongArtistId(Long songId, Long artistId, CreditRole creditRole) {
        this.songId = songId;
        this.artistId = artistId;
        this.creditRole = creditRole;
    }

    public Long getSongId() { return songId; }
    public Long getArtistId() { return artistId; }
    public CreditRole getCreditRole() { return creditRole; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof SongArtistId that)) return false;
        return Objects.equals(songId, that.songId)
                && Objects.equals(artistId, that.artistId)
                && creditRole == that.creditRole;
    }

    @Override
    public int hashCode() {
        return Objects.hash(songId, artistId, creditRole);
    }
}
