package com.zolo.dto.user;

import java.util.List;

public record UserDto(
        Long id,
        String email,
        String username,
        String displayName,
        String bio,
        List<String> roles
) {
}
