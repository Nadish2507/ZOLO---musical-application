package com.zolo.dto.admin;

import com.zolo.entity.enums.CreditRole;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UpdateAdminSongRequest(
        @NotBlank(message = "Song title is required.")
        @Size(min = 2, max = 200, message = "Song title must be between 2 and 200 characters.")
        String title,

        String albumId,

        String genreId,

        @Min(value = 1, message = "Duration must be at least 1 second.")
        int durationSeconds,

        boolean explicitContent,

        boolean published,

        @NotEmpty(message = "Assign at least one artist credit.")
        @Valid
        List<ArtistCreditInput> credits
) {
    public record ArtistCreditInput(
            @NotBlank(message = "Artist ID is required.")
            String artistId,

            @NotNull(message = "Credit role is required.")
            CreditRole role,

            @Min(value = 1, message = "Display order must be at least 1.")
            int displayOrder
    ) {
    }
}
