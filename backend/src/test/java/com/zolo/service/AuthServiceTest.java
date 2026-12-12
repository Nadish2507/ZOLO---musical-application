package com.zolo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.zolo.dto.auth.RegisterRequest;
import com.zolo.entity.RefreshToken;
import com.zolo.entity.Role;
import com.zolo.entity.User;
import com.zolo.exception.ConflictException;
import com.zolo.exception.UnauthorizedException;
import com.zolo.mapper.UserMapper;
import com.zolo.repository.RoleRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import com.zolo.validation.PublicIdGenerator;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private JwtService jwtService;
    @Mock
    private RefreshTokenService refreshTokenService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository,
                roleRepository,
                passwordEncoder,
                authenticationManager,
                jwtService,
                refreshTokenService,
                new UserMapper()
        );
    }

    @Test
    void registersNewUserWithEncodedPasswordAndTokens() {
        RegisterRequest req = new RegisterRequest("User@Zolo.app", "zolo_fan", "StrongPass123", "Zolo Fan");
        when(userRepository.existsByEmailIgnoreCase("user@zolo.app")).thenReturn(false);
        when(userRepository.existsByUsernameIgnoreCase("zolo_fan")).thenReturn(false);
        when(roleRepository.findByName(Role.ROLE_USER)).thenReturn(Optional.of(new Role(Role.ROLE_USER)));
        when(passwordEncoder.encode("StrongPass123")).thenReturn("$2a$12$encoded");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User saved = inv.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 10L);
            return saved;
        });
        when(jwtService.generateAccessToken(any(User.class))).thenReturn("jwt-access-token");
        when(refreshTokenService.issueNewFamily(any(User.class))).thenReturn(
                new RefreshTokenService.IssuedRefreshToken(
                        "raw-refresh",
                        new RefreshToken("hash", "fam", new User("user@zolo.app", "zolo_fan", "x", "Zolo Fan"), Instant.now())
                )
        );

        AuthService.AuthSessionResult result = authService.register(req);

        assertThat(result.response().accessToken()).isEqualTo("jwt-access-token");
        assertThat(result.response().user().email()).isEqualTo("user@zolo.app");
        assertThat(result.response().user().roles()).containsExactly(Role.ROLE_USER);
        assertThat(result.refreshToken()).isEqualTo("raw-refresh");
        verify(passwordEncoder).encode("StrongPass123");
    }

    @Test
    void throwsConflictWhenEmailOrUsernameExists() {
        RegisterRequest req = new RegisterRequest("dup@zolo.app", "zolo_fan", "StrongPass123", "Zolo Fan");
        when(userRepository.existsByEmailIgnoreCase("dup@zolo.app")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("email");
    }

    @Test
    void throwsUnauthorizedOnBadCredentials() {
        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(new com.zolo.dto.auth.LoginRequest("a@zolo.app", "wrong")))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid username/email or password");
    }

    @Test
    void generatesFrontendCompatibleSlugs() {
        assertThat(PublicIdGenerator.toSlug("Afterglow Maps")).isEqualTo("afterglow-maps");
        assertThat(PublicIdGenerator.toSlug("Maren, After Midnight")).isEqualTo("maren-after-midnight");
        assertThat(PublicIdGenerator.toUniqueSlug("Night Mix")).startsWith("night-mix-");
    }
}
