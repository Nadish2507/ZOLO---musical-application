package com.zolo.service;

import com.zolo.dto.admin.AdminCatalogOptionsDto;
import com.zolo.dto.admin.UpdateAdminSongRequest;
import com.zolo.dto.admin.UpdateAdminSongRequest.ArtistCreditInput;
import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistDto;
import com.zolo.dto.catalog.GenreDto;
import com.zolo.dto.storage.AdminSongAudioDto;
import com.zolo.dto.storage.SongAudioMetadataDto;
import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Song;
import com.zolo.entity.enums.CreditRole;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ApiException;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.mapper.CatalogMapper;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.SongRepository;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin-only catalogue management operations preserving existing publicIds and stored audio assets.
 */
@Service
public class AdminCatalogService {

    private final SongRepository songRepository;
    private final AlbumRepository albumRepository;
    private final ArtistRepository artistRepository;
    private final GenreRepository genreRepository;
    private final AudioMetadataService audioMetadataService;
    private final CatalogMapper catalogMapper;

    public AdminCatalogService(
            SongRepository songRepository,
            AlbumRepository albumRepository,
            ArtistRepository artistRepository,
            GenreRepository genreRepository,
            AudioMetadataService audioMetadataService,
            CatalogMapper catalogMapper
    ) {
        this.songRepository = songRepository;
        this.albumRepository = albumRepository;
        this.artistRepository = artistRepository;
        this.genreRepository = genreRepository;
        this.audioMetadataService = audioMetadataService;
        this.catalogMapper = catalogMapper;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public AdminCatalogOptionsDto getCatalogOptions() {
        List<ArtistDto> artists = artistRepository.findAllByOrderByNameAsc().stream()
                .map(catalogMapper::toArtistDto)
                .toList();
        List<AlbumDto> albums = albumRepository.findAllDetailedOrderByTitleAsc().stream()
                .map(catalogMapper::toAlbumDto)
                .toList();
        List<GenreDto> genres = genreRepository.findAllByOrderByNameAsc().stream()
                .map(catalogMapper::toGenreDto)
                .toList();
        return new AdminCatalogOptionsDto(artists, albums, genres);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public AdminSongAudioDto updateSong(String songPublicId, UpdateAdminSongRequest request) {
        Song song = songRepository.findDetailedByPublicId(songPublicId)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        String trimmedTitle = request.title().trim();
        if (trimmedTitle.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Song title must be at least 2 characters.");
        }

        boolean hasPrimaryArtist = request.credits().stream()
                .anyMatch(credit -> credit.role() == CreditRole.PRIMARY);
        if (!hasPrimaryArtist) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "At least one PRIMARY artist credit is required.");
        }

        Set<String> seenPairs = new HashSet<>();
        for (ArtistCreditInput credit : request.credits()) {
            String key = credit.artistId().trim() + ":" + credit.role().name();
            if (!seenPairs.add(key)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Duplicate artist and credit role entries are not allowed."
                );
            }
        }

        Album album = null;
        if (request.albumId() != null && !request.albumId().isBlank()) {
            album = albumRepository.findByPublicId(request.albumId().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected album was not found."));
        }

        Genre genre = null;
        if (request.genreId() != null && !request.genreId().isBlank()) {
            genre = genreRepository.findByPublicId(request.genreId().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected genre was not found."));
        }

        List<ResolvedCredit> resolvedCredits = request.credits().stream()
                .map(credit -> {
                    Artist artist = artistRepository.findByPublicId(credit.artistId().trim())
                            .orElseThrow(() -> new ResourceNotFoundException(
                                    "Artist not found: " + credit.artistId()
                            ));
                    return new ResolvedCredit(artist, credit.role(), credit.displayOrder());
                })
                .toList();

        song.setTitle(trimmedTitle);
        song.setAlbum(album);
        song.setDurationSeconds(request.durationSeconds());
        song.setExplicitContent(request.explicitContent());
        if (request.published()) {
            song.setReleaseStatus(ReleaseStatus.PUBLISHED);
            if (song.getPublishedAt() == null) {
                song.setPublishedAt(Instant.now());
            }
        } else {
            song.setReleaseStatus(ReleaseStatus.DRAFT);
        }

        song.getGenres().clear();
        if (genre != null) {
            song.getGenres().add(genre);
        }

        // Flush deletions of orphaned SongArtist embedded keys before inserting updated credits
        song.getArtistCredits().clear();
        songRepository.saveAndFlush(song);

        for (ResolvedCredit resolved : resolvedCredits) {
            song.addArtistCredit(resolved.artist(), resolved.role(), resolved.displayOrder());
        }

        Song saved = songRepository.saveAndFlush(song);
        SongAudioMetadataDto audio = audioMetadataService
                .findLatestAssetEntityDto(saved.getId(), saved.getPublicId())
                .orElse(null);

        return new AdminSongAudioDto(catalogMapper.toSongCardDto(saved), saved.getReleaseStatus(), audio);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public AdminSongAudioDto updateSongPublishStatus(String songPublicId, boolean published) {
        Song song = songRepository.findDetailedByPublicId(songPublicId)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        if (published) {
            song.setReleaseStatus(ReleaseStatus.PUBLISHED);
            if (song.getPublishedAt() == null) {
                song.setPublishedAt(Instant.now());
            }
        } else {
            song.setReleaseStatus(ReleaseStatus.DRAFT);
        }

        Song saved = songRepository.saveAndFlush(song);
        SongAudioMetadataDto audio = audioMetadataService
                .findLatestAssetEntityDto(saved.getId(), saved.getPublicId())
                .orElse(null);

        return new AdminSongAudioDto(catalogMapper.toSongCardDto(saved), saved.getReleaseStatus(), audio);
    }

    private record ResolvedCredit(Artist artist, CreditRole role, int displayOrder) {
    }
}
