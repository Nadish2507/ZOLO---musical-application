package com.zolo.config;

import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Playlist;
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.AlbumType;
import com.zolo.entity.enums.CreditRole;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.PlaylistSongRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotent development-only catalogue seeder populated when MySQL catalogue tables are empty.
 * Contains original non-commercial development/demo metadata only.
 */
@Component
@Profile("dev")
public class CatalogDevSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CatalogDevSeeder.class);

    private final GenreRepository genreRepository;
    private final ArtistRepository artistRepository;
    private final AlbumRepository albumRepository;
    private final SongRepository songRepository;
    private final PlaylistRepository playlistRepository;
    private final PlaylistSongRepository playlistSongRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public CatalogDevSeeder(
            GenreRepository genreRepository,
            ArtistRepository artistRepository,
            AlbumRepository albumRepository,
            SongRepository songRepository,
            PlaylistRepository playlistRepository,
            PlaylistSongRepository playlistSongRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.genreRepository = genreRepository;
        this.artistRepository = artistRepository;
        this.albumRepository = albumRepository;
        this.songRepository = songRepository;
        this.playlistRepository = playlistRepository;
        this.playlistSongRepository = playlistSongRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (artistRepository.count() > 0
                || albumRepository.count() > 0
                || songRepository.count() > 0
                || genreRepository.count() > 0) {
            return;
        }

        Instant seededAt = Instant.now();

        Genre nightDrive = genreRepository.save(new Genre(
                "night-drive",
                "Night Drive",
                "Demo genre: late electronics and wide stereo nights."
        ));
        Genre velvetHouse = genreRepository.save(new Genre(
                "velvet-house",
                "Velvet House",
                "Demo genre: deep pulse, low light, and long mixes."
        ));
        Genre aerialPop = genreRepository.save(new Genre(
                "aerial-pop",
                "Aerial Pop",
                "Demo genre: bright hooks with air around the vocal."
        ));
        Genre analogSoul = genreRepository.save(new Genre(
                "analog-soul",
                "Analog Soul",
                "Demo genre: warm tape, close voices, and unhurried drums."
        ));
        Genre neonChoir = genreRepository.save(new Genre(
                "neon-choir",
                "Neon Choir",
                "Demo genre: stacked harmonies and glowing synths."
        ));
        Genre quietJazz = genreRepository.save(new Genre(
                "quiet-jazz",
                "Quiet Jazz",
                "Demo genre: soft keys, brushed rhythm, and room tone."
        ));

        Artist novaEll = saveArtist("nova-ell", "Nova Ell",
                "Development sample artist: night-drive electronics from the city edge.", true, seededAt);
        Artist kiteDistrict = saveArtist("kite-district", "Kite District",
                "Development sample artist: aerial pop duo built on paper textures and open chords.", true, seededAt);
        Artist marenVoss = saveArtist("maren-voss", "Maren Voss",
                "Development sample artist: close-mic analog-soul vocalist.", false, seededAt);
        Artist lowCircuit = saveArtist("low-circuit", "Low Circuit",
                "Development sample artist: instrumental studio pieces and room tone.", true, seededAt);
        Artist haloJune = saveArtist("halo-june", "Halo June",
                "Development sample artist: soft vocal hooks and wide synth choruses.", false, seededAt);
        Artist violetRoom = saveArtist("violet-room", "The Violet Room",
                "Development sample artist: late-night ensemble arrangements.", true, seededAt);
        Artist sableKids = saveArtist("sable-kids", "Sable Kids",
                "Development sample artist: club-adjacent melodic productions.", false, seededAt);
        Artist northAnnex = saveArtist("north-annex", "North Annex",
                "Development sample artist: cold-weather electronics.", true, seededAt);

        Album afterglowMaps = saveAlbum("afterglow-maps", "Afterglow Maps", novaEll, AlbumType.ALBUM,
                2025, LocalDate.of(2025, 3, 14),
                "Demo album: five routes through a city that appears after midnight.", seededAt);
        Album paperSatellites = saveAlbum("paper-satellites", "Paper Satellites", kiteDistrict, AlbumType.ALBUM,
                2024, LocalDate.of(2024, 9, 20),
                "Demo album: folded melodies and long views from a high window.", seededAt);
        Album softVoltage = saveAlbum("soft-voltage", "Soft Voltage", marenVoss, AlbumType.EP,
                2025, LocalDate.of(2025, 1, 24),
                "Demo EP: analog-soul tracks recorded after hours.", seededAt);
        Album roomTone = saveAlbum("room-tone", "Room Tone", lowCircuit, AlbumType.ALBUM,
                2023, LocalDate.of(2023, 11, 8),
                "Demo album: quiet jazz shapes built from cables, keys, and air.", seededAt);
        Album northWindows = saveAlbum("north-windows", "North Windows", northAnnex, AlbumType.ALBUM,
                2024, LocalDate.of(2024, 6, 12),
                "Demo album: winter light, distant traffic, and steady low end.", seededAt);
        Album lanternClub = saveAlbum("lantern-club", "Lantern Club", violetRoom, AlbumType.ALBUM,
                2022, LocalDate.of(2022, 10, 28),
                "Demo album: last-call harmonies for closing hours.", seededAt);
        Album staticGarden = saveAlbum("static-garden", "Static Garden", sableKids, AlbumType.EP,
                2025, LocalDate.of(2025, 2, 7),
                "Demo EP: velvet-house sketches grown in a small studio.", seededAt);
        Album juneLetters = saveAlbum("june-letters", "June Letters", haloJune, AlbumType.SINGLE,
                2025, LocalDate.of(2025, 5, 2),
                "Demo release: one letter, one chorus, sent late.", seededAt);

        Song glassHarbor = saveSong("glass-harbor", "Glass Harbor", afterglowMaps, 1, 214, false,
                LocalDate.of(2025, 3, 14), 1850L, seededAt, List.of(nightDrive),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1)));
        Song violetMeridian = saveSong("violet-meridian", "Violet Meridian", afterglowMaps, 2, 198, false,
                LocalDate.of(2025, 3, 14), 1420L, seededAt, List.of(nightDrive, neonChoir),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1)));
        Song lowAltitude = saveSong("low-altitude", "Low Altitude", afterglowMaps, 3, 241, false,
                LocalDate.of(2025, 3, 14), 980L, seededAt, List.of(aerialPop),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1)));
        saveSong("city-in-minor", "City in Minor", afterglowMaps, 4, 186, false,
                LocalDate.of(2025, 3, 14), 760L, seededAt, List.of(nightDrive),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1)));
        Song afterLastTrain = saveSong("after-the-last-train", "After the Last Train", afterglowMaps, 5, 267, false,
                LocalDate.of(2025, 3, 14), 1310L, seededAt, List.of(neonChoir, nightDrive),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1), new CreditSpec(haloJune, CreditRole.FEATURED, 2)));

        Song paperSatSong = saveSong("paper-satellites", "Paper Satellites", paperSatellites, 1, 203, false,
                LocalDate.of(2024, 9, 20), 1120L, seededAt, List.of(aerialPop),
                List.of(new CreditSpec(kiteDistrict, CreditRole.PRIMARY, 1)));
        Song foldedLight = saveSong("folded-light", "Folded Light", paperSatellites, 2, 221, false,
                LocalDate.of(2024, 9, 20), 990L, seededAt, List.of(aerialPop),
                List.of(new CreditSpec(kiteDistrict, CreditRole.PRIMARY, 1)));
        Song kiteSeason = saveSong("kite-season", "Kite Season", paperSatellites, 3, 194, false,
                LocalDate.of(2024, 9, 20), 1610L, seededAt, List.of(aerialPop, velvetHouse),
                List.of(new CreditSpec(kiteDistrict, CreditRole.PRIMARY, 1), new CreditSpec(sableKids, CreditRole.FEATURED, 2)));
        Song quietTerminal = saveSong("quiet-terminal", "Quiet Terminal", paperSatellites, 4, 252, false,
                LocalDate.of(2024, 9, 20), 870L, seededAt, List.of(nightDrive),
                List.of(new CreditSpec(kiteDistrict, CreditRole.PRIMARY, 1)));

        Song softVoltageSong = saveSong("soft-voltage", "Soft Voltage", softVoltage, 1, 178, false,
                LocalDate.of(2025, 1, 24), 1490L, seededAt, List.of(analogSoul),
                List.of(new CreditSpec(marenVoss, CreditRole.PRIMARY, 1)));
        saveSong("maren-after-midnight", "Maren, After Midnight", softVoltage, 2, 231, false,
                LocalDate.of(2025, 1, 24), 810L, seededAt, List.of(analogSoul),
                List.of(new CreditSpec(marenVoss, CreditRole.PRIMARY, 1)));

        Song roomToneSong = saveSong("room-tone", "Room Tone", roomTone, 1, 244, false,
                LocalDate.of(2023, 11, 8), 1240L, seededAt, List.of(quietJazz),
                List.of(new CreditSpec(lowCircuit, CreditRole.PRIMARY, 1)));
        Song cableHymn = saveSong("cable-hymn", "Cable Hymn", roomTone, 2, 219, false,
                LocalDate.of(2023, 11, 8), 690L, seededAt, List.of(quietJazz),
                List.of(new CreditSpec(lowCircuit, CreditRole.PRIMARY, 1)));
        Song sublevel = saveSong("sublevel", "Sublevel", roomTone, 3, 208, false,
                LocalDate.of(2023, 11, 8), 910L, seededAt, List.of(velvetHouse, quietJazz),
                List.of(new CreditSpec(lowCircuit, CreditRole.PRIMARY, 1), new CreditSpec(violetRoom, CreditRole.FEATURED, 2)));

        Song northWindowsSong = saveSong("north-windows", "North Windows", northWindows, 1, 236, false,
                LocalDate.of(2024, 6, 12), 1080L, seededAt, List.of(nightDrive),
                List.of(new CreditSpec(northAnnex, CreditRole.PRIMARY, 1)));
        Song annexLights = saveSong("annex-lights", "Annex Lights", northWindows, 2, 254, false,
                LocalDate.of(2024, 6, 12), 1370L, seededAt, List.of(velvetHouse),
                List.of(new CreditSpec(northAnnex, CreditRole.PRIMARY, 1)));

        Song lanternClubSong = saveSong("lantern-club", "Lantern Club", lanternClub, 1, 247, false,
                LocalDate.of(2022, 10, 28), 1530L, seededAt, List.of(neonChoir),
                List.of(new CreditSpec(violetRoom, CreditRole.PRIMARY, 1)));
        Song closingHour = saveSong("closing-hour", "Closing Hour", lanternClub, 2, 273, false,
                LocalDate.of(2022, 10, 28), 1160L, seededAt, List.of(neonChoir),
                List.of(new CreditSpec(violetRoom, CreditRole.PRIMARY, 1), new CreditSpec(novaEll, CreditRole.FEATURED, 2)));

        Song nightSchool = saveSong("night-school", "Night School", staticGarden, 1, 205, false,
                LocalDate.of(2025, 2, 7), 1210L, seededAt, List.of(velvetHouse),
                List.of(new CreditSpec(sableKids, CreditRole.PRIMARY, 1)));
        Song windowSeat = saveSong("window-seat", "Window Seat", juneLetters, 1, 196, false,
                LocalDate.of(2025, 5, 2), 1740L, seededAt, List.of(aerialPop, neonChoir),
                List.of(new CreditSpec(haloJune, CreditRole.PRIMARY, 1), new CreditSpec(kiteDistrict, CreditRole.FEATURED, 2)));

        // Standalone singles (album == null) exercising nullable album schema & fallback coverSeed
        Song midnightSignal = saveSong("midnight-signal", "Midnight Signal", null, null, 192, false,
                LocalDate.of(2025, 6, 1), 1660L, seededAt, List.of(nightDrive, analogSoul),
                List.of(new CreditSpec(novaEll, CreditRole.PRIMARY, 1), new CreditSpec(marenVoss, CreditRole.FEATURED, 2)));
        saveSong("velvet-echo", "Velvet Echo", null, null, 211, false,
                LocalDate.of(2025, 6, 10), 1040L, seededAt, List.of(velvetHouse),
                List.of(new CreditSpec(sableKids, CreditRole.PRIMARY, 1)));

        User curator = resolveSystemCurator();
        savePlaylist("violet-hour", "Violet Hour",
                "Demo curated playlist: public sequence for the last light of the day.", true, curator,
                List.of(glassHarbor, violetMeridian, lanternClubSong, windowSeat));
        savePlaylist("late-platform", "Late Platform",
                "Demo curated playlist: public night songs for stations and long walks.", true, curator,
                List.of(quietTerminal, roomToneSong, annexLights, afterLastTrain, midnightSignal));
        savePlaylist("first-light", "First Light",
                "Demo curated playlist: public morning tracks with gentle gain.", true, curator,
                List.of(softVoltageSong, kiteSeason, northWindowsSong, foldedLight, closingHour, nightSchool));
        savePlaylist("focus-low", "Focus Low",
                "Demo private playlist: excluded from public discovery API.", false, curator,
                List.of(cableHymn, sublevel, lowAltitude, paperSatSong));

        log.info("Seeded ZOLO development demo catalogue cleanly.");
    }

    private Artist saveArtist(String publicId, String name, String bio, boolean verified, Instant now) {
        Artist artist = new Artist(publicId, name, bio, verified);
        artist.setReleaseStatus(ReleaseStatus.PUBLISHED);
        artist.setPublishedAt(now);
        return artistRepository.save(artist);
    }

    private Album saveAlbum(
            String publicId,
            String title,
            Artist primaryArtist,
            AlbumType type,
            int releaseYear,
            LocalDate releaseDate,
            String description,
            Instant now
    ) {
        Album album = new Album(publicId, title, primaryArtist, type);
        album.setReleaseYear(releaseYear);
        album.setReleaseDate(releaseDate);
        album.setDescription(description);
        album.setReleaseStatus(ReleaseStatus.PUBLISHED);
        album.setPublishedAt(now);
        return albumRepository.save(album);
    }

    private Song saveSong(
            String publicId,
            String title,
            Album album,
            Integer trackNumber,
            int durationSeconds,
            boolean explicitContent,
            LocalDate releaseDate,
            long playCount,
            Instant now,
            List<Genre> genres,
            List<CreditSpec> credits
    ) {
        Song song = new Song(publicId, title, album, durationSeconds);
        song.setTrackNumber(trackNumber);
        song.setExplicitContent(explicitContent);
        song.setAudioStorageKey("demo/catalog/" + publicId + ".json");
        song.setReleaseDate(releaseDate);
        song.setPlayCount(playCount);
        song.setReleaseStatus(ReleaseStatus.PUBLISHED);
        song.setPublishedAt(now);
        song.getGenres().addAll(genres);
        song = songRepository.save(song);
        for (CreditSpec credit : credits) {
            song.addArtistCredit(credit.artist(), credit.role(), credit.displayOrder());
        }
        return songRepository.save(song);
    }

    private void savePlaylist(
            String publicId,
            String name,
            String description,
            boolean isPublic,
            User owner,
            List<Song> songs
    ) {
        Playlist playlist = new Playlist();
        playlist.setPublicId(publicId);
        playlist.setOwner(owner);
        playlist.setName(name);
        playlist.setDescription(description);
        playlist.setPublic(isPublic);
        playlist = playlistRepository.save(playlist);
        for (int i = 0; i < songs.size(); i++) {
            playlistSongRepository.save(new PlaylistSong(playlist, songs.get(i), i + 1));
        }
    }

    private User resolveSystemCurator() {
        return userRepository.findByEmailIgnoreCase("catalog-curator@zolo.local")
                .orElseGet(() -> {
                    User systemUser = new User(
                            "catalog-curator@zolo.local",
                            "zolo_curator",
                            passwordEncoder.encode("disabled-" + UUID.randomUUID()),
                            "ZOLO Editorial"
                    );
                    systemUser.setEnabled(false);
                    return userRepository.save(systemUser);
                });
    }

    private record CreditSpec(Artist artist, CreditRole role, int displayOrder) {
    }
}
