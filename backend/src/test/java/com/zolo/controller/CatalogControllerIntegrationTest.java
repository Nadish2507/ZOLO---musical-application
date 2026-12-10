package com.zolo.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.zolo.entity.Album;
import com.zolo.entity.Artist;
import com.zolo.entity.Genre;
import com.zolo.entity.Playlist;
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.Role;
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
import com.zolo.repository.RoleRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.security.JwtService;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CatalogControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ArtistRepository artistRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private AlbumRepository albumRepository;

    @Autowired
    private SongRepository songRepository;

    @Autowired
    private PlaylistRepository playlistRepository;

    @Autowired
    private PlaylistSongRepository playlistSongRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private String suffix;
    private Artist pubArtistLead;
    private Artist pubArtistFeat;
    private Artist pubArtistSharedGenre;
    private Artist draftArtist;
    private Genre synthGenre;
    private Genre ambientGenre;
    private Album pubAlbum;
    private Album draftAlbum;
    private Song pubSongOne;
    private Song pubSongTwo;
    private Song pubStandaloneSingle;
    private Song pubSharedGenreSong;
    private Song draftSong;
    private Playlist publicPlaylist;
    private Playlist privatePlaylist;

    @BeforeEach
    void seedFixture() {
        suffix = UUID.randomUUID().toString().substring(0, 8);
        Instant now = Instant.now();

        synthGenre = genreRepository.saveAndFlush(new Genre("g-synth-" + suffix, "Synthwave " + suffix, "Retro glow"));
        ambientGenre = genreRepository.saveAndFlush(new Genre("g-amb-" + suffix, "Ambient " + suffix, "Wide horizon"));

        pubArtistLead = new Artist("art-lead-" + suffix, "Nova Ell " + suffix, "Lead artist", true);
        pubArtistLead.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubArtistLead.setPublishedAt(now);
        pubArtistLead = artistRepository.saveAndFlush(pubArtistLead);

        pubArtistFeat = new Artist("art-feat-" + suffix, "Maren Voss " + suffix, "Featured vocalist", false);
        pubArtistFeat.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubArtistFeat.setPublishedAt(now);
        pubArtistFeat = artistRepository.saveAndFlush(pubArtistFeat);

        pubArtistSharedGenre = new Artist("art-shared-" + suffix, "Low Circuit " + suffix, "Shared genre peer", true);
        pubArtistSharedGenre.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubArtistSharedGenre.setPublishedAt(now);
        pubArtistSharedGenre = artistRepository.saveAndFlush(pubArtistSharedGenre);

        draftArtist = new Artist("art-draft-" + suffix, "Hidden Artist " + suffix, "Draft bio", false);
        draftArtist.setReleaseStatus(ReleaseStatus.DRAFT);
        draftArtist = artistRepository.saveAndFlush(draftArtist);

        pubAlbum = new Album("alb-pub-" + suffix, "Afterglow " + suffix, pubArtistLead, AlbumType.ALBUM);
        pubAlbum.setReleaseYear(2025);
        pubAlbum.setReleaseDate(LocalDate.of(2025, 4, 1));
        pubAlbum.setDescription("Published album");
        pubAlbum.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubAlbum.setPublishedAt(now);
        pubAlbum = albumRepository.saveAndFlush(pubAlbum);

        draftAlbum = new Album("alb-draft-" + suffix, "Unreleased Vault " + suffix, pubArtistLead, AlbumType.EP);
        draftAlbum.setReleaseYear(2026);
        draftAlbum.setReleaseStatus(ReleaseStatus.DRAFT);
        draftAlbum = albumRepository.saveAndFlush(draftAlbum);

        // Published song 2 saved before song 1 to test trackNumber ordering
        pubSongTwo = new Song("song-two-" + suffix, "Neon Skyline " + suffix, pubAlbum, 210);
        pubSongTwo.setTrackNumber(2);
        pubSongTwo.setReleaseDate(LocalDate.of(2025, 4, 1));
        pubSongTwo.setPlayCount(900L);
        pubSongTwo.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubSongTwo.setPublishedAt(now.minusSeconds(10));
        pubSongTwo.getGenres().addAll(List.of(synthGenre, ambientGenre));
        pubSongTwo = songRepository.saveAndFlush(pubSongTwo);
        pubSongTwo.addArtistCredit(pubArtistFeat, CreditRole.FEATURED, 2);
        pubSongTwo.addArtistCredit(pubArtistLead, CreditRole.PRIMARY, 1);
        pubSongTwo = songRepository.saveAndFlush(pubSongTwo);

        pubSongOne = new Song("song-one-" + suffix, "Harbor Glow " + suffix, pubAlbum, 185);
        pubSongOne.setTrackNumber(1);
        pubSongOne.setReleaseDate(LocalDate.of(2025, 4, 1));
        pubSongOne.setPlayCount(0L);
        pubSongOne.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubSongOne.setPublishedAt(now);
        pubSongOne.getGenres().add(synthGenre);
        pubSongOne = songRepository.saveAndFlush(pubSongOne);
        pubSongOne.addArtistCredit(pubArtistLead, CreditRole.PRIMARY, 1);
        pubSongOne = songRepository.saveAndFlush(pubSongOne);

        pubStandaloneSingle = new Song("song-sgl-" + suffix, "Solo Drift " + suffix, null, 195);
        pubStandaloneSingle.setReleaseDate(LocalDate.of(2025, 5, 10));
        pubStandaloneSingle.setPlayCount(0L);
        pubStandaloneSingle.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubStandaloneSingle.setPublishedAt(now.plusSeconds(10));
        pubStandaloneSingle.getGenres().add(ambientGenre);
        pubStandaloneSingle = songRepository.saveAndFlush(pubStandaloneSingle);
        pubStandaloneSingle.addArtistCredit(pubArtistLead, CreditRole.PRIMARY, 1);
        pubStandaloneSingle = songRepository.saveAndFlush(pubStandaloneSingle);

        pubSharedGenreSong = new Song("song-peer-" + suffix, "Cable Echo " + suffix, null, 200);
        pubSharedGenreSong.setReleaseDate(LocalDate.of(2025, 2, 1));
        pubSharedGenreSong.setPlayCount(300L);
        pubSharedGenreSong.setReleaseStatus(ReleaseStatus.PUBLISHED);
        pubSharedGenreSong.setPublishedAt(now.minusSeconds(20));
        pubSharedGenreSong.getGenres().add(synthGenre);
        pubSharedGenreSong = songRepository.saveAndFlush(pubSharedGenreSong);
        pubSharedGenreSong.addArtistCredit(pubArtistSharedGenre, CreditRole.PRIMARY, 1);
        pubSharedGenreSong = songRepository.saveAndFlush(pubSharedGenreSong);

        draftSong = new Song("song-draft-" + suffix, "Secret Track " + suffix, pubAlbum, 222);
        draftSong.setTrackNumber(3);
        draftSong.setPlayCount(99999L);
        draftSong.setReleaseStatus(ReleaseStatus.DRAFT);
        draftSong.getGenres().add(synthGenre);
        draftSong = songRepository.saveAndFlush(draftSong);
        draftSong.addArtistCredit(pubArtistLead, CreditRole.PRIMARY, 1);
        draftSong = songRepository.saveAndFlush(draftSong);

        User owner = userRepository.saveAndFlush(
                new User("cur-" + suffix + "@zolo.app", "cur_" + suffix, "hash", "Curator")
        );

        publicPlaylist = new Playlist();
        publicPlaylist.setPublicId("pl-pub-" + suffix);
        publicPlaylist.setOwner(owner);
        publicPlaylist.setName("Midnight Pulse " + suffix);
        publicPlaylist.setDescription("Curated public night set");
        publicPlaylist.setPublic(true);
        publicPlaylist = playlistRepository.saveAndFlush(publicPlaylist);
        playlistSongRepository.saveAndFlush(new PlaylistSong(publicPlaylist, pubSongTwo, 2));
        playlistSongRepository.saveAndFlush(new PlaylistSong(publicPlaylist, pubSongOne, 1));
        playlistSongRepository.saveAndFlush(new PlaylistSong(publicPlaylist, draftSong, 3));

        privatePlaylist = new Playlist();
        privatePlaylist.setPublicId("pl-priv-" + suffix);
        privatePlaylist.setOwner(owner);
        privatePlaylist.setName("Private Notes " + suffix);
        privatePlaylist.setDescription("Not public");
        privatePlaylist.setPublic(false);
        privatePlaylist = playlistRepository.saveAndFlush(privatePlaylist);
        playlistSongRepository.saveAndFlush(new PlaylistSong(privatePlaylist, pubSongOne, 1));
    }

    @Test
    void listsPublishedSongsWithPaginationMaxSizeLimitAndGenreFiltering() throws Exception {
        mockMvc.perform(get("/api/songs").param("page", "0").param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(pubSongOne.getPublicId())))
                .andExpect(jsonPath("$[*].id", hasItem(pubStandaloneSingle.getPublicId())))
                .andExpect(jsonPath("$[*].id", not(hasItem(draftSong.getPublicId()))));

        mockMvc.perform(get("/api/songs").param("page", "0").param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/songs").param("genre", synthGenre.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", containsInAnyOrder(
                        pubSongTwo.getPublicId(),
                        pubSongOne.getPublicId(),
                        pubSharedGenreSong.getPublicId()
                )));

        mockMvc.perform(get("/api/songs").param("page", "0").param("size", "51"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/songs").param("page", "-1").param("size", "10"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ordersTrendingByPlayCountDescWithReleaseDateFallbackAndExcludesDrafts() throws Exception {
        mockMvc.perform(get("/api/songs/trending").param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", contains(
                        pubSongTwo.getPublicId(),
                        pubSharedGenreSong.getPublicId(),
                        pubStandaloneSingle.getPublicId(),
                        pubSongOne.getPublicId()
                )));
    }

    @Test
    void returnsSongDetailsWithOrderedCreditsMultiGenreAndStandaloneSingles() throws Exception {
        mockMvc.perform(get("/api/songs/{publicId}", pubSongTwo.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(pubSongTwo.getPublicId()))
                .andExpect(jsonPath("$.artistId").value(pubArtistLead.getPublicId()))
                .andExpect(jsonPath("$.artistName").value("Nova Ell " + suffix + " feat. Maren Voss " + suffix))
                .andExpect(jsonPath("$.artists", hasSize(2)))
                .andExpect(jsonPath("$.artists[0].id").value(pubArtistLead.getPublicId()))
                .andExpect(jsonPath("$.artists[0].role").value("PRIMARY"))
                .andExpect(jsonPath("$.artists[1].id").value(pubArtistFeat.getPublicId()))
                .andExpect(jsonPath("$.artists[1].role").value("FEATURED"))
                .andExpect(jsonPath("$.genres[*].id", containsInAnyOrder(
                        ambientGenre.getPublicId(),
                        synthGenre.getPublicId()
                )));

        mockMvc.perform(get("/api/songs/{publicId}", pubStandaloneSingle.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(pubStandaloneSingle.getPublicId()))
                .andExpect(jsonPath("$.albumId", nullValue()))
                .andExpect(jsonPath("$.albumTitle").value("Single"))
                .andExpect(jsonPath("$.coverSeed").value(pubStandaloneSingle.getPublicId()));
    }

    @Test
    void returnsAlbumsOrderedTracklistArtistDetailsAndRelatedArtists() throws Exception {
        mockMvc.perform(get("/api/albums").param("sort", "release"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(pubAlbum.getPublicId())))
                .andExpect(jsonPath("$[*].id", not(hasItem(draftAlbum.getPublicId()))));

        mockMvc.perform(get("/api/albums/{publicId}", pubAlbum.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.album.id").value(pubAlbum.getPublicId()))
                .andExpect(jsonPath("$.album.trackCount").value(2))
                .andExpect(jsonPath("$.artist.id").value(pubArtistLead.getPublicId()))
                .andExpect(jsonPath("$.tracks[*].id", contains(
                        pubSongOne.getPublicId(),
                        pubSongTwo.getPublicId()
                )));

        mockMvc.perform(get("/api/artists"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(pubArtistLead.getPublicId())))
                .andExpect(jsonPath("$[*].id", not(hasItem(draftArtist.getPublicId()))));

        mockMvc.perform(get("/api/artists/{publicId}", pubArtistLead.getPublicId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artist.id").value(pubArtistLead.getPublicId()))
                .andExpect(jsonPath("$.albums[0].id").value(pubAlbum.getPublicId()))
                .andExpect(jsonPath("$.albums[0].trackCount").value(2))
                .andExpect(jsonPath("$.tracks[*].id", hasItem(pubStandaloneSingle.getPublicId())))
                .andExpect(jsonPath("$.tracks[*].id", not(hasItem(draftSong.getPublicId()))))
                .andExpect(jsonPath("$.related[*].id", hasItem(pubArtistFeat.getPublicId())))
                .andExpect(jsonPath("$.related[*].id", hasItem(pubArtistSharedGenre.getPublicId())))
                .andExpect(jsonPath("$.related[*].id", not(hasItem(draftArtist.getPublicId()))));
    }

    @Test
    void returnsGenresPublicPlaylistsGroupedSearchAndOverviewWithoutExposingDrafts() throws Exception {
        mockMvc.perform(get("/api/genres"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id=='" + synthGenre.getPublicId() + "')].trackCount", contains(3)));

        mockMvc.perform(get("/api/playlists/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(publicPlaylist.getPublicId())))
                .andExpect(jsonPath("$[*].id", not(hasItem(privatePlaylist.getPublicId()))))
                .andExpect(jsonPath("$[0].songIds", contains(
                        pubSongOne.getPublicId(),
                        pubSongTwo.getPublicId()
                )));

        mockMvc.perform(get("/api/search").param("q", suffix.toUpperCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.songs[*].id", not(hasItem(draftSong.getPublicId()))))
                .andExpect(jsonPath("$.songs[*].id", hasItem(pubSongOne.getPublicId())))
                .andExpect(jsonPath("$.albums[*].id", contains(pubAlbum.getPublicId())))
                .andExpect(jsonPath("$.artists[*].id", not(hasItem(draftArtist.getPublicId()))))
                .andExpect(jsonPath("$.playlists[*].id", contains(publicPlaylist.getPublicId())))
                .andExpect(jsonPath("$.genres[*].id", hasItem(synthGenre.getPublicId())));

        mockMvc.perform(get("/api/catalog/overview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.counts.songCount").value(4))
                .andExpect(jsonPath("$.counts.albumCount").value(1))
                .andExpect(jsonPath("$.counts.artistCount").value(3))
                .andExpect(jsonPath("$.counts.playlistCount").value(1))
                .andExpect(jsonPath("$.counts.genreCount").value(2))
                .andExpect(jsonPath("$.trendingSongs", hasSize(4)))
                .andExpect(jsonPath("$.recommendedPlaylists[0].id").value(publicPlaylist.getPublicId()));
    }

    @Test
    void returnsNotFoundForUnknownOrUnpublishedIdsAndPreservesAuthBoundaries() throws Exception {
        mockMvc.perform(get("/api/songs/{id}", draftSong.getPublicId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/songs/{id}", "missing-song")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/albums/{id}", draftAlbum.getPublicId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/albums/{id}", "missing-album")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/artists/{id}", draftArtist.getPublicId())).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/artists/{id}", "missing-artist")).andExpect(status().isNotFound());

        mockMvc.perform(post("/api/songs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());

        Role userRole = roleRepository.findByName(Role.ROLE_USER).orElseThrow();
        User standardUser = new User("std-" + suffix + "@zolo.app", "std_" + suffix,
                passwordEncoder.encode("SecretPass123"), "Standard User");
        standardUser.getRoles().add(userRole);
        standardUser = userRepository.saveAndFlush(standardUser);
        String userToken = jwtService.generateAccessToken(standardUser);

        mockMvc.perform(get("/api/admin/health")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden());
    }
}
