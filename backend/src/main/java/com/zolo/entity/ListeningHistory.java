package com.zolo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Auditable playback history record scoped to a unique playback session ID.
 */
@Entity
@Table(name = "listening_history")
public class ListeningHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "song_id", nullable = false)
    private Song song;

    @Column(name = "playback_session_id", nullable = false, unique = true, length = 100)
    private String playbackSessionId;

    @Column(name = "played_at", nullable = false, updatable = false)
    private Instant playedAt;

    @Column(name = "duration_listened_seconds")
    private Integer durationListenedSeconds;

    @Column(nullable = false)
    private boolean completed = false;

    @PrePersist
    void onCreate() {
        if (this.playedAt == null) {
            this.playedAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Song getSong() { return song; }
    public void setSong(Song song) { this.song = song; }
    public String getPlaybackSessionId() { return playbackSessionId; }
    public void setPlaybackSessionId(String playbackSessionId) { this.playbackSessionId = playbackSessionId; }
    public Instant getPlayedAt() { return playedAt; }
    public void setPlayedAt(Instant playedAt) { this.playedAt = playedAt; }
    public Integer getDurationListenedSeconds() { return durationListenedSeconds; }
    public void setDurationListenedSeconds(Integer durationListenedSeconds) { this.durationListenedSeconds = durationListenedSeconds; }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
}
