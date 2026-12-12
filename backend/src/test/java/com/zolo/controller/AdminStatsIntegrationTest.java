package com.zolo.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.ListeningHistory;
import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.AlbumType;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.ListeningHistoryRepository;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.RefreshTokenRepository;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongAudioAssetRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import com.zolo.service.AdminStatsService;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AdminStatsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminStatsService adminStatsService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ArtistRepository artistRepository;

    @Autowired
    private AlbumRepository albumRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private SongAudioAssetRepository songAudioAssetRepository;

    @Autowired
    private PlaylistRepository playlistRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private ListeningHistoryRepository listeningHistoryRepository;

    @BeforeEach
    void clearCatalogueAndUsers() {
        listeningHistoryRepository.deleteAll();
        songAudioAssetRepository.deleteAll();
        playlistRepository.deleteAll();
        songRepository.deleteAll();
        albumRepository.deleteAll();
        artistRepository.deleteAll();
        genreRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void returnsZeroCountsSafelyWhenAllTablesAreEmpty() {
        var stats = adminStatsService.getPlatformStats();
        Assertions.assertEquals(0L, stats.totalUsers());
        Assertions.assertEquals(0L, stats.totalSongs());
        Assertions.assertEquals(0L, stats.totalArtists());
        Assertions.assertEquals(0L, stats.totalAlbums());
        Assertions.assertEquals(0L, stats.totalGenres());
        Assertions.assertEquals(0L, stats.totalStreams());
    }

    @Test
    void enforcesAdminAuthorizationAndReturnsAccurateCountsForEmptyAndPopulatedData() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role adminRole = roleRepository.findByName(Role.ROLE_ADMIN).orElseThrow();
        Role userRole = roleRepository.findByName(Role.ROLE_USER).orElseThrow();

        User admin = new User("stats-admin-" + suffix + "@zolo.app", "stats_admin_" + suffix, passwordEncoder.encode("AdminPass123"), "Admin");
        admin.getRoles().add(adminRole);
        admin = userRepository.saveAndFlush(admin);

        User listener = new User("stats-user-" + suffix + "@zolo.app", "stats_user_" + suffix, passwordEncoder.encode("UserPass123"), "Listener");
        listener.getRoles().add(userRole);
        listener = userRepository.saveAndFlush(listener);

        String adminToken = "Bearer " + jwtService.generateAccessToken(admin);
        String userToken = "Bearer " + jwtService.generateAccessToken(listener);

        // Unauthorized / Forbidden checks
        mockMvc.perform(get("/api/admin/stats"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isForbidden());

        // Populated users, empty catalogue & streams
        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(2))
                .andExpect(jsonPath("$.totalSongs").value(0))
                .andExpect(jsonPath("$.totalArtists").value(0))
                .andExpect(jsonPath("$.totalAlbums").value(0))
                .andExpect(jsonPath("$.totalGenres").value(0))
                .andExpect(jsonPath("$.totalStreams").value(0));

        // Populate catalogue & listening history
        Artist artist = new Artist("stats-art-" + suffix, "Stats Artist", "Bio", true);
        artist.setReleaseStatus(ReleaseStatus.PUBLISHED);
        artist = artistRepository.saveAndFlush(artist);

        Genre genre = genreRepository.saveAndFlush(new Genre("stats-genre-" + suffix, "Ambient-" + suffix, "Desc"));

        Album album = new Album("stats-alb-" + suffix, "Stats Album", artist, AlbumType.ALBUM);
        album.setReleaseStatus(ReleaseStatus.PUBLISHED);
        album = albumRepository.saveAndFlush(album);

        Song song = new Song("stats-song-" + suffix, "Stats Song", album, 195);
        song.setReleaseStatus(ReleaseStatus.PUBLISHED);
        song = songRepository.saveAndFlush(song);

        ListeningHistory history = new ListeningHistory();
        history.setUser(listener);
        history.setSong(song);
        history.setPlaybackSessionId("stats-sess-" + suffix);
        history.setDurationListenedSeconds(120);
        history.setCompleted(true);
        history.setPlayedAt(Instant.now());
        listeningHistoryRepository.saveAndFlush(history);

        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(2))
                .andExpect(jsonPath("$.totalSongs").value(1))
                .andExpect(jsonPath("$.totalArtists").value(1))
                .andExpect(jsonPath("$.totalAlbums").value(1))
                .andExpect(jsonPath("$.totalGenres").value(1))
                .andExpect(jsonPath("$.totalStreams").value(1));

        // Unknown admin endpoint returns 404 instead of 500
        mockMvc.perform(get("/api/admin/non-existent-endpoint")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isNotFound());
    }
}
