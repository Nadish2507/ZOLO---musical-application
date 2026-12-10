package com.zolo.service;

import com.zolo.dto.catalog.AlbumDetailDto;
import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistDetailDto;
import com.zolo.dto.catalog.ArtistDto;
import com.zolo.dto.catalog.CatalogHomeResponseDto;
import com.zolo.dto.catalog.CatalogOverviewDto;
import com.zolo.dto.catalog.CatalogSearchResponseDto;
import com.zolo.dto.catalog.GenreDto;
import com.zolo.dto.catalog.PlaylistSummaryDto;
import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.catalog.SongSummaryDto;
import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Playlist;
import com.zolo.entity.Song;
import com.zolo.entity.SongArtist;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ApiException;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.mapper.CatalogMapper;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.PlaylistSongRepository;
import com.zolo.repository.SongRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only public catalogue query service enforcing PUBLISHED filtering, pagination limits, and batch hydration.
 */
@Service
public class CatalogService {

    public static final int MAX_PAGE_SIZE = 50;
    public static final int DEFAULT_PAGE_SIZE = 20;
    public static final int DEFAULT_TRENDING_LIMIT = 12;
    private static final int MAX_RELATED_ARTISTS = 6;
    private static final int SEARCH_GROUP_LIMIT = 20;

    private final SongRepository songRepository;
    private final AlbumRepository albumRepository;
    private final ArtistRepository artistRepository;
    private final GenreRepository genreRepository;
    private final PlaylistRepository playlistRepository;
    private final PlaylistSongRepository playlistSongRepository;
    private final CatalogMapper catalogMapper;

    public CatalogService(
            SongRepository songRepository,
            AlbumRepository albumRepository,
            ArtistRepository artistRepository,
            GenreRepository genreRepository,
            PlaylistRepository playlistRepository,
            PlaylistSongRepository playlistSongRepository,
            CatalogMapper catalogMapper
    ) {
        this.songRepository = songRepository;
        this.albumRepository = albumRepository;
        this.artistRepository = artistRepository;
        this.genreRepository = genreRepository;
        this.playlistRepository = playlistRepository;
        this.playlistSongRepository = playlistSongRepository;
        this.catalogMapper = catalogMapper;
    }

    @Transactional(readOnly = true)
    public List<SongCardDto> listPublishedSongs(int page, int size, String genrePublicId) {
        Pageable pageable = validatedPageRequest(page, size);
        List<Long> songIds;
        if (genrePublicId != null && !genrePublicId.isBlank()) {
            songIds = songRepository.findPublishedIdsByGenrePublicId(
                    ReleaseStatus.PUBLISHED,
                    genrePublicId.trim(),
                    pageable
            );
        } else {
            songIds = songRepository.findPublishedIds(ReleaseStatus.PUBLISHED, pageable);
        }
        return hydrateSongsInOrder(songIds).stream()
                .map(catalogMapper::toSongCardDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SongCardDto> getTrendingSongs(int limit) {
        validateLimit(limit);
        List<Long> songIds = songRepository.findTrendingPublishedIds(
                ReleaseStatus.PUBLISHED,
                PageRequest.of(0, limit)
        );
        return hydrateSongsInOrder(songIds).stream()
                .map(catalogMapper::toSongCardDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public SongSummaryDto getPublishedSong(String publicId) {
        Song song = songRepository.findDetailedByPublicIdAndReleaseStatus(publicId, ReleaseStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));
        return catalogMapper.toSongSummaryDto(song);
    }

    @Transactional(readOnly = true)
    public List<AlbumDto> listPublishedAlbums(int page, int size, String sort) {
        Pageable pageable = validatedPageRequest(page, size);
        List<Album> albums = "release".equalsIgnoreCase(sort)
                ? albumRepository.findPublishedReleaseOrder(ReleaseStatus.PUBLISHED, pageable)
                : albumRepository.findPublishedDefaultOrder(ReleaseStatus.PUBLISHED, pageable);
        return mapAlbumsWithTrackCounts(albums);
    }

    @Transactional(readOnly = true)
    public AlbumDetailDto getPublishedAlbum(String publicId) {
        Album album = albumRepository.findPublishedDetailedByPublicId(publicId, ReleaseStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Album not found."));
        List<Song> tracks = songRepository.findDetailedByAlbumIdAndReleaseStatus(
                album.getId(),
                ReleaseStatus.PUBLISHED
        );
        return catalogMapper.toAlbumDetailDto(album, tracks);
    }

    @Transactional(readOnly = true)
    public List<ArtistDto> listPublishedArtists(int page, int size) {
        Pageable pageable = validatedPageRequest(page, size);
        return artistRepository
                .findByReleaseStatusOrderByVerifiedDescNameAsc(ReleaseStatus.PUBLISHED, pageable)
                .stream()
                .map(catalogMapper::toArtistDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ArtistDetailDto getPublishedArtist(String publicId) {
        Artist artist = artistRepository.findByPublicIdAndReleaseStatus(publicId, ReleaseStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Artist not found."));

        List<Long> trackIds = songRepository.findPublishedIdsByArtistId(ReleaseStatus.PUBLISHED, artist.getId());
        List<Song> tracks = hydrateSongsInOrder(trackIds);
        List<Album> albums = albumRepository.findPublishedByArtistId(artist.getId(), ReleaseStatus.PUBLISHED);
        List<Artist> relatedArtists = resolveRelatedArtists(artist, tracks);

        return new ArtistDetailDto(
                catalogMapper.toArtistDto(artist),
                tracks.stream().map(catalogMapper::toSongSummaryDto).toList(),
                mapAlbumsWithTrackCounts(albums),
                relatedArtists.stream().map(catalogMapper::toArtistDto).toList()
        );
    }

    @Transactional(readOnly = true)
    public List<GenreDto> listGenresWithPublishedTrackCounts() {
        Map<Long, Long> counts = loadPublishedGenreTrackCounts();
        return genreRepository.findAllByOrderByNameAsc().stream()
                .map(genre -> catalogMapper.toGenreDto(genre, counts.getOrDefault(genre.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PlaylistSummaryDto> listPublicPlaylists(int page, int size) {
        Pageable pageable = validatedPageRequest(page, size);
        List<Playlist> playlists = playlistRepository.findPublicPlaylists(pageable);
        return hydratePublicPlaylists(playlists);
    }

    @Transactional(readOnly = true)
    public CatalogSearchResponseDto search(String rawQuery) {
        String trimmed = rawQuery == null ? "" : rawQuery.trim();
        if (trimmed.isEmpty()) {
            return new CatalogSearchResponseDto(List.of(), List.of(), List.of(), List.of(), List.of());
        }

        String pattern = escapeLikePattern(trimmed);
        Pageable limit = PageRequest.of(0, SEARCH_GROUP_LIMIT);

        List<Long> songIds = songRepository.searchPublishedIds(ReleaseStatus.PUBLISHED, pattern, limit);
        List<SongCardDto> songs = hydrateSongsInOrder(songIds).stream()
                .map(catalogMapper::toSongCardDto)
                .toList();

        List<AlbumDto> albums = mapAlbumsWithTrackCounts(
                albumRepository.searchPublished(ReleaseStatus.PUBLISHED, pattern, limit)
        );
        List<ArtistDto> artists = artistRepository
                .searchPublished(ReleaseStatus.PUBLISHED, pattern, limit)
                .stream()
                .map(catalogMapper::toArtistDto)
                .toList();
        List<PlaylistSummaryDto> playlists = hydratePublicPlaylists(
                playlistRepository.searchPublicPlaylists(pattern, limit)
        );

        Map<Long, Long> genreCounts = loadPublishedGenreTrackCounts();
        List<GenreDto> genres = genreRepository.searchByQuery(pattern, limit).stream()
                .map(genre -> catalogMapper.toGenreDto(genre, genreCounts.getOrDefault(genre.getId(), 0L)))
                .toList();

        return new CatalogSearchResponseDto(songs, albums, artists, playlists, genres);
    }

    @Transactional(readOnly = true)
    public CatalogHomeResponseDto getOverview() {
        CatalogOverviewDto counts = new CatalogOverviewDto(
                songRepository.countByReleaseStatus(ReleaseStatus.PUBLISHED),
                albumRepository.countByReleaseStatus(ReleaseStatus.PUBLISHED),
                artistRepository.countByReleaseStatus(ReleaseStatus.PUBLISHED),
                playlistRepository.countByIsPublicTrue(),
                genreRepository.count()
        );

        return new CatalogHomeResponseDto(
                counts,
                getTrendingSongs(DEFAULT_TRENDING_LIMIT),
                listPublishedAlbums(0, 12, "release"),
                listPublishedAlbums(0, 12, null),
                listPublishedArtists(0, 12),
                listPublicPlaylists(0, 8),
                listGenresWithPublishedTrackCounts()
        );
    }

    private List<Song> hydrateSongsInOrder(List<Long> orderedIds) {
        if (orderedIds.isEmpty()) {
            return List.of();
        }
        List<Song> fetched = songRepository.findAllDetailedByIdIn(orderedIds);
        Map<Long, Song> byId = new HashMap<>(fetched.size());
        for (Song song : fetched) {
            byId.put(song.getId(), song);
        }
        return orderedIds.stream()
                .map(byId::get)
                .filter(Objects::nonNull)
                .toList();
    }

    private List<AlbumDto> mapAlbumsWithTrackCounts(List<Album> albums) {
        if (albums.isEmpty()) {
            return List.of();
        }
        List<Long> albumIds = albums.stream().map(Album::getId).toList();
        Map<Long, Integer> counts = new HashMap<>();
        for (Object[] row : songRepository.countPublishedTracksByAlbumIds(albumIds, ReleaseStatus.PUBLISHED)) {
            Long albumId = (Long) row[0];
            Number count = (Number) row[1];
            counts.put(albumId, count.intValue());
        }
        return albums.stream()
                .map(album -> catalogMapper.toAlbumDto(album, counts.getOrDefault(album.getId(), 0)))
                .toList();
    }

    private List<PlaylistSummaryDto> hydratePublicPlaylists(List<Playlist> playlists) {
        if (playlists.isEmpty()) {
            return List.of();
        }
        List<Long> playlistIds = playlists.stream().map(Playlist::getId).toList();
        Map<Long, List<Long>> playlistToSongIds = new HashMap<>();
        Set<Long> uniqueSongIds = new LinkedHashSet<>();

        for (Object[] row : playlistSongRepository.findPublishedSongIdsByPlaylistIds(
                playlistIds, ReleaseStatus.PUBLISHED)) {
            Long playlistId = (Long) row[0];
            Long songId = (Long) row[1];
            playlistToSongIds.computeIfAbsent(playlistId, ignored -> new ArrayList<>()).add(songId);
            uniqueSongIds.add(songId);
        }

        Map<Long, SongSummaryDto> hydratedSongs = new HashMap<>();
        if (!uniqueSongIds.isEmpty()) {
            for (Song song : songRepository.findAllDetailedByIdIn(uniqueSongIds)) {
                hydratedSongs.put(song.getId(), catalogMapper.toSongSummaryDto(song));
            }
        }

        List<PlaylistSummaryDto> result = new ArrayList<>(playlists.size());
        for (Playlist playlist : playlists) {
            List<Long> orderedSongIds = playlistToSongIds.getOrDefault(playlist.getId(), List.of());
            List<SongSummaryDto> tracks = orderedSongIds.stream()
                    .map(hydratedSongs::get)
                    .filter(Objects::nonNull)
                    .toList();
            List<String> publicSongIds = tracks.stream().map(SongSummaryDto::id).toList();
            result.add(new PlaylistSummaryDto(
                    playlist.getPublicId(),
                    playlist.getName(),
                    playlist.getDescription(),
                    playlist.isPublic(),
                    playlist.getArtworkUrl(),
                    publicSongIds,
                    tracks
            ));
        }
        return result;
    }

    private Map<Long, Long> loadPublishedGenreTrackCounts() {
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : songRepository.countPublishedTracksGroupedByGenre(ReleaseStatus.PUBLISHED)) {
            Long genreId = (Long) row[0];
            Number count = (Number) row[1];
            counts.put(genreId, count.longValue());
        }
        return counts;
    }

    private List<Artist> resolveRelatedArtists(Artist artist, List<Song> tracks) {
        Map<Long, Artist> relatedById = new LinkedHashMap<>();
        Set<Long> genreIds = new LinkedHashSet<>();

        for (Song track : tracks) {
            for (Genre genre : track.getGenres()) {
                if (genre != null) {
                    genreIds.add(genre.getId());
                }
            }
            for (SongArtist credit : track.getArtistCredits()) {
                Artist collaborator = credit.getArtist();
                if (collaborator != null
                        && !Objects.equals(collaborator.getId(), artist.getId())
                        && collaborator.getReleaseStatus() == ReleaseStatus.PUBLISHED) {
                    relatedById.putIfAbsent(collaborator.getId(), collaborator);
                }
            }
        }

        if (relatedById.size() < MAX_RELATED_ARTISTS && !genreIds.isEmpty()) {
            for (Artist candidate : artistRepository.findRelatedPublishedByGenreIds(
                    ReleaseStatus.PUBLISHED,
                    artist.getId(),
                    genreIds,
                    PageRequest.of(0, MAX_RELATED_ARTISTS))) {
                relatedById.putIfAbsent(candidate.getId(), candidate);
                if (relatedById.size() >= MAX_RELATED_ARTISTS) {
                    break;
                }
            }
        }

        return relatedById.values().stream()
                .limit(MAX_RELATED_ARTISTS)
                .toList();
    }

    private static Pageable validatedPageRequest(int page, int size) {
        if (page < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Page index must be zero or greater.");
        }
        validateLimit(size);
        return PageRequest.of(page, size);
    }

    private static void validateLimit(int size) {
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Page size must be between 1 and " + MAX_PAGE_SIZE + "."
            );
        }
    }

    private static String escapeLikePattern(String input) {
        return input
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }
}
