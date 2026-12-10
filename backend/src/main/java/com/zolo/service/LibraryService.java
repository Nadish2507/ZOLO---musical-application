package com.zolo.service;

import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.library.LikeStatusDto;
import com.zolo.entity.LikedSong;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.mapper.CatalogMapper;
import com.zolo.repository.LikedSongRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages authenticated user favorites (liked songs) backed by MySQL.
 */
@Service
public class LibraryService {

    private final LikedSongRepository likedSongRepository;
    private final SongRepository songRepository;
    private final UserRepository userRepository;
    private final CatalogMapper catalogMapper;

    public LibraryService(
            LikedSongRepository likedSongRepository,
            SongRepository songRepository,
            UserRepository userRepository,
            CatalogMapper catalogMapper
    ) {
        this.likedSongRepository = likedSongRepository;
        this.songRepository = songRepository;
        this.userRepository = userRepository;
        this.catalogMapper = catalogMapper;
    }

    @Transactional(readOnly = true)
    public List<SongCardDto> getLikedSongs(Long userId) {
        List<Long> orderedSongIds = likedSongRepository.findSongIdsByUserIdOrderByLikedAtDesc(userId);
        if (orderedSongIds.isEmpty()) {
            return List.of();
        }
        Map<Long, Song> byId = songRepository.findAllDetailedByIdIn(orderedSongIds).stream()
                .filter(song -> song.getReleaseStatus() == ReleaseStatus.PUBLISHED)
                .collect(Collectors.toMap(Song::getId, Function.identity(), (a, b) -> a));

        return orderedSongIds.stream()
                .map(byId::get)
                .filter(Objects::nonNull)
                .map(catalogMapper::toSongCardDto)
                .toList();
    }

    @Transactional
    public LikeStatusDto likeSong(Long userId, String songPublicId) {
        Song song = songRepository.findByPublicId(songPublicId)
                .filter(s -> s.getReleaseStatus() == ReleaseStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        if (!likedSongRepository.existsByUserIdAndSongId(userId, song.getId())) {
            User user = userRepository.getReferenceById(userId);
            likedSongRepository.save(new LikedSong(user, song));
        }
        return new LikeStatusDto(song.getPublicId(), true);
    }

    @Transactional
    public void unlikeSong(Long userId, String songPublicId) {
        Song song = songRepository.findByPublicId(songPublicId)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        likedSongRepository.deleteByUserIdAndSongId(userId, song.getId());
    }
}
