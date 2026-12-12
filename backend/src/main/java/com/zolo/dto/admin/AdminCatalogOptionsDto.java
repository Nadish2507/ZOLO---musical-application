package com.zolo.dto.admin;

import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistDto;
import com.zolo.dto.catalog.GenreDto;
import java.util.List;

public record AdminCatalogOptionsDto(
        List<ArtistDto> artists,
        List<AlbumDto> albums,
        List<GenreDto> genres
) {
}
