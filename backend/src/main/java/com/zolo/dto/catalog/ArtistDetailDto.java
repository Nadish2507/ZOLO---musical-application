package com.zolo.dto.catalog;

import java.util.List;

/**
 * Public artist detail payload containing artist profile, credited tracks, albums, and related artists.
 */
public record ArtistDetailDto(
        ArtistDto artist,
        List<SongSummaryDto> tracks,
        List<AlbumDto> albums,
        List<ArtistDto> related
) {
}
