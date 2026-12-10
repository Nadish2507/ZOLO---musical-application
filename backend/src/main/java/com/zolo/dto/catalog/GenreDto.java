package com.zolo.dto.catalog;

/**
 * Public genre representation identified exclusively by publicId.
 */
public record GenreDto(
        String id,
        String name,
        String description,
        long trackCount
) {
}
