package com.zolo.service;

import com.zolo.config.JwtProperties;
import com.zolo.entity.RefreshToken;
import com.zolo.entity.User;
import com.zolo.exception.UnauthorizedException;
import com.zolo.repository.RefreshTokenRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshTokenService {

    public record IssuedRefreshToken(String rawToken, RefreshToken entity) {
    }

    public record RotatedRefreshToken(User user, String newRawToken) {
    }

    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtProperties jwtProperties;
    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            JwtProperties jwtProperties
    ) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.jwtProperties = jwtProperties;
    }

    @Transactional
    public IssuedRefreshToken issueNewFamily(User user) {
        String familyId = UUID.randomUUID().toString().replace("-", "");
        return issueToken(user, familyId);
    }

    @Transactional(noRollbackFor = UnauthorizedException.class)
    public RotatedRefreshToken rotate(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new UnauthorizedException("Refresh token is missing.");
        }

        String tokenHash = sha256Hex(rawToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHashWithUser(tokenHash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token."));

        if (existing.isRevoked()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), Instant.now());
            throw new UnauthorizedException("Refresh token has been revoked. Please sign in again.");
        }

        if (existing.isExpired()) {
            existing.setRevokedAt(Instant.now());
            refreshTokenRepository.save(existing);
            throw new UnauthorizedException("Refresh session has expired. Please sign in again.");
        }

        User user = existing.getUser();
        if (!user.isEnabled()) {
            throw new UnauthorizedException("User account is disabled.");
        }

        IssuedRefreshToken replacement = issueToken(user, existing.getFamilyId());
        existing.setRevokedAt(Instant.now());
        existing.setReplacedByHash(replacement.entity().getTokenHash());
        refreshTokenRepository.save(existing);

        return new RotatedRefreshToken(user, replacement.rawToken());
    }

    @Transactional
    public void revokeByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        String tokenHash = sha256Hex(rawToken);
        refreshTokenRepository.findByTokenHashWithUser(tokenHash).ifPresent(token -> {
            if (!token.isRevoked()) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    private IssuedRefreshToken issueToken(User user, String familyId) {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String tokenHash = sha256Hex(rawToken);
        Instant expiresAt = Instant.now().plus(jwtProperties.refreshTokenDays(), ChronoUnit.DAYS);

        RefreshToken entity = refreshTokenRepository.save(
                new RefreshToken(tokenHash, familyId, user, expiresAt)
        );
        return new IssuedRefreshToken(rawToken, entity);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
        }
    }
}
