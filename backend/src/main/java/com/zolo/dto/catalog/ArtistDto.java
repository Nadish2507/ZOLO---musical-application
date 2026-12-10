package com.zolo.dto.catalog;

/**
 * Public artist summary identified exclusively by publicId.
 */
public record ArtistDto(
        String id,
        String name,
        String bio,
        boolean verified,
        String artworkUrl
) {
}
