package com.zolo.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zolo.entity.Role;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import com.zolo.storage.AudioObjectDescriptor;
import com.zolo.storage.AudioObjectNotFoundException;
import com.zolo.storage.AudioStorageException;
import com.zolo.storage.AudioStorageProvider;
import com.zolo.storage.AudioStreamPayload;
import com.zolo.storage.AudioUploadCommand;
import com.zolo.storage.ByteRange;
import com.zolo.storage.ByteRange.ResolvedByteRange;
import com.zolo.storage.StoredAudioObject;
import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.util.Arrays;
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
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.core.task.support.TaskExecutorAdapter;
import org.springframework.web.servlet.config.annotation.AsyncSupportConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "zolo.storage.provider=mock-storage",
        "zolo.storage.max-file-size-bytes=4096"
})
@Transactional
class SongAudioStreamingIntegrationTest {

    @TestConfiguration
    static class SyncStreamingConfig implements WebMvcConfigurer {
        @Override
        public void configureAsyncSupport(AsyncSupportConfigurer configurer) {
            configurer.setTaskExecutor(new TaskExecutorAdapter(Runnable::run));
        }
    }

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
    private SongRepository songRepository;

    @MockitoBean
    private AudioStorageProvider audioStorageProvider;

    private String adminToken;
    private String userToken;
    private Song songWithAudio;
    private Song songWithoutAudio;
    private Song draftSongWithAudio;
    private byte[] sampleAudioBytes;
    private String uploadedKey;

    @BeforeEach
    void setUp() throws Exception {
        given(audioStorageProvider.providerName()).willReturn("mock-storage");

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Role adminRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_ADMIN")));
        Role userRole = roleRepository.findByName("ROLE_USER")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_USER")));

        User adminUser = createUser("stream-admin-" + suffix, adminRole);
        User listenerUser = createUser("stream-user-" + suffix, userRole);
        adminToken = "Bearer " + jwtService.generateAccessToken(adminUser);
        userToken = "Bearer " + jwtService.generateAccessToken(listenerUser);

        songWithAudio = new Song("strm-ready-" + suffix, "Streamable Song", null, 200);
        songWithAudio.setReleaseStatus(ReleaseStatus.PUBLISHED);
        songWithAudio.setPublishedAt(Instant.now());
        songWithAudio = songRepository.saveAndFlush(songWithAudio);

        songWithoutAudio = new Song("strm-demo-" + suffix, "Demo Fallback Song", null, 180);
        songWithoutAudio.setReleaseStatus(ReleaseStatus.PUBLISHED);
        songWithoutAudio.setPublishedAt(Instant.now());
        songWithoutAudio = songRepository.saveAndFlush(songWithoutAudio);

        draftSongWithAudio = new Song("strm-draft-" + suffix, "Draft Song", null, 140);
        draftSongWithAudio.setReleaseStatus(ReleaseStatus.DRAFT);
        draftSongWithAudio = songRepository.saveAndFlush(draftSongWithAudio);

        sampleAudioBytes = validWavBytes(128);
        given(audioStorageProvider.store(any())).willAnswer(invocation -> {
            AudioUploadCommand cmd = invocation.getArgument(0);
            return new StoredAudioObject("mock-storage", cmd.objectKey(), "prov-stream-1", cmd.contentLength(), "etag-s1");
        });

        MockMultipartFile wavFile = new MockMultipartFile("file", "stream.wav", "audio/wav", sampleAudioBytes);
        MvcResult uploadResult = mockMvc.perform(multipart("/api/admin/songs/{id}/audio", songWithAudio.getPublicId())
                        .file(wavFile)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated())
                .andReturn();
        uploadedKey = objectMapper.readTree(uploadResult.getResponse().getContentAsString())
                .path("storageObjectKey").asText();

        mockMvc.perform(multipart("/api/admin/songs/{id}/audio", draftSongWithAudio.getPublicId())
                        .file(wavFile)
                        .header(HttpHeaders.AUTHORIZATION, adminToken))
                .andExpect(status().isCreated());
    }

    @Test
    void exposesHasAudioOnCatalogueWithoutLeakingSecrets() throws Exception {
        MvcResult withAudioResp = mockMvc.perform(get("/api/songs/{id}", songWithAudio.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasAudio").value(true))
                .andReturn();
        String withAudioBody = withAudioResp.getResponse().getContentAsString();
        assertTrue(!withAudioBody.contains("res.cloudinary"));
        assertTrue(!withAudioBody.contains("audioStorageKey"));
        assertTrue(!withAudioBody.contains(uploadedKey));

        mockMvc.perform(get("/api/songs/{id}", songWithoutAudio.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasAudio").value(false));
    }

    @Test
    void rejectsUnauthenticatedWrongSongAndDraftStreamRequests() throws Exception {
        mockMvc.perform(post("/api/songs/{id}/stream-session", songWithAudio.getPublicId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(head("/api/songs/{id}/stream", songWithAudio.getPublicId()))
                .andExpect(status().isUnauthorized());

        // Missing audio asset returns 404
        mockMvc.perform(post("/api/songs/{id}/stream-session", songWithoutAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isNotFound());

        // Unpublished DRAFT song cannot be streamed by non-admin
        mockMvc.perform(get("/api/songs/{id}/stream", draftSongWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isNotFound());

        // Stream ticket scoped to songWithAudio cannot unlock another song or general API routes
        MvcResult sessionResult = mockMvc.perform(post("/api/songs/{id}/stream-session", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isOk())
                .andReturn();
        String streamUrl = objectMapper.readTree(sessionResult.getResponse().getContentAsString())
                .path("streamUrl").asText();
        String ticket = streamUrl.substring(streamUrl.indexOf("st=") + 3);

        mockMvc.perform(get("/api/songs/{id}/stream", songWithoutAudio.getPublicId())
                        .param("st", ticket))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + ticket))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void supportsFullStreamHeadRangePartialContentAndUnsatisfiableRange() throws Exception {
        given(audioStorageProvider.headObject(uploadedKey))
                .willReturn(new AudioObjectDescriptor(uploadedKey, sampleAudioBytes.length, "audio/wav", "etag-s1", true));
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), isNull()))
                .willAnswer(inv -> new AudioStreamPayload(
                        new ByteArrayInputStream(sampleAudioBytes),
                        new ResolvedByteRange(0L, sampleAudioBytes.length - 1L, sampleAudioBytes.length),
                        "audio/wav",
                        false
                ));
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), eq(new ByteRange(0L, 15L, null))))
                .willAnswer(inv -> new AudioStreamPayload(
                        new ByteArrayInputStream(Arrays.copyOfRange(sampleAudioBytes, 0, 16)),
                        new ResolvedByteRange(0L, 15L, sampleAudioBytes.length),
                        "audio/wav",
                        true
                ));
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), eq(new ByteRange(64L, null, null))))
                .willAnswer(inv -> new AudioStreamPayload(
                        new ByteArrayInputStream(Arrays.copyOfRange(sampleAudioBytes, 64, sampleAudioBytes.length)),
                        new ResolvedByteRange(64L, sampleAudioBytes.length - 1L, sampleAudioBytes.length),
                        "audio/wav",
                        true
                ));
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), eq(new ByteRange(16L, 47L, null))))
                .willAnswer(inv -> new AudioStreamPayload(
                        new ByteArrayInputStream(Arrays.copyOfRange(sampleAudioBytes, 16, 48)),
                        new ResolvedByteRange(16L, 47L, sampleAudioBytes.length),
                        "audio/wav",
                        true
                ));
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), eq(new ByteRange(500L, 900L, null))))
                .willAnswer(inv -> {
                    ByteRange invalid = inv.getArgument(1);
                    invalid.resolve(sampleAudioBytes.length);
                    return null;
                });

        MvcResult sessionResult = mockMvc.perform(post("/api/songs/{id}/stream-session", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songId").value(songWithAudio.getPublicId()))
                .andExpect(jsonPath("$.streamUrl", containsString("/songs/" + songWithAudio.getPublicId() + "/stream?st=")))
                .andExpect(jsonPath("$.streamUrl", not(containsString("res.cloudinary"))))
                .andReturn();
        JsonNode sessionJson = objectMapper.readTree(sessionResult.getResponse().getContentAsString());
        String ticket = sessionJson.path("streamUrl").asText().split("st=")[1];

        // HEAD check with scoped stream ticket
        mockMvc.perform(head("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .param("st", ticket))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "audio/wav"))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, sampleAudioBytes.length));

        // Full GET stream with scoped stream ticket
        MvcResult fullResult = mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .param("st", ticket))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, sampleAudioBytes.length))
                .andReturn();
        byte[] streamedFull = readStreamedBytes(fullResult);
        assertArrayEquals(sampleAudioBytes, streamedFull);

        // Partial Range GET stream (seeking)
        MvcResult rangeResult = mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .param("st", ticket)
                        .header(HttpHeaders.RANGE, "bytes=0-15"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 0-15/" + sampleAudioBytes.length))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 16L))
                .andReturn();
        assertArrayEquals(Arrays.copyOfRange(sampleAudioBytes, 0, 16), readStreamedBytes(rangeResult));

        // Forward seek open-ended range (bytes=64-)
        MvcResult seekForwardResult = mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .param("st", ticket)
                        .header(HttpHeaders.RANGE, "bytes=64-"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 64-127/" + sampleAudioBytes.length))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 64L))
                .andReturn();
        assertArrayEquals(Arrays.copyOfRange(sampleAudioBytes, 64, 128), readStreamedBytes(seekForwardResult));

        // Backward seek range (bytes=16-47)
        MvcResult seekBackResult = mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .param("st", ticket)
                        .header(HttpHeaders.RANGE, "bytes=16-47"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 16-47/" + sampleAudioBytes.length))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 32L))
                .andReturn();
        assertArrayEquals(Arrays.copyOfRange(sampleAudioBytes, 16, 48), readStreamedBytes(seekBackResult));

        // Malformed Range returns 416
        mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken)
                        .header(HttpHeaders.RANGE, "items=0-5"))
                .andExpect(status().isRequestedRangeNotSatisfiable());

        // Out-of-bounds Range returns 416
        mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken)
                        .header(HttpHeaders.RANGE, "bytes=500-900"))
                .andExpect(status().isRequestedRangeNotSatisfiable());
    }

    @Test
    void handlesMissingRemoteObjectAndStorageFailuresSafelyDuringStreaming() throws Exception {
        given(audioStorageProvider.openRangeStream(eq(uploadedKey), any()))
                .willThrow(new AudioObjectNotFoundException("Audio object not found in storage."));
        mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isNotFound());

        given(audioStorageProvider.openRangeStream(eq(uploadedKey), any()))
                .willThrow(new AudioStorageException(HttpStatus.BAD_GATEWAY, "Upstream provider unavailable."));
        MvcResult errorResult = mockMvc.perform(get("/api/songs/{id}/stream", songWithAudio.getPublicId())
                        .header(HttpHeaders.AUTHORIZATION, userToken))
                .andExpect(status().isBadGateway())
                .andReturn();
        String body = errorResult.getResponse().getContentAsString();
        assertTrue(body.contains("Upstream provider unavailable."));
    }

    private byte[] readStreamedBytes(MvcResult result) {
        if (result.getRequest().isAsyncStarted()) {
            result.getAsyncResult(5000L);
        }
        return result.getResponse().getContentAsByteArray();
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
        for (int i = 12; i < totalLength; i++) {
            wav[i] = (byte) (i & 0x7f);
        }
        return wav;
    }
}
