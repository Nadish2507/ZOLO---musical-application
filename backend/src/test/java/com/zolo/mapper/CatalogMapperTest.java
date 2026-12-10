package com.zolo.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import com.zolo.dto.catalog.AlbumDetailDto;
import com.zolo.dto.catalog.AlbumDto;
import com.zolo.dto.catalog.ArtistCreditDto;
import com.zolo.dto.catalog.ArtistDetailDto;
import com.zolo.dto.catalog.ArtistDto;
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
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.AlbumType;
import com.zolo.entity.enums.CreditRole;
import java.lang.reflect.RecordComponent;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class CatalogMapperTest {

    private final CatalogMapper mapper = new CatalogMapper();

    @Test
    void mapsMultiArtistCreditsInDisplayOrderAndMultipleGenresUsingPublicIds() {
        Artist primaryOne = new Artist("nova-ell", "Nova Ell", "Electronic bio", true);
        Artist primaryTwo = new Artist("low-circuit", "Low Circuit", null, false);
        Artist featured = new Artist("maren-voss", "Maren Voss", null, false);
        ReflectionTestUtils.setField(primaryOne, "id", 101L);
        ReflectionTestUtils.setField(primaryTwo, "id", 102L);
        ReflectionTestUtils.setField(featured, "id", 103L);

        Album album = new Album("afterglow-maps", "Afterglow Maps", primaryOne, AlbumType.ALBUM);
        album.setReleaseYear(2025);
        album.setReleaseDate(LocalDate.of(2025, 4, 10));
        album.setArtworkUrl("https://cdn.example/afterglow.jpg");
        ReflectionTestUtils.setField(album, "id", 201L);

        Genre synth = new Genre("synth-pop", "Synth Pop", null);
        Genre night = new Genre("night-drive", "Night Drive", "Late city electronics");
        ReflectionTestUtils.setField(synth, "id", 301L);
        ReflectionTestUtils.setField(night, "id", 302L);

        Song song = new Song("glass-harbor", "Glass Harbor", album, 214);
        song.setTrackNumber(2);
        song.setExplicitContent(true);
        song.setPlayCount(4200L);
        song.setReleaseDate(LocalDate.of(2025, 4, 10));
        ReflectionTestUtils.setField(song, "id", 401L);

        // Add credits out of order to verify sorting by displayOrder ASC
        song.addArtistCredit(featured, CreditRole.FEATURED, 3);
        song.addArtistCredit(primaryTwo, CreditRole.PRIMARY, 2);
        song.addArtistCredit(primaryOne, CreditRole.PRIMARY, 1);
        song.getGenres().add(synth);
        song.getGenres().add(night);

        SongSummaryDto summary = mapper.toSongSummaryDto(song);
        assertThat(summary.id()).isEqualTo("glass-harbor");
        assertThat(summary.artistId()).isEqualTo("nova-ell");
        assertThat(summary.artistName()).isEqualTo("Nova Ell, Low Circuit feat. Maren Voss");
        assertThat(summary.artists())
                .extracting(ArtistCreditDto::id, ArtistCreditDto::role, ArtistCreditDto::displayOrder)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("nova-ell", CreditRole.PRIMARY, 1),
                        org.assertj.core.groups.Tuple.tuple("low-circuit", CreditRole.PRIMARY, 2),
                        org.assertj.core.groups.Tuple.tuple("maren-voss", CreditRole.FEATURED, 3)
                );
        assertThat(summary.albumId()).isEqualTo("afterglow-maps");
        assertThat(summary.albumTitle()).isEqualTo("Afterglow Maps");
        assertThat(summary.coverSeed()).isEqualTo("afterglow-maps");
        assertThat(summary.artworkUrl()).isEqualTo("https://cdn.example/afterglow.jpg");
        assertThat(summary.genres()).extracting(GenreDto::id).containsExactly("night-drive", "synth-pop");
        assertThat(summary.genreId()).isEqualTo("night-drive");
        assertThat(summary.genreName()).isEqualTo("Night Drive");
        assertThat(summary.playCount()).isEqualTo(4200L);

        SongCardDto card = mapper.toSongCardDto(song);
        assertThat(card.id()).isEqualTo("glass-harbor");
        assertThat(card.artistName()).isEqualTo("Nova Ell, Low Circuit feat. Maren Voss");
        assertThat(card.genres()).hasSize(2);
    }

    @Test
    void mapsStandaloneSingleWithNullableAlbumAndNullableOptionalFields() {
        Artist artist = new Artist("kite-district", "Kite District", null, false);
        ReflectionTestUtils.setField(artist, "id", 11L);

        Song single = new Song("midnight-signal", "Midnight Signal", null, 198);
        single.setArtworkUrl(null);
        single.setReleaseDate(null);
        single.setTrackNumber(null);
        ReflectionTestUtils.setField(single, "id", 55L);
        single.addArtistCredit(artist, CreditRole.PRIMARY, 1);

        SongSummaryDto summary = mapper.toSongSummaryDto(single);
        assertThat(summary.id()).isEqualTo("midnight-signal");
        assertThat(summary.albumId()).isNull();
        assertThat(summary.albumTitle()).isEqualTo("Single");
        assertThat(summary.coverSeed()).isEqualTo("midnight-signal");
        assertThat(summary.artworkUrl()).isNull();
        assertThat(summary.trackNumber()).isNull();
        assertThat(summary.genres()).isEmpty();
        assertThat(summary.genreId()).isNull();
        assertThat(summary.genreName()).isEqualTo("Music");

        SongCardDto card = mapper.toSongCardDto(single);
        assertThat(card.albumId()).isNull();
        assertThat(card.albumTitle()).isEqualTo("Single");
        assertThat(card.coverSeed()).isEqualTo("midnight-signal");
    }

    @Test
    void mapsAlbumArtistPlaylistDetailsAndSearchResponsesCleanly() {
        Artist artist = new Artist("halo-june", "Halo June", null, true);
        ReflectionTestUtils.setField(artist, "id", 7L);

        Album album = new Album("static-garden", "Static Garden", artist, AlbumType.EP);
        ReflectionTestUtils.setField(album, "id", 8L);

        Song s1 = new Song("song-one", "First Light", album, 180);
        s1.setTrackNumber(1);
        Song s2 = new Song("song-two", "Second Light", album, 200);
        s2.setTrackNumber(2);

        AlbumDetailDto albumDetail = mapper.toAlbumDetailDto(album, List.of(s1, s2));
        assertThat(albumDetail.album().id()).isEqualTo("static-garden");
        assertThat(albumDetail.album().artistId()).isEqualTo("halo-june");
        assertThat(albumDetail.album().artistName()).isEqualTo("Halo June");
        assertThat(albumDetail.album().trackCount()).isEqualTo(2);
        assertThat(albumDetail.artist().id()).isEqualTo("halo-june");
        assertThat(albumDetail.tracks()).hasSize(2);

        ArtistDetailDto artistDetail = mapper.toArtistDetailDto(artist, List.of(s1), List.of(album), List.of());
        assertThat(artistDetail.artist().id()).isEqualTo("halo-june");
        assertThat(artistDetail.tracks()).hasSize(1);
        assertThat(artistDetail.albums()).hasSize(1);
        assertThat(artistDetail.related()).isEmpty();

        User owner = new User("curated@zolo.app", "curator", "hash", "Curator");
        Playlist playlist = new Playlist();
        playlist.setPublicId("violet-hour");
        playlist.setOwner(owner);
        playlist.setName("Violet Hour");
        playlist.setPublic(true);
        playlist.getSongs().add(new PlaylistSong(playlist, s2, 2));
        playlist.getSongs().add(new PlaylistSong(playlist, s1, 1));

        PlaylistSummaryDto playlistDto = mapper.toPlaylistSummaryDto(playlist);
        assertThat(playlistDto.id()).isEqualTo("violet-hour");
        assertThat(playlistDto.songIds()).containsExactly("song-one", "song-two");
        assertThat(playlistDto.tracks()).extracting(SongSummaryDto::id).containsExactly("song-one", "song-two");

        CatalogSearchResponseDto searchDto = mapper.toSearchResponseDto(
                List.of(s1),
                List.of(album),
                List.of(artist),
                List.of(playlist),
                List.of()
        );
        assertThat(searchDto.songs()).hasSize(1);
        assertThat(searchDto.albums()).hasSize(1);
        assertThat(searchDto.artists()).hasSize(1);
        assertThat(searchDto.playlists()).hasSize(1);
        assertThat(searchDto.genres()).isEmpty();
    }

    @Test
    void publicCatalogDtosNeverExposeInternalDatabaseLongIds() {
        List<Class<?>> dtoClasses = List.of(
                ArtistCreditDto.class,
                SongSummaryDto.class,
                SongCardDto.class,
                ArtistDto.class,
                ArtistDetailDto.class,
                AlbumDto.class,
                AlbumDetailDto.class,
                GenreDto.class,
                PlaylistSummaryDto.class,
                CatalogOverviewDto.class,
                CatalogSearchResponseDto.class
        );

        for (Class<?> dtoClass : dtoClasses) {
            assertThat(dtoClass.isRecord()).isTrue();
            for (RecordComponent component : dtoClass.getRecordComponents()) {
                if ("id".equals(component.getName())) {
                    assertThat(component.getType()).isEqualTo(String.class);
                }
            }
        }
    }
}
