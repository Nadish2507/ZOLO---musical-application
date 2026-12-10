package com.zolo.dto.library;

public record LikeStatusDto(
        String songId,
        boolean liked
) {
}
