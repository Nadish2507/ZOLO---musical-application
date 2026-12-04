package com.zolo.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zolo.config.JwtProperties;
import com.zolo.entity.Role;
import com.zolo.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class JwtServiceTest {

    private JwtService createJwtService(String secret) {
        JwtProperties props = new JwtProperties(
                secret,
                "zolo-api",
                15,
                14,
                "zolo_refresh_token",
                false,
                "Lax"
        );
        JwtService service = new JwtService(props);
        service.init();
        return service;
    }

    @Test
    void generatesAndValidatesAccessTokenWithRolesAndEmail() {
        JwtService jwtService = createJwtService("zolo-unit-test-secret-key-at-least-32-bytes");
        User user = new User("nova@zolo.app", "nova_ell", "hashed", "Nova Ell");
        ReflectionTestUtils.setField(user, "id", 42L);
        user.getRoles().add(new Role(Role.ROLE_USER));

        String token = jwtService.generateAccessToken(user);
        Claims claims = jwtService.parseAndValidate(token);

        assertThat(claims.getSubject()).isEqualTo("nova@zolo.app");
        assertThat(claims.get("uid", Long.class)).isEqualTo(42L);
        assertThat(claims.get("roles", List.class)).containsExactly("ROLE_USER");
    }

    @Test
    void rejectsTamperedTokenAndShortSecrets() {
        JwtService jwtService = createJwtService("zolo-unit-test-secret-key-at-least-32-bytes");
        User user = new User("nova@zolo.app", "nova_ell", "hashed", "Nova Ell");
        ReflectionTestUtils.setField(user, "id", 42L);
        String token = jwtService.generateAccessToken(user);

        String tampered = token.substring(0, token.length() - 4) + "xxxx";
        assertThatThrownBy(() -> jwtService.parseAndValidate(tampered))
                .isInstanceOf(JwtException.class);

        assertThatThrownBy(() -> createJwtService("too-short"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 bytes");
    }
}
