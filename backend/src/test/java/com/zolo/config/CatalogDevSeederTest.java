package com.zolo.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.zolo.entity.Song;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.PlaylistSongRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CatalogDevSeederTest {

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private ArtistRepository artistRepository;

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
    private PasswordEncoder passwordEncoder;

    @Test
    void seedsSampleCatalogueOnceAndRemainsIdempotentOnSubsequentRuns() {
        CatalogDevSeeder seeder = new CatalogDevSeeder(
                genreRepository,
                artistRepository,
                albumRepository,
                songRepository,
                playlistRepository,
                playlistSongRepository,
                userRepository,
                passwordEncoder
        );

        seeder.run(null);

        long genreCount = genreRepository.count();
        long artistCount = artistRepository.count();
        long albumCount = albumRepository.count();
        long songCount = songRepository.count();
        long publicPlaylistCount = playlistRepository.countByIsPublicTrue();
        long totalPlaylistCount = playlistRepository.count();

        assertThat(genreCount).isGreaterThanOrEqualTo(6);
        assertThat(artistCount).isGreaterThanOrEqualTo(8);
        assertThat(albumCount).isGreaterThanOrEqualTo(8);
        assertThat(songCount).isGreaterThanOrEqualTo(20);
        assertThat(publicPlaylistCount).isEqualTo(3);
        assertThat(totalPlaylistCount).isEqualTo(4);

        Song single = songRepository.findByPublicId("midnight-signal").orElseThrow();
        assertThat(single.getAlbum()).isNull();
        assertThat(single.getAudioStorageKey()).startsWith("demo/catalog/");

        // Running again must not duplicate any rows
        seeder.run(null);

        assertThat(genreRepository.count()).isEqualTo(genreCount);
        assertThat(artistRepository.count()).isEqualTo(artistCount);
        assertThat(albumRepository.count()).isEqualTo(albumCount);
        assertThat(songRepository.count()).isEqualTo(songCount);
        assertThat(playlistRepository.count()).isEqualTo(totalPlaylistCount);
    }
}
