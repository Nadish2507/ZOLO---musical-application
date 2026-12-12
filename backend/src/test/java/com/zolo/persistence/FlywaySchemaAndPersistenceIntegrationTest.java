package com.zolo.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.CatalogImportJob;
import com.zolo.entity.ExternalRelease;
import com.zolo.entity.FollowedArtist;
import com.zolo.entity.Genre;
import com.zolo.entity.LikedSong;
import com.zolo.entity.ListeningHistory;
import com.zolo.entity.MusicSource;
import com.zolo.entity.Playlist;
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.RefreshToken;
import com.zolo.entity.ReleaseSubmission;
import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.AlbumType;
import com.zolo.entity.enums.CreditRole;
import com.zolo.entity.enums.DiscoveryStatus;
import com.zolo.entity.enums.ImportJobStatus;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.entity.enums.SubmissionTargetType;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.CatalogImportJobRepository;
import com.zolo.repository.ExternalReleaseRepository;
import com.zolo.repository.FollowedArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.LikedSongRepository;
import com.zolo.repository.ListeningHistoryRepository;
import com.zolo.repository.MusicSourceRepository;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.PlaylistSongRepository;
import com.zolo.repository.RefreshTokenRepository;
import com.zolo.repository.ReleaseSubmissionRepository;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
class FlywaySchemaAndPersistenceIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private ArtistRepository artistRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private AlbumRepository albumRepository;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private PlaylistRepository playlistRepository;

    @Autowired
    private PlaylistSongRepository playlistSongRepository;

    @Autowired
    private LikedSongRepository likedSongRepository;

    @Autowired
    private FollowedArtistRepository followedArtistRepository;

    @Autowired
    private ListeningHistoryRepository listeningHistoryRepository;

    @Autowired
    private MusicSourceRepository musicSourceRepository;

    @Autowired
    private CatalogImportJobRepository catalogImportJobRepository;

    @Autowired
    private ExternalReleaseRepository externalReleaseRepository;

    @Autowired
    private ReleaseSubmissionRepository releaseSubmissionRepository;

    @Test
    void flywayMigrationsAppliedInOrderAndSeedRolesPresent() {
        List<String> versions = jdbcTemplate.queryForList(
                "SELECT version FROM flyway_schema_history WHERE version IS NOT NULL AND success = TRUE ORDER BY installed_rank ASC",
                String.class
        );

        assertThat(versions).containsExactly("1", "2", "3", "4", "5");
        assertThat(roleRepository.findByName(Role.ROLE_USER)).isPresent();
        assertThat(roleRepository.findByName(Role.ROLE_ADMIN)).isPresent();
    }

    @Test
    @Transactional
    void persistsUserCatalogueMultiArtistCreditsGenresAndSingleWithoutAlbum() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role userRole = roleRepository.findByName(Role.ROLE_USER).orElseThrow();

        User user = new User("cat-" + suffix + "@zolo.app", "catuser_" + suffix, "hash", "Catalog User");
        user.getRoles().add(userRole);
        user = userRepository.saveAndFlush(user);

        RefreshToken refreshToken = new RefreshToken(
                ("a".repeat(56) + suffix).substring(0, 64),
                ("b".repeat(56) + suffix).substring(0, 64),
                user,
                Instant.now().plusSeconds(3600)
        );
        refreshTokenRepository.saveAndFlush(refreshToken);
        assertThat(refreshTokenRepository.findByTokenHashWithUser(refreshToken.getTokenHash())).isPresent();

        Artist primaryArtist = artistRepository.saveAndFlush(
                new Artist("artist-pri-" + suffix, "Nadia Sol", "Electronic producer", true)
        );
        Artist featuredArtist = artistRepository.saveAndFlush(
                new Artist("artist-feat-" + suffix, "Kiran Vale", "Vocalist", false)
        );
        Genre synthwave = genreRepository.saveAndFlush(
                new Genre("genre-" + suffix, "Synthwave-" + suffix, "Retro electronic")
        );

        Album album = new Album("album-" + suffix, "Midnight Horizon", primaryArtist, AlbumType.ALBUM);
        album.setReleaseDate(LocalDate.of(2025, 3, 15));
        album.setReleaseYear(2025);
        album.setReleaseStatus(ReleaseStatus.PUBLISHED);
        album.setPublishedAt(Instant.now());
        album = albumRepository.saveAndFlush(album);

        Song albumTrack = new Song("song-alb-" + suffix, "Neon Skyline", album, 214);
        albumTrack.setTrackNumber(1);
        albumTrack.setAudioStorageKey("audio/tracks/neon-skyline-" + suffix + ".mp3");
        albumTrack.setReleaseDate(LocalDate.of(2025, 3, 15));
        albumTrack.setReleaseStatus(ReleaseStatus.PUBLISHED);
        albumTrack.setPublishedAt(Instant.now());
        albumTrack.getGenres().add(synthwave);
        albumTrack = songRepository.saveAndFlush(albumTrack);
        albumTrack.addArtistCredit(primaryArtist, CreditRole.PRIMARY, 1);
        albumTrack.addArtistCredit(featuredArtist, CreditRole.FEATURED, 2);
        songRepository.saveAndFlush(albumTrack);

        Song singleTrack = new Song("song-sgl-" + suffix, "Solo Drift", null, 185);
        singleTrack.setAudioStorageKey("audio/singles/solo-drift-" + suffix + ".mp3");
        singleTrack.setReleaseStatus(ReleaseStatus.APPROVED);
        singleTrack.setApprovedAt(Instant.now());
        singleTrack = songRepository.saveAndFlush(singleTrack);
        singleTrack.addArtistCredit(primaryArtist, CreditRole.PRIMARY, 1);
        songRepository.saveAndFlush(singleTrack);

        Song loaded = songRepository.findDetailedByPublicId(albumTrack.getPublicId()).orElseThrow();
        assertThat(loaded.getAlbum().getPublicId()).isEqualTo(album.getPublicId());
        assertThat(loaded.getAudioStorageKey()).startsWith("audio/tracks/");
        assertThat(loaded.getArtistCredits()).hasSize(2);
        assertThat(loaded.getGenres()).extracting(Genre::getName).containsExactly("Synthwave-" + suffix);

        Song loadedSingle = songRepository.findByPublicId(singleTrack.getPublicId()).orElseThrow();
        assertThat(loadedSingle.getAlbum()).isNull();
        assertThat(loadedSingle.getReleaseStatus()).isEqualTo(ReleaseStatus.APPROVED);
    }

    @Test
    void persistsPlaylistsLibraryAndEnforcesUniqueConstraints() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User user = userRepository.saveAndFlush(
                new User("lib-" + suffix + "@zolo.app", "libuser_" + suffix, "hash", "Library User")
        );
        Artist artist = artistRepository.saveAndFlush(
                new Artist("lib-art-" + suffix, "Aria Pulse", "Indie synth", true)
        );
        Song songOne = new Song("lib-s1-" + suffix, "First Wave", null, 190);
        songOne.setAudioStorageKey("audio/first-" + suffix + ".mp3");
        songOne = songRepository.saveAndFlush(songOne);

        Song songTwo = new Song("lib-s2-" + suffix, "Second Wave", null, 205);
        songTwo.setAudioStorageKey("audio/second-" + suffix + ".mp3");
        songTwo = songRepository.saveAndFlush(songTwo);

        Playlist playlist = new Playlist();
        playlist.setPublicId("pl-" + suffix);
        playlist.setOwner(user);
        playlist.setName("Late Night Drive");
        playlist.setPublic(true);
        playlist = playlistRepository.saveAndFlush(playlist);

        PlaylistSong firstEntry = playlistSongRepository.saveAndFlush(new PlaylistSong(playlist, songOne, 1));
        PlaylistSong secondEntry = playlistSongRepository.saveAndFlush(new PlaylistSong(playlist, songTwo, 2));
        assertThat(playlistSongRepository.findByPlaylistIdOrderByPositionAsc(playlist.getId()))
                .extracting(PlaylistSong::getId)
                .containsExactly(firstEntry.getId(), secondEntry.getId());

        PlaylistSong duplicatePlaylistSong = new PlaylistSong(playlist, songOne, 3);
        assertThatThrownBy(() -> playlistSongRepository.saveAndFlush(duplicatePlaylistSong))
                .isInstanceOf(DataIntegrityViolationException.class);

        likedSongRepository.saveAndFlush(new LikedSong(user, songOne));
        assertThat(likedSongRepository.existsByUserIdAndSongId(user.getId(), songOne.getId())).isTrue();
        Long likedUserId = user.getId();
        Long likedSongId = songOne.getId();
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO liked_songs (user_id, song_id, liked_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                likedUserId,
                likedSongId
        )).isInstanceOf(DataIntegrityViolationException.class);

        followedArtistRepository.saveAndFlush(new FollowedArtist(user, artist));
        assertThat(followedArtistRepository.existsByUserIdAndArtistId(user.getId(), artist.getId())).isTrue();
        Long followedArtistId = artist.getId();
        assertThatThrownBy(() -> jdbcTemplate.update(
                "INSERT INTO followed_artists (user_id, artist_id, followed_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                likedUserId,
                followedArtistId
        )).isInstanceOf(DataIntegrityViolationException.class);

        ListeningHistory history = new ListeningHistory();
        history.setUser(user);
        history.setSong(songOne);
        history.setPlaybackSessionId("sess-" + suffix);
        history.setDurationListenedSeconds(120);
        history.setCompleted(true);
        listeningHistoryRepository.saveAndFlush(history);
        assertThat(listeningHistoryRepository.findByPlaybackSessionId("sess-" + suffix)).isPresent();

        ListeningHistory duplicateSession = new ListeningHistory();
        duplicateSession.setUser(user);
        duplicateSession.setSong(songTwo);
        duplicateSession.setPlaybackSessionId("sess-" + suffix);
        assertThatThrownBy(() -> listeningHistoryRepository.saveAndFlush(duplicateSession))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void persistsDiscoverySourcesJobsExternalReleasesAndModerationWorkflow() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User submitter = userRepository.saveAndFlush(
                new User("sub-" + suffix + "@zolo.app", "subuser_" + suffix, "hash", "Submitter")
        );
        User reviewer = userRepository.saveAndFlush(
                new User("rev-" + suffix + "@zolo.app", "revuser_" + suffix, "hash", "Moderator")
        );

        MusicSource source = new MusicSource();
        source.setSourceCode("musicbrainz-" + suffix);
        source.setDisplayName("MusicBrainz Feed");
        source.setBaseUrl("https://musicbrainz.org/ws/2");
        source.setEnabled(true);
        source.setPriority(10);
        source = musicSourceRepository.saveAndFlush(source);

        CatalogImportJob job = new CatalogImportJob();
        job.setSource(source);
        job.setJobType("DELTA_SYNC");
        job.setJobStatus(ImportJobStatus.COMPLETED);
        job.setItemsDiscovered(12);
        job.setItemsImported(8);
        job.setStartedAt(Instant.now().minusSeconds(15));
        job.setFinishedAt(Instant.now());
        job = catalogImportJobRepository.saveAndFlush(job);

        ExternalRelease release = new ExternalRelease();
        release.setSource(source);
        release.setImportJob(job);
        release.setExternalId("mb-rel-" + suffix);
        release.setReleaseType("SINGLE");
        release.setTitle("Echoes of Tomorrow");
        release.setArtistNames("Nadia Sol");
        release.setFingerprint("fp-" + suffix);
        release.setDiscoveryStatus(DiscoveryStatus.IMPORTED);
        release.setReleaseStatus(ReleaseStatus.SCHEDULED);
        release.setScheduledAt(Instant.now().plusSeconds(86400));
        release.setRawPayloadJson("{\"id\":\"mb-rel-" + suffix + "\"}");
        release = externalReleaseRepository.saveAndFlush(release);

        ExternalRelease duplicateExternal = new ExternalRelease();
        duplicateExternal.setSource(source);
        duplicateExternal.setExternalId("mb-rel-" + suffix);
        duplicateExternal.setReleaseType("SINGLE");
        duplicateExternal.setTitle("Duplicate Echoes");
        assertThatThrownBy(() -> externalReleaseRepository.saveAndFlush(duplicateExternal))
                .isInstanceOf(DataIntegrityViolationException.class);

        ReleaseSubmission submission = new ReleaseSubmission();
        submission.setExternalRelease(release);
        submission.setSubmittedByUser(submitter);
        submission.setReviewedByUser(reviewer);
        submission.setTargetType(SubmissionTargetType.SONG);
        submission.setTargetPublicId("song-" + suffix);
        submission.setReleaseStatus(ReleaseStatus.APPROVED);
        submission.setModerationNotes("Metadata verified and scheduled");
        submission.setApprovedAt(Instant.now());
        submission.setReviewedAt(Instant.now());
        submission = releaseSubmissionRepository.saveAndFlush(submission);

        assertThat(externalReleaseRepository.findBySourceIdAndExternalId(source.getId(), "mb-rel-" + suffix)).isPresent();
        assertThat(releaseSubmissionRepository.findByTargetPublicId("song-" + suffix))
                .extracting(ReleaseSubmission::getId)
                .containsExactly(submission.getId());
    }
}
