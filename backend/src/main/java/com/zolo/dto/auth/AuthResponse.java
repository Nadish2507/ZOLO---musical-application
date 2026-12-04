package com.zolo.dto.auth;

import com.zolo.dto.user.UserDto;

public record AuthResponse(
        String accessToken,
        UserDto user
) {
}
