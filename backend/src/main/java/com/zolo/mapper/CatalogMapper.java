package com.zolo.mapper;

import com.zolo.dto.catalog.AlbumDetailDto;
import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistCreditDto;
import com.zolo.dto.catalog.ArtistDetailDto;
import com.zolo.dto.catalog.ArtistDto;
import com.zolo.dto.catalog.CatalogSearchResponseDto;
import com.zolo.dto.catalog.GenreDto;
import com.zolo.dto.catalog.PlaylistSummaryDto;
import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.catalog.SongSummaryDto;
import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Playlist;
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.Song;
import com.zolo.entity.SongArtist;
import com.zolo.entity.enums.CreditRole;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Maps internal JPA catalogue entities to public DTOs identified strictly by publicId.
 */
@Component
public class CatalogMapper {

    private static final Comparator<SongArtist> CREDIT_COMPARATOR = Comparator
            .comparingInt(SongArtist::getDisplayOrder)
            .thenComparingInt(sa -> resolveRole(sa).ordinal())
            .thenComparing(
                    sa -> sa.getArtist() != null && sa.getArtist().getName() != null
                            ? sa.getArtist().getName()
                            : "",
                    String.CASE_INSENSITIVE_ORDER
            );

    private static final Comparator<Genre> GENRE_COMPARATOR = Comparator.comparing(
            genre -> genre.getName() != null ? genre.getName() : "",
            String.CASE_INSENSITIVE_ORDER
    );

    public ArtistDto toArtistDto(Artist artist) {
        if (artist == null) {
            return null;
        }
        return new ArtistDto(
                artist.getPublicId(),
                artist.getName(),
                artist.getBio(),
                artist.isVerified(),
                artist.getArtworkUrl()
        );
    }

    public GenreDto toGenreDto(Genre genre) {
        return toGenreDto(genre, 0L);
    }

    public GenreDto toGenreDto(Genre genre, long trackCount) {
        if (genre == null) {
            return null;
        }
        return new GenreDto(
                genre.getPublicId(),
                genre.getName(),
                genre.getDescription(),
                trackCount
        );
    }

    public AlbumDto toAlbumDto(Album album) {
        return toAlbumDto(album, 0);
    }

    public AlbumDto toAlbumDto(Album album, int trackCount) {
        if (album == null) {
            return null;
        }
        Artist primary = album.getPrimaryArtist();
        return new AlbumDto(
                album.getPublicId(),
                album.getTitle(),
                primary != null ? primary.getPublicId() : null,
                primary != null ? primary.getName() : null,
                album.getAlbumType(),
                album.getReleaseYear(),
                album.getReleaseDate(),
                album.getDescription(),
                album.getArtworkUrl(),
                trackCount
        );
    }

    public SongSummaryDto toSongSummaryDto(Song song) {
        if (song == null) {
            return null;
        }
        ResolvedSongMetadata meta = resolveSongMetadata(song);
        return new SongSummaryDto(
                song.getPublicId(),
                song.getTitle(),
                meta.artistName(),
                meta.primaryArtistId(),
                meta.credits(),
                meta.albumId(),
                meta.albumTitle(),
                meta.genres(),
                meta.primaryGenreId(),
                meta.primaryGenreName(),
                song.getTrackNumber(),
                song.getDurationSeconds(),
                song.isExplicitContent(),
                meta.artworkUrl(),
                meta.coverSeed(),
                song.getReleaseDate(),
                song.getPlayCount(),
                hasText(song.getAudioStorageKey())
        );
    }

    public SongCardDto toSongCardDto(Song song) {
        if (song == null) {
            return null;
        }
        ResolvedSongMetadata meta = resolveSongMetadata(song);
        return new SongCardDto(
                song.getPublicId(),
                song.getTitle(),
                meta.artistName(),
                meta.primaryArtistId(),
                meta.credits(),
                meta.albumId(),
                meta.albumTitle(),
                song.getDurationSeconds(),
                song.isExplicitContent(),
                meta.coverSeed(),
                meta.artworkUrl(),
                meta.primaryGenreName(),
                meta.genres(),
                song.getTrackNumber(),
                song.getPlayCount(),
                hasText(song.getAudioStorageKey())
        );
    }

    public AlbumDetailDto toAlbumDetailDto(Album album, List<Song> tracks) {
        List<SongSummaryDto> mappedTracks = tracks == null
                ? List.of()
                : tracks.stream()
                        .filter(Objects::nonNull)
                        .map(this::toSongSummaryDto)
                        .toList();
        return new AlbumDetailDto(
                toAlbumDto(album, mappedTracks.size()),
                album != null ? toArtistDto(album.getPrimaryArtist()) : null,
                mappedTracks
        );
    }

    public ArtistDetailDto toArtistDetailDto(
            Artist artist,
            List<Song> tracks,
            List<Album> albums,
            List<Artist> relatedArtists
    ) {
        List<SongSummaryDto> mappedTracks = tracks == null
                ? List.of()
                : tracks.stream().filter(Objects::nonNull).map(this::toSongSummaryDto).toList();
        List<AlbumDto> mappedAlbums = albums == null
                ? List.of()
                : albums.stream().filter(Objects::nonNull).map(this::toAlbumDto).toList();
        List<ArtistDto> mappedRelated = relatedArtists == null
                ? List.of()
                : relatedArtists.stream().filter(Objects::nonNull).map(this::toArtistDto).toList();
        return new ArtistDetailDto(toArtistDto(artist), mappedTracks, mappedAlbums, mappedRelated);
    }

    public PlaylistSummaryDto toPlaylistSummaryDto(Playlist playlist) {
        if (playlist == null) {
            return null;
        }
        List<Song> orderedSongs = playlist.getSongs() == null
                ? List.of()
                : playlist.getSongs().stream()
                        .filter(Objects::nonNull)
                        .sorted(Comparator.comparingInt(PlaylistSong::getPosition))
                        .map(PlaylistSong::getSong)
                        .filter(Objects::nonNull)
                        .toList();
        List<String> songIds = orderedSongs.stream().map(Song::getPublicId).toList();
        List<SongSummaryDto> tracks = orderedSongs.stream().map(this::toSongSummaryDto).toList();
        return new PlaylistSummaryDto(
                playlist.getPublicId(),
                playlist.getName(),
                playlist.getDescription(),
                playlist.isPublic(),
                playlist.getArtworkUrl(),
                songIds,
                tracks
        );
    }

    public CatalogSearchResponseDto toSearchResponseDto(
            List<Song> songs,
            List<Album> albums,
            List<Artist> artists,
            List<Playlist> playlists,
            List<Genre> genres
    ) {
        return new CatalogSearchResponseDto(
                songs == null ? List.of() : songs.stream().filter(Objects::nonNull).map(this::toSongCardDto).toList(),
                albums == null ? List.of() : albums.stream().filter(Objects::nonNull).map(this::toAlbumDto).toList(),
                artists == null ? List.of() : artists.stream().filter(Objects::nonNull).map(this::toArtistDto).toList(),
                playlists == null ? List.of() : playlists.stream().filter(Objects::nonNull).map(this::toPlaylistSummaryDto).toList(),
                genres == null ? List.of() : genres.stream().filter(Objects::nonNull).map(this::toGenreDto).toList()
        );
    }

    private ResolvedSongMetadata resolveSongMetadata(Song song) {
        List<ArtistCreditDto> credits = mapOrderedCredits(song.getArtistCredits());
        String artistName = formatCredits(credits);
        String primaryArtistId = credits.stream()
                .filter(c -> c.role() == CreditRole.PRIMARY)
                .map(ArtistCreditDto::id)
                .findFirst()
                .orElseGet(() -> credits.isEmpty() ? null : credits.get(0).id());

        List<GenreDto> genres = mapGenres(song.getGenres());
        String primaryGenreId = genres.isEmpty() ? null : genres.get(0).id();
        String primaryGenreName = genres.isEmpty() ? "Music" : genres.get(0).name();

        Album album = song.getAlbum();
        String albumId = album != null ? album.getPublicId() : null;
        String albumTitle = album != null ? album.getTitle() : "Single";
        String artworkUrl = hasText(song.getArtworkUrl())
                ? song.getArtworkUrl()
                : (album != null && hasText(album.getArtworkUrl()) ? album.getArtworkUrl() : null);
        String coverSeed = albumId != null ? albumId : song.getPublicId();

        return new ResolvedSongMetadata(
                credits,
                artistName,
                primaryArtistId,
                genres,
                primaryGenreId,
                primaryGenreName,
                albumId,
                albumTitle,
                artworkUrl,
                coverSeed
        );
    }

    private List<ArtistCreditDto> mapOrderedCredits(Set<SongArtist> rawCredits) {
        if (rawCredits == null || rawCredits.isEmpty()) {
            return List.of();
        }
        return rawCredits.stream()
                .filter(Objects::nonNull)
                .filter(sa -> sa.getArtist() != null)
                .sorted(CREDIT_COMPARATOR)
                .map(sa -> new ArtistCreditDto(
                        sa.getArtist().getPublicId(),
                        sa.getArtist().getName(),
                        resolveRole(sa),
                        sa.getDisplayOrder()
                ))
                .toList();
    }

    private List<GenreDto> mapGenres(Set<Genre> rawGenres) {
        if (rawGenres == null || rawGenres.isEmpty()) {
            return List.of();
        }
        return rawGenres.stream()
                .filter(Objects::nonNull)
                .sorted(GENRE_COMPARATOR)
                .map(this::toGenreDto)
                .toList();
    }

    private String formatCredits(List<ArtistCreditDto> credits) {
        String primary = credits.stream()
                .filter(c -> c.role() == CreditRole.PRIMARY)
                .map(ArtistCreditDto::name)
                .collect(Collectors.joining(", "));
        String featured = credits.stream()
                .filter(c -> c.role() == CreditRole.FEATURED)
                .map(ArtistCreditDto::name)
                .collect(Collectors.joining(", "));
        String lead = primary.isBlank() ? "Unknown artist" : primary;
        return featured.isBlank() ? lead : lead + " feat. " + featured;
    }

    private static CreditRole resolveRole(SongArtist songArtist) {
        if (songArtist.getId() != null && songArtist.getId().getCreditRole() != null) {
            return songArtist.getId().getCreditRole();
        }
        return CreditRole.PRIMARY;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private record ResolvedSongMetadata(
            List<ArtistCreditDto> credits,
            String artistName,
            String primaryArtistId,
            List<GenreDto> genres,
            String primaryGenreId,
            String primaryGenreName,
            String albumId,
            String albumTitle,
            String artworkUrl,
            String coverSeed
    ) {
    }
}
