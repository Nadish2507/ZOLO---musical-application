package com.zolo.dto.catalog;

import com.zolo.entity.enums.AlbumType;
import java.time.LocalDate;

/**
 * Public album summary identified exclusively by publicId.
 */
public record AlbumDto(
        String id,
        String title,
        String artistId,
        String artistName,
        AlbumType albumType,
        Integer releaseYear,
        LocalDate releaseDate,
        String description,
        String artworkUrl,
        int trackCount
) {
}
