package com.zolo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zolo.entity.User;
import com.zolo.repository.RefreshTokenRepository;
import com.zolo.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import java.util.Map;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndUserIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private UserRepository userRepository;

    @BeforeEach
    void cleanDb() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void validatesRegistrationPayloadWithConsistentErrorResponse() throws Exception {
        String badBody = objectMapper.writeValueAsString(Map.of(
                "email", "invalid-email",
                "username", "x",
                "password", "short",
                "displayName", "A"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void fullAuthLifecycleRegisterMeProfilePasswordRefreshRotationAndLogout() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "email", "alex@zolo.app",
                "username", "alex_rivera",
                "password", "StrongPass123",
                "displayName", "Alex Rivera"
        ));

        MvcResult registerResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("alex@zolo.app"))
                .andExpect(jsonPath("$.user.roles[0]").value("ROLE_USER"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, Matchers.containsString("HttpOnly")))
                .andReturn();

        JsonNode registerJson = objectMapper.readTree(registerResult.getResponse().getContentAsString());
        String accessToken = registerJson.get("accessToken").asText();
        Cookie refreshCookie = registerResult.getResponse().getCookie("zolo_refresh_token");
        assertThat(refreshCookie).isNotNull();

        // Get current user
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("alex_rivera"));

        // Update profile
        String profileBody = objectMapper.writeValueAsString(Map.of(
                "displayName", "Alex Updated",
                "bio", "Late-night synth listener"
        ));
        mockMvc.perform(put("/api/users/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profileBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Alex Updated"))
                .andExpect(jsonPath("$.bio").value("Late-night synth listener"));

        // Change password
        String passwordBody = objectMapper.writeValueAsString(Map.of(
                "currentPassword", "StrongPass123",
                "newPassword", "NewStrongPass456"
        ));
        mockMvc.perform(put("/api/users/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(passwordBody))
                .andExpect(status().isNoContent());

        // Login with new password (email)
        String loginBody = objectMapper.writeValueAsString(Map.of(
                "identifier", "alex@zolo.app",
                "password", "NewStrongPass456"
        ));
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();
        Cookie loginCookie = loginResult.getResponse().getCookie("zolo_refresh_token");
        assertThat(loginCookie).isNotNull();

        // Refresh rotation succeeds and returns a new cookie
        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .cookie(loginCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();
        Cookie rotatedCookie = refreshResult.getResponse().getCookie("zolo_refresh_token");
        assertThat(rotatedCookie).isNotNull();
        assertThat(rotatedCookie.getValue()).isNotEqualTo(loginCookie.getValue());

        // Replaying the old rotated cookie is rejected and revokes the token family
        mockMvc.perform(post("/api/auth/refresh")
                        .cookie(loginCookie))
                .andExpect(status().isUnauthorized());

        // Even the child rotated cookie is now revoked due to reuse detection
        mockMvc.perform(post("/api/auth/refresh")
                        .cookie(rotatedCookie))
                .andExpect(status().isUnauthorized());

        // Logout clears cookie
        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, Matchers.containsString("Max-Age=0")));
    }

    @Test
    void supportsUsernameOrEmailLoginAndRejectsInvalidUnknownAndDisabledAccounts() throws Exception {
        String registerBody = objectMapper.writeValueAsString(Map.of(
                "email", "NadishR25@gmail.com",
                "username", "Nadish_R",
                "password", "StrongPass123",
                "displayName", "Nadish"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.username").value("Nadish_R"))
                .andExpect(jsonPath("$.user.email").value("nadishr25@gmail.com"));

        // Login with exact username
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "Nadish_R",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("Nadish_R"))
                .andExpect(jsonPath("$.user.email").value("nadishr25@gmail.com"))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, Matchers.containsString("HttpOnly")));

        // Login with case-insensitive username
        MvcResult usernameLoginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "nadish_r",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value("Nadish_R"))
                .andReturn();
        Cookie refreshCookie = usernameLoginResult.getResponse().getCookie("zolo_refresh_token");
        assertThat(refreshCookie).isNotNull();

        // Refresh rotation succeeds after username login
        mockMvc.perform(post("/api/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value("Nadish_R"));

        // Login with email (case-insensitive)
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "NadishR25@Gmail.com",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value("Nadish_R"))
                .andExpect(jsonPath("$.user.email").value("nadishr25@gmail.com"));

        // Generic error on wrong password (with username and email)
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "Nadish_R",
                                "password", "WrongPass999"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username/email or password."));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "nadishr25@gmail.com",
                                "password", "WrongPass999"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username/email or password."));

        // Identical generic error on unknown username and unknown email
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "unknown_user_404",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username/email or password."));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "missing@zolo.app",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username/email or password."));

        // Disabled account rejected for both username and email
        User saved = userRepository.findByUsernameIgnoreCase("Nadish_R").orElseThrow();
        saved.setEnabled(false);
        userRepository.saveAndFlush(saved);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "Nadish_R",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Account is disabled."));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "nadishr25@gmail.com",
                                "password", "StrongPass123"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Account is disabled."));
    }
}
