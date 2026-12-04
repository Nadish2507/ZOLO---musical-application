package com.zolo.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Enter a valid email address.")
        @Size(max = 190, message = "Email must be at most 190 characters.")
        String email,

        @NotBlank(message = "Username is required.")
        @Pattern(
                regexp = "^[a-zA-Z0-9_]{3,24}$",
                message = "Username must be 3-24 characters using letters, numbers, or underscores."
        )
        String username,

        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 100, message = "Password must be at least 8 characters.")
        String password,

        @NotBlank(message = "Display name is required.")
        @Size(min = 2, max = 100, message = "Display name must be between 2 and 100 characters.")
        String displayName
) {
}
