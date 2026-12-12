package com.zolo.dto.catalog;

import java.util.List;

/**
 * Frontend-oriented song card payload used in discovery shelves, search results, and track queues.
 */
public record SongCardDto(
        String id,
        String title,
        String artistName,
        String artistId,
        List<ArtistCreditDto> artists,
        String albumId,
        String albumTitle,
        int durationSeconds,
        boolean explicitContent,
        String coverSeed,
        String artworkUrl,
        String genreName,
        List<GenreDto> genres,
        Integer trackNumber,
        long playCount,
        boolean hasAudio
) {
}
