package com.zolo.dto.library;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePlaylistRequest(
        @NotBlank(message = "Playlist name is required.")
        @Size(min = 2, max = 150, message = "Playlist name must be between 2 and 150 characters.")
        String name,
        @Size(max = 500, message = "Description must be 500 characters or fewer.")
        String description,
        Boolean isPublic
) {
}
