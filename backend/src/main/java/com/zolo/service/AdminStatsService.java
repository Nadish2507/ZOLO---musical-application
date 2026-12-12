package com.zolo.service;

import com.zolo.dto.admin.AdminStatsDto;
import com.zolo.repository.AlbumRepository;
import com.zolo.repository.ArtistRepository;
import com.zolo.repository.GenreRepository;
import com.zolo.repository.ListeningHistoryRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes real platform aggregate statistics directly from MySQL repositories.
 */
@Service
public class AdminStatsService {

    private final UserRepository userRepository;
    private final SongRepository songRepository;
    private final ArtistRepository artistRepository;
    private final AlbumRepository albumRepository;
    private final GenreRepository genreRepository;
    private final ListeningHistoryRepository listeningHistoryRepository;

    public AdminStatsService(
            UserRepository userRepository,
            SongRepository songRepository,
            ArtistRepository artistRepository,
            AlbumRepository albumRepository,
            GenreRepository genreRepository,
            ListeningHistoryRepository listeningHistoryRepository
    ) {
        this.userRepository = userRepository;
        this.songRepository = songRepository;
        this.artistRepository = artistRepository;
        this.albumRepository = albumRepository;
        this.genreRepository = genreRepository;
        this.listeningHistoryRepository = listeningHistoryRepository;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public AdminStatsDto getPlatformStats() {
        return new AdminStatsDto(
                userRepository.count(),
                songRepository.count(),
                artistRepository.count(),
                albumRepository.count(),
                genreRepository.count(),
                listeningHistoryRepository.count()
        );
    }
}
