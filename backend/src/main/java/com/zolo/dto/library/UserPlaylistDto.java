package com.zolo.dto.library;

import com.zolo.dto.catalog.SongCardDto;
import java.time.Instant;
import java.util.List;

public record UserPlaylistDto(
        String id,
        String name,
        String description,
        boolean isPublic,
        List<String> songIds,
        List<SongCardDto> tracks,
        Instant createdAt,
        Instant updatedAt
) {
}
