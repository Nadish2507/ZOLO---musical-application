package com.zolo.dto.catalog;

/**
 * Aggregate counts of published public catalogue entities for home discovery stats.
 */
public record CatalogOverviewDto(
        long songCount,
        long albumCount,
        long artistCount,
        long playlistCount,
        long genreCount
) {
}
