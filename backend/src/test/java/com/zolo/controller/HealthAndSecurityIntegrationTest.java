package com.zolo.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zolo.entity.Role;
import com.zolo.entity.User;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class HealthAndSecurityIntegrationTest {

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

    @Test
    void healthEndpointIsPublicAndReturnsUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("zolo-backend"));
    }

    @Test
    void corsAllowsConfiguredReactOriginWithCredentials() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
    }

    @Test
    void enforcesAuthenticationAndRoleBasedAuthorization() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication is required."));

        Role userRole = roleRepository.findByName(Role.ROLE_USER).orElseThrow();
        Role adminRole = roleRepository.findByName(Role.ROLE_ADMIN).orElseThrow();

        User standardUser = new User("listener@zolo.app", "listener1", passwordEncoder.encode("SecretPass123"), "Listener");
        standardUser.getRoles().add(userRole);
        standardUser = userRepository.save(standardUser);
        String userToken = jwtService.generateAccessToken(standardUser);

        mockMvc.perform(get("/api/admin/health")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").exists());

        User adminUser = new User("admin@zolo.app", "zolo_admin", passwordEncoder.encode("AdminPass123"), "Zolo Admin");
        adminUser.getRoles().add(adminRole);
        adminUser = userRepository.save(adminUser);
        String adminToken = jwtService.generateAccessToken(adminUser);

        mockMvc.perform(get("/api/admin/health")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.service").value("zolo-admin"));
    }

    @Test
    void permitsAnonymousGetCatalogEndpointsWhileProtectingWritesAndPrivateRoutes() throws Exception {
        List<String> publicGetPaths = List.of(
                "/api/songs",
                "/api/songs/trending",
                "/api/albums",
                "/api/albums/afterglow-maps",
                "/api/artists",
                "/api/artists/nova-ell",
                "/api/genres",
                "/api/search?q=nova",
                "/api/playlists/public",
                "/api/catalog/overview"
        );

        for (String path : publicGetPaths) {
            mockMvc.perform(get(path))
                    .andExpect(status().is(Matchers.not(Matchers.isOneOf(401, 403))));
        }

        mockMvc.perform(post("/api/songs"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication is required."));
        mockMvc.perform(put("/api/albums/afterglow-maps"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/artists/nova-ell"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/playlists"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/profile"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/password"))
                .andExpect(status().isUnauthorized());
    }
}
