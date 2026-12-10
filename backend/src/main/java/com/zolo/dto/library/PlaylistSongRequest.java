package com.zolo.dto.library;

import jakarta.validation.constraints.NotBlank;

public record PlaylistSongRequest(
        @NotBlank(message = "Song ID is required.")
        String songId
) {
}
