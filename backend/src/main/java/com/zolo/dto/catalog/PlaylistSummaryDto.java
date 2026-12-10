package com.zolo.dto.catalog;

import java.util.List;

/**
 * Public playlist summary identified exclusively by publicId.
 */
public record PlaylistSummaryDto(
        String id,
        String title,
        String description,
        boolean isPublic,
        String artworkUrl,
        List<String> songIds,
        List<SongSummaryDto> tracks
) {
}
