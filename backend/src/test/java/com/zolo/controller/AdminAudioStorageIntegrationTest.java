package com.zolo.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.SongAudioAsset;
import com.zolo.entity.User;
import com.zolo.entity.enums.AudioUploadStatus;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.exception.UnauthorizedException;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongAudioAssetRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import com.zolo.security.UserPrincipal;
import com.zolo.service.AudioStorageAccessService;
import com.zolo.storage.AudioObjectDescriptor;
import com.zolo.storage.AudioObjectNotFoundException;
import com.zolo.storage.AudioStorageException;
import com.zolo.storage.AudioStorageProvider;
import com.zolo.storage.StoredAudioObject;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "zolo.storage.provider=mock-storage",
        "zolo.storage.max-file-size-bytes=1024"
})
@Transactional
class AdminAudioStorageIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private SongAudioAssetRepository audioAssetRepository;

    @Autowired
    private AudioStorageAccessService audioStorageAccessService;

    @MockitoBean
    private AudioStorageProvider audioStorageProvider;

    private User adminUser;
    private User regularUser;
    private String adminToken;
    private String userToken;
    private Song publishedSong;
    private Song draftSong;

    @BeforeEach
    void setUp() {
        given(audioStorageProvider.providerName()).willReturn("mock-storage");

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role adminRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_ADMIN")));
        Role userRole = roleRepository.findByName("ROLE_USER")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_USER")));

        adminUser = createUser("admin-" + suffix, adminRole);
        regularUser = createUser("listener-" + suffix, userRole);
        adminToken = "Bearer " + jwtService.generateAccessToken(adminUser);
        userToken = "Bearer " + jwtService.generateAccessToken(regularUser);

        publishedSong = new Song("aud-song-" + suffix, "Storage Published Song", null, 180);
        publishedSong.setReleaseStatus(ReleaseStatus.PUBLISHED);
        publishedSong.setPublishedAt(Instant.now());
        publishedSong = songRepository.saveAndFlush(publishedSong);

        draftSong = new Song("aud-draft-" + suffix, "Storage Draft Song", null, 150);
        draftSong.setReleaseStatus(ReleaseStatus.DRAFT);
        draftSong = songRepository.saveAndFlush(draftSong);
    }

    @Test
    void rejectsUnauthorizedUploadAttempts() throws Exception {
        MockMultipartFile wav = new MockMultipartFile("file", "demo.wav", "audio/wav", validWavBytes(64));

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId()).file(wav))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(wav)
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isForbidden());

        verify(audioStorageProvider, never()).store(any());
    }

    @Test
    void persistsMetadataInDatabaseAndSupersedesOlderAsset() throws Exception {
        given(audioStorageProvider.store(any())).willAnswer(invocation -> {
            com.zolo.storage.AudioUploadCommand cmd = invocation.getArgument(0);
            return new StoredAudioObject("mock-storage", cmd.objectKey(), "provider-1", cmd.contentLength(), "etag-1");
        });

        MockMultipartFile firstFile = new MockMultipartFile(
                "file",
                "first master.wav",
                "audio/wav",
                validWavBytes(128)
        );

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(firstFile)
                        .param("durationSeconds", "215")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.songId").value(publishedSong.getPublicId()))
                .andExpect(jsonPath("$.storageProvider").value("mock-storage"))
                .andExpect(jsonPath("$.mimeType").value("audio/wav"))
                .andExpect(jsonPath("$.audioFormat").value("WAV"))
                .andExpect(jsonPath("$.fileSizeBytes").value(128))
                .andExpect(jsonPath("$.durationSeconds").value(215))
                .andExpect(jsonPath("$.uploadStatus").value("READY"));

        Song updatedSong = songRepository.findByPublicId(publishedSong.getPublicId()).orElseThrow();
        assertTrue(updatedSong.getAudioStorageKey() != null && updatedSong.getAudioStorageKey().contains(publishedSong.getPublicId()));
        assertEquals(215, updatedSong.getDurationSeconds());

        MockMultipartFile replacement = new MockMultipartFile(
                "file",
                "second master.wav",
                "audio/wav",
                validWavBytes(160)
        );
        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(replacement)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.uploadStatus").value("READY"));

        List<SongAudioAsset> assets = audioAssetRepository.findBySongIdOrderByCreatedAtDesc(publishedSong.getId());
        assertEquals(2, assets.size());
        assertEquals(1, assets.stream().filter(a -> a.getUploadStatus() == AudioUploadStatus.READY).count());
        assertEquals(1, assets.stream().filter(a -> a.getUploadStatus() == AudioUploadStatus.DELETED).count());

        mockMvc.perform(get("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileSizeBytes").value(160))
                .andExpect(jsonPath("$.uploadStatus").value("READY"));

        mockMvc.perform(get("/api/admin/songs")
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.song.id == '" + publishedSong.getPublicId() + "')].audio.uploadStatus")
                        .value(org.hamcrest.Matchers.contains("READY")));

        // Non-admin cannot delete audio
        mockMvc.perform(delete("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isForbidden());

        // Admin deletes active audio cleanly
        mockMvc.perform(delete("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isNoContent());

        assertNull(songRepository.findByPublicId(publishedSong.getPublicId()).orElseThrow().getAudioStorageKey());
        assertEquals(0, audioAssetRepository.findBySongIdOrderByCreatedAtDesc(publishedSong.getId()).stream()
                .filter(a -> a.getUploadStatus() == AudioUploadStatus.READY)
                .count());
    }

    @Test
    void marksMetadataFailedWhenStorageProviderFails() throws Exception {
        given(audioStorageProvider.store(any())).willThrow(
                new AudioStorageException(HttpStatus.BAD_GATEWAY, "Cloudinary timeout")
        );

        MockMultipartFile wav = new MockMultipartFile("file", "demo.wav", "audio/wav", validWavBytes(64));

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(wav)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isBadGateway());

        List<SongAudioAsset> assets = audioAssetRepository.findBySongIdOrderByCreatedAtDesc(publishedSong.getId());
        assertEquals(1, assets.size());
        assertEquals(AudioUploadStatus.FAILED, assets.get(0).getUploadStatus());
        assertTrue(assets.get(0).getFailureReason().contains("Cloudinary timeout"));
        assertNull(songRepository.findByPublicId(publishedSong.getPublicId()).orElseThrow().getAudioStorageKey());
    }

    @Test
    void rejectsUnsupportedMimeAndOversizedUploadBeforeStorage() throws Exception {
        MockMultipartFile badMime = new MockMultipartFile(
                "file",
                "note.txt",
                "text/plain",
                "plain text".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(badMime)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isUnsupportedMediaType());

        MockMultipartFile oversized = new MockMultipartFile(
                "file",
                "oversized.wav",
                "audio/wav",
                validWavBytes(1500)
        );
        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(oversized)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isPayloadTooLarge());

        verify(audioStorageProvider, never()).store(any());
    }

    @Test
    void enforcesAudioAccessAuthorizationAndHandlesMissingObjects() throws Exception {
        UserPrincipal listenerPrincipal = new UserPrincipal(regularUser);
        UserPrincipal adminPrincipal = new UserPrincipal(adminUser);

        assertThrows(
                UnauthorizedException.class,
                () -> audioStorageAccessService.authorizeAndInspectAudio(publishedSong.getPublicId(), null)
        );
        assertThrows(
                AudioObjectNotFoundException.class,
                () -> audioStorageAccessService.authorizeAndInspectAudio(publishedSong.getPublicId(), listenerPrincipal)
        );

        given(audioStorageProvider.store(any())).willAnswer(invocation -> {
            com.zolo.storage.AudioUploadCommand cmd = invocation.getArgument(0);
            return new StoredAudioObject("mock-storage", cmd.objectKey(), "provider-2", cmd.contentLength(), "etag-2");
        });

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", publishedSong.getPublicId())
                        .file(new MockMultipartFile("file", "pub.wav", "audio/wav", validWavBytes(64)))
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated());

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", draftSong.getPublicId())
                        .file(new MockMultipartFile("file", "draft.wav", "audio/wav", validWavBytes(64)))
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated());

        assertThrows(
                ResourceNotFoundException.class,
                () -> audioStorageAccessService.authorizeAndInspectAudio(draftSong.getPublicId(), listenerPrincipal)
        );

        String readyKey = songRepository.findByPublicId(publishedSong.getPublicId()).orElseThrow().getAudioStorageKey();
        given(audioStorageProvider.headObject(readyKey))
                .willReturn(new AudioObjectDescriptor(readyKey, 64L, "audio/wav", "etag-2", true));
        given(audioStorageProvider.createSignedPlaybackUrl(eq(readyKey), any(Duration.class)))
                .willReturn("https://signed.example.test/audio/token");

        AudioObjectDescriptor inspected = audioStorageAccessService.authorizeAndInspectAudio(
                publishedSong.getPublicId(),
                listenerPrincipal
        );
        assertEquals(64L, inspected.contentLength());
        assertEquals(
                "https://signed.example.test/audio/token",
                audioStorageAccessService.authorizeAndCreateSignedUrl(publishedSong.getPublicId(), adminPrincipal)
        );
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
