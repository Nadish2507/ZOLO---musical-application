package com.zolo.dto.storage;

import com.zolo.dto.catalog.SongCardDto;
import com.zolo.entity.enums.ReleaseStatus;

public record AdminSongAudioDto(
        SongCardDto song,
        ReleaseStatus releaseStatus,
        SongAudioMetadataDto audio
) {
}
