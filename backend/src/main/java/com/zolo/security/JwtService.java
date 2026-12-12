package com.zolo.security;

import com.zolo.config.JwtProperties;
import com.zolo.entity.Role;
import com.zolo.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final JwtProperties properties;
    private SecretKey signingKey;

    public JwtService(JwtProperties properties) {
        this.properties = properties;
    }

    @PostConstruct
    void init() {
        String rawSecret = properties.secret();
        if (rawSecret == null || rawSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "ZOLO_JWT_SECRET must be set to at least 32 bytes for HS256 JWT signing."
            );
        }
        this.signingKey = Keys.hmacShaKeyFor(rawSecret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plus(properties.accessTokenMinutes(), ChronoUnit.MINUTES);
        List<String> roles = user.getRoles().stream()
                .map(Role::getName)
                .sorted()
                .toList();

        return Jwts.builder()
                .issuer(properties.issuer())
                .subject(user.getEmail())
                .id(UUID.randomUUID().toString())
                .claim("uid", user.getId())
                .claim("roles", roles)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey)
                .compact();
    }

    public Claims parseAndValidate(String token) throws JwtException {
        return Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(properties.issuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractEmail(String token) {
        Claims claims = parseAndValidate(token);
        if ("AUDIO_STREAM".equals(claims.get("purpose", String.class))) {
            throw new JwtException("Stream tickets cannot be used as general API bearer tokens.");
        }
        return claims.getSubject();
    }

    public String generateStreamTicket(String email, Long userId, String songPublicId, Duration ttl) {
        Instant now = Instant.now();
        Duration effectiveTtl = ttl != null && !ttl.isNegative() && !ttl.isZero()
                ? ttl
                : Duration.ofSeconds(300);
        return Jwts.builder()
                .issuer(properties.issuer())
                .subject(email)
                .id(UUID.randomUUID().toString())
                .claim("uid", userId)
                .claim("purpose", "AUDIO_STREAM")
                .claim("song", songPublicId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(effectiveTtl)))
                .signWith(signingKey)
                .compact();
    }

    public String extractEmailForStreamTicket(String ticket, String expectedSongPublicId) {
        Claims claims = parseAndValidate(ticket);
        String purpose = claims.get("purpose", String.class);
        String boundSong = claims.get("song", String.class);
        if (!"AUDIO_STREAM".equals(purpose)
                || expectedSongPublicId == null
                || !expectedSongPublicId.equals(boundSong)) {
            throw new JwtException("Stream ticket is not valid for this song.");
        }
        return claims.getSubject();
    }
}
