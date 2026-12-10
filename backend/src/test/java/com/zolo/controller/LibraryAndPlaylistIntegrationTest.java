package com.zolo.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.CreditRole;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.LikedSongRepository;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class LibraryAndPlaylistIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
    private GenreRepository genreRepository;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private LikedSongRepository likedSongRepository;

    private User ownerUser;
    private User otherUser;
    private String ownerToken;
    private String otherToken;
    private Song songOne;
    private Song songTwo;
    private Song songThree;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role listenerRole = roleRepository.findByName("ROLE_USER")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_USER")));

        ownerUser = createUser("owner-" + suffix, listenerRole);
        otherUser = createUser("other-" + suffix, listenerRole);
        ownerToken = "Bearer " + jwtService.generateAccessToken(ownerUser);
        otherToken = "Bearer " + jwtService.generateAccessToken(otherUser);

        Artist artist = new Artist("lib-artist-" + suffix, "Library Test Artist", "Bio", true);
        artist.setReleaseStatus(ReleaseStatus.PUBLISHED);
        artist.setPublishedAt(Instant.now());
        artist = artistRepository.saveAndFlush(artist);

        Genre genre = genreRepository.saveAndFlush(
                new Genre("lib-genre-" + suffix, "Electronic-" + suffix, "Synth genre")
        );

        songOne = createPublishedSong("lib-song-1-" + suffix, "Track One", artist, genre);
        songTwo = createPublishedSong("lib-song-2-" + suffix, "Track Two", artist, genre);
        songThree = createPublishedSong("lib-song-3-" + suffix, "Track Three", artist, genre);
    }

    @Test
    void rejectsUnauthenticatedLikesAndPlaylistRequests() throws Exception {
        mockMvc.perform(get("/api/library/likes"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/library/likes/" + songOne.getPublicId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/playlists"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/playlists")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Unauthorized Mix\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void likesPreventsDuplicatesRetrievesAndUnlikesSongs() throws Exception {
        // Favorite first song
        mockMvc.perform(post("/api/library/likes/" + songOne.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songId").value(songOne.getPublicId()))
                .andExpect(jsonPath("$.liked").value(true));

        // Duplicate like is prevented cleanly
        mockMvc.perform(post("/api/library/likes/" + songOne.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.liked").value(true));

        Assertions.assertEquals(1, likedSongRepository.findSongIdsByUserIdOrderByLikedAtDesc(ownerUser.getId()).size());

        // Favorite second song
        mockMvc.perform(post("/api/library/likes/" + songTwo.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk());

        // Retrieve liked songs (isolated per user)
        mockMvc.perform(get("/api/library/likes")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value(songTwo.getPublicId()))
                .andExpect(jsonPath("$[1].id").value(songOne.getPublicId()));

        mockMvc.perform(get("/api/library/likes")
                        .header(HttpHeaders.AUTHORIZATION, otherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Unlike song one
        mockMvc.perform(delete("/api/library/likes/" + songOne.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/library/likes")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(songTwo.getPublicId()));
    }

    @Test
    void performsPlaylistCrudSongOrderingDuplicatePreventionAndOwnershipChecks() throws Exception {
        // Create private playlist
        MvcResult createResult = mockMvc.perform(post("/api/playlists")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Late Drive\",\"description\":\"Nocturnal cuts\",\"isPublic\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Late Drive"))
                .andExpect(jsonPath("$.isPublic").value(false))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        String playlistId = createdJson.get("id").asText();

        // Owner sees playlist in list
        mockMvc.perform(get("/api/playlists")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(playlistId));

        // Other user cannot view or modify owner's private playlist
        mockMvc.perform(get("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, otherToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hijacked\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/playlists/" + playlistId + "/songs")
                        .header(HttpHeaders.AUTHORIZATION, otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"songId\":\"" + songOne.getPublicId() + "\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, otherToken))
                .andExpect(status().isForbidden());

        // Owner adds 3 songs in order
        for (Song song : List.of(songOne, songTwo, songThree)) {
            mockMvc.perform(post("/api/playlists/" + playlistId + "/songs")
                            .header(HttpHeaders.AUTHORIZATION, ownerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"songId\":\"" + song.getPublicId() + "\"}"))
                    .andExpect(status().isOk());
        }

        // Duplicate song addition is rejected with 409 Conflict
        mockMvc.perform(post("/api/playlists/" + playlistId + "/songs")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"songId\":\"" + songTwo.getPublicId() + "\"}"))
                .andExpect(status().isConflict());

        // Verify initial order [1, 2, 3]
        mockMvc.perform(get("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songIds", contains(
                        songOne.getPublicId(),
                        songTwo.getPublicId(),
                        songThree.getPublicId()
                )));

        // Reorder index 2 -> 0 => [3, 1, 2]
        mockMvc.perform(put("/api/playlists/" + playlistId + "/songs/reorder")
                        .header(HttpHeaders.AUTHORIZATION, ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fromIndex\":2,\"toIndex\":0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songIds", contains(
                        songThree.getPublicId(),
                        songOne.getPublicId(),
                        songTwo.getPublicId()
                )));

        // Remove middle song (songOne) => [3, 2]
        mockMvc.perform(delete("/api/playlists/" + playlistId + "/songs/" + songOne.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songIds", contains(
                        songThree.getPublicId(),
                        songTwo.getPublicId()
                )));

        // Rename & toggle public visibility
        mockMvc.perform(put("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Dawn Echoes\",\"description\":\"Updated vibe\",\"isPublic\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Dawn Echoes"))
                .andExpect(jsonPath("$.isPublic").value(true));

        // Public playlist becomes readable by guest / public route, but other user still cannot mutate
        mockMvc.perform(get("/api/playlists/public/" + playlistId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Dawn Echoes"))
                .andExpect(jsonPath("$.tracks", hasSize(2)));

        mockMvc.perform(put("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Still Forbidden\"}"))
                .andExpect(status().isForbidden());

        // Delete playlist
        mockMvc.perform(delete("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/playlists/" + playlistId)
                        .header(HttpHeaders.AUTHORIZATION, ownerToken))
                .andExpect(status().isNotFound());
    }

    private User createUser(String prefix, Role role) {
        User user = new User(
                prefix + "@zolo.test",
                prefix.replace("-", ""),
                passwordEncoder.encode("TestPassword123!"),
                prefix
        );
        user.getRoles().add(role);
        return userRepository.saveAndFlush(user);
    }

    private Song createPublishedSong(String publicId, String title, Artist artist, Genre genre) {
        Song song = new Song(publicId, title, null, 195);
        song.setReleaseStatus(ReleaseStatus.PUBLISHED);
        song.setPublishedAt(Instant.now());
        song.setReleaseDate(LocalDate.of(2025, 1, 15));
        song.getGenres().add(genre);
        song = songRepository.saveAndFlush(song);
        song.addArtistCredit(artist, CreditRole.PRIMARY, 1);
        return songRepository.saveAndFlush(song);
    }
}
