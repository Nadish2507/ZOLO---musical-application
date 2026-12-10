package com.zolo.dto.catalog;

import java.util.List;

/**
 * Grouped public search response across songs, albums, artists, playlists, and genres.
 */
public record CatalogSearchResponseDto(
        List<SongCardDto> songs,
        List<AlbumDto> albums,
        List<ArtistDto> artists,
        List<PlaylistSummaryDto> playlists,
        List<GenreDto> genres
) {
}
