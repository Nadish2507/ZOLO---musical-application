package com.zolo.dto.admin;

public record AdminStatsDto(
        long totalUsers,
        long totalSongs,
        long totalArtists,
        long totalAlbums,
        long totalGenres,
        long totalStreams
) {
}
