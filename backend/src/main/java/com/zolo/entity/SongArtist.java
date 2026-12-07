package com.zolo.entity;

import com.zolo.entity.enums.CreditRole;
import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

@Entity
@Table(name = "song_artists")
public class SongArtist {

    @EmbeddedId
    private SongArtistId id;

    @MapsId("songId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "song_id", nullable = false)
    private Song song;

    @MapsId("artistId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "artist_id", nullable = false)
    private Artist artist;

    @Column(name = "display_order", nullable = false)
    private int displayOrder = 1;

    protected SongArtist() {
    }

    public SongArtist(Song song, Artist artist, CreditRole creditRole, int displayOrder) {
        this.id = new SongArtistId(song.getId(), artist.getId(), creditRole);
        this.song = song;
        this.artist = artist;
        this.displayOrder = displayOrder;
    }

    public SongArtistId getId() { return id; }
    public Song getSong() { return song; }
    public Artist getArtist() { return artist; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
}
