package com.zolo.dto.catalog;

import java.util.List;

/**
 * Public album detail payload containing album metadata, primary artist, and ordered tracklist.
 */
public record AlbumDetailDto(
        AlbumDto album,
        ArtistDto artist,
        List<SongSummaryDto> tracks
) {
}
