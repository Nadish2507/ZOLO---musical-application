package com.zolo.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.SongAudioAsset;
import com.zolo.entity.User;
import com.zolo.entity.enums.AlbumType;
import com.zolo.entity.enums.AudioUploadStatus;
import com.zolo.entity.enums.CreditRole;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongAudioAssetRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import com.zolo.storage.AudioStorageProvider;
import com.zolo.storage.AudioUploadCommand;
import com.zolo.storage.StoredAudioObject;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "zolo.storage.provider=mock-storage"
})
@Transactional
class AdminCatalogIntegrationTest {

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
    private AlbumRepository albumRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private SongAudioAssetRepository audioAssetRepository;

    @MockitoBean
    private AudioStorageProvider audioStorageProvider;

    private String adminToken;
    private String userToken;
    private Artist artistOne;
    private Artist artistTwo;
    private Album albumOne;
    private Album albumTwo;
    private Genre genreOne;
    private Genre genreTwo;
    private Song song;

    @BeforeEach
    void setUp() throws Exception {
        given(audioStorageProvider.providerName()).willReturn("mock-storage");
        given(audioStorageProvider.store(any())).willAnswer(invocation -> {
            AudioUploadCommand cmd = invocation.getArgument(0);
            return new StoredAudioObject("mock-storage", cmd.objectKey(), "prov-cat-1", cmd.contentLength(), "etag-cat");
        });

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role adminRole = roleRepository.findByName(Role.ROLE_ADMIN).orElseThrow();
        Role userRole = roleRepository.findByName(Role.ROLE_USER).orElseThrow();

        User adminUser = createUser("cat-admin-" + suffix, adminRole);
        User regularUser = createUser("cat-user-" + suffix, userRole);
        adminToken = "Bearer " + jwtService.generateAccessToken(adminUser);
        userToken = "Bearer " + jwtService.generateAccessToken(regularUser);

        artistOne = saveArtist("art-1-" + suffix, "Nova Ell");
        artistTwo = saveArtist("art-2-" + suffix, "Kite District");

        albumOne = saveAlbum("alb-1-" + suffix, "First Album", artistOne);
        albumTwo = saveAlbum("alb-2-" + suffix, "Second Album", artistTwo);

        genreOne = genreRepository.saveAndFlush(new Genre("gen-1-" + suffix, "Synth-" + suffix, "Synth"));
        genreTwo = genreRepository.saveAndFlush(new Genre("gen-2-" + suffix, "Chill-" + suffix, "Chill"));

        song = new Song("edit-song-" + suffix, "Original Title", albumOne, 180);
        song.setReleaseStatus(ReleaseStatus.PUBLISHED);
        song.setPublishedAt(Instant.now());
        song = songRepository.saveAndFlush(song);
        song.addArtistCredit(artistOne, CreditRole.PRIMARY, 1);
        song.getGenres().add(genreOne);
        song = songRepository.saveAndFlush(song);

        MockMultipartFile wav = new MockMultipartFile("file", "original.wav", "audio/wav", validWavBytes(64));
        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", song.getPublicId())
                        .file(wav)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated());
    }

    @Test
    void updatesSongMetadataAlbumGenreCreditsAndPreservesPublicIdAndReadyAudio() throws Exception {
        String originalStorageKey = songRepository.findByPublicId(song.getPublicId())
                .orElseThrow()
                .getAudioStorageKey();

        String updatePayload = objectMapper.writeValueAsString(Map.of(
                "title", "Updated Midnight Title",
                "albumId", albumTwo.getPublicId(),
                "genreId", genreTwo.getPublicId(),
                "durationSeconds", 245,
                "explicitContent", true,
                "published", true,
                "credits", List.of(
                        Map.of("artistId", artistTwo.getPublicId(), "role", "PRIMARY", "displayOrder", 1),
                        Map.of("artistId", artistOne.getPublicId(), "role", "FEATURED", "displayOrder", 2)
                )
        ));

        mockMvc.perform(put("/api/admin/songs/{id}", song.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.song.id").value(song.getPublicId()))
                .andExpect(jsonPath("$.song.title").value("Updated Midnight Title"))
                .andExpect(jsonPath("$.song.albumId").value(albumTwo.getPublicId()))
                .andExpect(jsonPath("$.song.albumTitle").value("Second Album"))
                .andExpect(jsonPath("$.song.genres[0].id").value(genreTwo.getPublicId()))
                .andExpect(jsonPath("$.song.genreName").value(genreTwo.getName()))
                .andExpect(jsonPath("$.song.durationSeconds").value(245))
                .andExpect(jsonPath("$.song.explicitContent").value(true))
                .andExpect(jsonPath("$.song.hasAudio").value(true))
                .andExpect(jsonPath("$.song.artists", hasSize(2)))
                .andExpect(jsonPath("$.song.artists[0].id").value(artistTwo.getPublicId()))
                .andExpect(jsonPath("$.song.artists[1].id").value(artistOne.getPublicId()))
                .andExpect(jsonPath("$.audio.uploadStatus").value("READY"));

        // Reflected in public catalogue detail endpoint and no duplicate created
        mockMvc.perform(get("/api/songs/{id}", song.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated Midnight Title"))
                .andExpect(jsonPath("$.albumTitle").value("Second Album"))
                .andExpect(jsonPath("$.hasAudio").value(true));

        Song reloaded = songRepository.findByPublicId(song.getPublicId()).orElseThrow();
        assertEquals(originalStorageKey, reloaded.getAudioStorageKey());
        List<SongAudioAsset> readyAssets = audioAssetRepository.findBySongIdOrderByCreatedAtDesc(reloaded.getId())
                .stream()
                .filter(a -> a.getUploadStatus() == AudioUploadStatus.READY)
                .toList();
        assertEquals(1, readyAssets.size());

        // Publish toggle works cleanly
        mockMvc.perform(patch("/api/admin/songs/{id}/publish", song.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.releaseStatus").value("DRAFT"));
    }

    @Test
    void rejectsInvalidMetadataAndUnauthorizedUsers() throws Exception {
        String validPayload = objectMapper.writeValueAsString(Map.of(
                "title", "Blocked Update",
                "albumId", albumOne.getPublicId(),
                "genreId", genreOne.getPublicId(),
                "durationSeconds", 190,
                "explicitContent", false,
                "published", true,
                "credits", List.of(
                        Map.of("artistId", artistOne.getPublicId(), "role", "PRIMARY", "displayOrder", 1)
                )
        ));

        // Anonymous and ROLE_USER are rejected
        mockMvc.perform(put("/api/admin/songs/{id}", song.getPublicId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validPayload))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/admin/songs/{id}", song.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validPayload))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/catalog/options")
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isForbidden());

        // Invalid title & missing PRIMARY credit rejected with 400
        String badTitle = objectMapper.writeValueAsString(Map.of(
                "title", "X",
                "durationSeconds", 0,
                "explicitContent", false,
                "published", true,
                "credits", List.of()
        ));
        mockMvc.perform(put("/api/admin/songs/{id}", song.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badTitle))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title").exists());

        String noPrimary = objectMapper.writeValueAsString(Map.of(
                "title", "Valid Title",
                "durationSeconds", 180,
                "explicitContent", false,
                "published", true,
                "credits", List.of(
                        Map.of("artistId", artistOne.getPublicId(), "role", "FEATURED", "displayOrder", 1)
                )
        ));
        mockMvc.perform(put("/api/admin/songs/{id}", song.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(noPrimary))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("At least one PRIMARY artist credit is required."));

        // Admin options endpoint succeeds for ROLE_ADMIN
        mockMvc.perform(get("/api/admin/catalog/options")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artists").isArray())
                .andExpect(jsonPath("$.albums").isArray())
                .andExpect(jsonPath("$.genres").isArray());
    }

    private User createUser(String handle, Role role) {
        User user = new User(
                handle + "@zolo.test",
                handle.replace("-", "_"),
                passwordEncoder.encode("StrongPass123!"),
                handle
        );
        user.getRoles().add(role);
        return userRepository.saveAndFlush(user);
    }

    private Artist saveArtist(String publicId, String name) {
        Artist artist = new Artist(publicId, name, "Bio", true);
        artist.setReleaseStatus(ReleaseStatus.PUBLISHED);
        return artistRepository.saveAndFlush(artist);
    }

    private Album saveAlbum(String publicId, String title, Artist primary) {
        Album album = new Album(publicId, title, primary, AlbumType.ALBUM);
        album.setReleaseStatus(ReleaseStatus.PUBLISHED);
        return albumRepository.saveAndFlush(album);
    }

    private byte[] validWavBytes(int totalLength) {
        byte[] wav = new byte[totalLength];
        wav[0] = 'R';
        wav[1] = 'I';
        wav[2] = 'F';
        wav[3] = 'F';
        wav[8] = 'W';
        wav[9] = 'A';
        wav[10] = 'V';
        wav[11] = 'E';
        return wav;
    }
}
