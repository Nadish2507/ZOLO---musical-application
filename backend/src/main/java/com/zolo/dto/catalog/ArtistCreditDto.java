package com.zolo.dto.catalog;

import com.zolo.entity.enums.CreditRole;

/**
 * Public artist credit attached to a song, preserving display order and role.
 */
public record ArtistCreditDto(
        String id,
        String name,
        CreditRole role,
        int displayOrder
) {
}
