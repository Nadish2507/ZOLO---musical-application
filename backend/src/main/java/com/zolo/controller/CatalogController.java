package com.zolo.controller;

import com.zolo.dto.catalog.AlbumDetailDto;
import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistDetailDto;
import com.zolo.dto.catalog.ArtistDto;
import com.zolo.dto.catalog.CatalogHomeResponseDto;
import com.zolo.dto.catalog.CatalogSearchResponseDto;
import com.zolo.dto.catalog.GenreDto;
import com.zolo.dto.catalog.PlaylistSummaryDto;
import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.catalog.SongSummaryDto;
import com.zolo.service.CatalogService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only catalogue endpoints exposing published songs, albums, artists, genres, and playlists.
 */
@RestController
@RequestMapping("/api")
@Validated
public class CatalogController {

    private final CatalogService catalogService;

    public CatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/songs")
    public ResponseEntity<List<SongCardDto>> listSongs(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(CatalogService.MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) String genre
    ) {
        return ResponseEntity.ok(catalogService.listPublishedSongs(page, size, genre));
    }

    @GetMapping("/songs/trending")
    public ResponseEntity<List<SongCardDto>> trendingSongs(
            @RequestParam(defaultValue = "12") @Min(1) @Max(CatalogService.MAX_PAGE_SIZE) int limit
    ) {
        return ResponseEntity.ok(catalogService.getTrendingSongs(limit));
    }

    @GetMapping("/songs/{publicId}")
    public ResponseEntity<SongSummaryDto> songDetail(@PathVariable String publicId) {
        return ResponseEntity.ok(catalogService.getPublishedSong(publicId));
    }

    @GetMapping("/albums")
    public ResponseEntity<List<AlbumDto>> listAlbums(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(CatalogService.MAX_PAGE_SIZE) int size,
            @RequestParam(required = false) String sort
    ) {
        return ResponseEntity.ok(catalogService.listPublishedAlbums(page, size, sort));
    }

    @GetMapping("/albums/{publicId}")
    public ResponseEntity<AlbumDetailDto> albumDetail(@PathVariable String publicId) {
        return ResponseEntity.ok(catalogService.getPublishedAlbum(publicId));
    }

    @GetMapping("/artists")
    public ResponseEntity<List<ArtistDto>> listArtists(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(CatalogService.MAX_PAGE_SIZE) int size
    ) {
        return ResponseEntity.ok(catalogService.listPublishedArtists(page, size));
    }

    @GetMapping("/artists/{publicId}")
    public ResponseEntity<ArtistDetailDto> artistDetail(@PathVariable String publicId) {
        return ResponseEntity.ok(catalogService.getPublishedArtist(publicId));
    }

    @GetMapping("/genres")
    public ResponseEntity<List<GenreDto>> listGenres() {
        return ResponseEntity.ok(catalogService.listGenresWithPublishedTrackCounts());
    }

    @GetMapping("/playlists/public")
    public ResponseEntity<List<PlaylistSummaryDto>> listPublicPlaylists(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(CatalogService.MAX_PAGE_SIZE) int size
    ) {
        return ResponseEntity.ok(catalogService.listPublicPlaylists(page, size));
    }

    @GetMapping("/search")
    public ResponseEntity<CatalogSearchResponseDto> search(
            @RequestParam(name = "q", defaultValue = "") String query
    ) {
        return ResponseEntity.ok(catalogService.search(query));
    }

    @GetMapping("/catalog/overview")
    public ResponseEntity<CatalogHomeResponseDto> overview() {
        return ResponseEntity.ok(catalogService.getOverview());
    }
}
