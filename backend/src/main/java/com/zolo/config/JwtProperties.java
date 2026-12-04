package com.zolo.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "zolo.jwt")
public record JwtProperties(
        String secret,
        @NotBlank String issuer,
        @Min(1) long accessTokenMinutes,
        @Min(1) long refreshTokenDays,
        @NotBlank String cookieName,
        boolean cookieSecure,
        @NotBlank String cookieSameSite
) {
}
