package com.zolo.dto.catalog;

import java.time.LocalDate;
import java.util.List;

/**
 * Public song summary supporting nullable albums (singles), ordered artist credits, and multiple genres.
 */
public record SongSummaryDto(
        String id,
        String title,
        String artistName,
        String artistId,
        List<ArtistCreditDto> artists,
        String albumId,
        String albumTitle,
        List<GenreDto> genres,
        String genreId,
        String genreName,
        Integer trackNumber,
        int durationSeconds,
        boolean explicitContent,
        String artworkUrl,
        String coverSeed,
        LocalDate releaseDate,
        long playCount,
        boolean hasAudio
) {
}
