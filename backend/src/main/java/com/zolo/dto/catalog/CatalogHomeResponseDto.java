package com.zolo.dto.catalog;

import java.util.List;

/**
 * Composite public home discovery response pairing aggregate overview counts with featured catalogue shelves.
 */
public record CatalogHomeResponseDto(
        CatalogOverviewDto counts,
        List<SongCardDto> trendingSongs,
        List<AlbumDto> newReleases,
        List<AlbumDto> featuredAlbums,
        List<ArtistDto> popularArtists,
        List<PlaylistSummaryDto> recommendedPlaylists,
        List<GenreDto> genres
) {
}
