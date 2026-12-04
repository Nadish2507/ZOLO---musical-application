package com.zolo.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProfileUpdateRequest(
        @NotBlank(message = "Display name is required.")
        @Size(min = 2, max = 100, message = "Display name must be between 2 and 100 characters.")
        String displayName,

        @Size(max = 500, message = "Bio must be at most 500 characters.")
        String bio
) {
}
