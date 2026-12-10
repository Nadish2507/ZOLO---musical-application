package com.zolo.service;

import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.library.CreatePlaylistRequest;
import com.zolo.dto.library.PlaylistSongRequest;
import com.zolo.dto.library.ReorderPlaylistSongsRequest;
import com.zolo.dto.library.UpdatePlaylistRequest;
import com.zolo.dto.library.UserPlaylistDto;
import com.zolo.entity.Playlist;
import com.zolo.entity.PlaylistSong;
import com.zolo.entity.Song;
import com.zolo.entity.User;
import com.zolo.entity.enums.ReleaseStatus;
import com.zolo.exception.ApiException;
import com.zolo.exception.ConflictException;
import com.zolo.exception.ResourceNotFoundException;
import com.zolo.mapper.CatalogMapper;
import com.zolo.repository.PlaylistRepository;
import com.zolo.repository.PlaylistSongRepository;
import com.zolo.repository.SongRepository;
import com.zolo.repository.UserRepository;
import com.zolo.validation.PublicIdGenerator;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages authenticated user playlists, track membership, visibility, and ordering in MySQL.
 */
@Service
public class PlaylistService {

    private final PlaylistRepository playlistRepository;
    private final PlaylistSongRepository playlistSongRepository;
    private final SongRepository songRepository;
    private final UserRepository userRepository;
    private final CatalogMapper catalogMapper;

    public PlaylistService(
            PlaylistRepository playlistRepository,
            PlaylistSongRepository playlistSongRepository,
            SongRepository songRepository,
            UserRepository userRepository,
            CatalogMapper catalogMapper
    ) {
        this.playlistRepository = playlistRepository;
        this.playlistSongRepository = playlistSongRepository;
        this.songRepository = songRepository;
        this.userRepository = userRepository;
        this.catalogMapper = catalogMapper;
    }

    @Transactional(readOnly = true)
    public List<UserPlaylistDto> getUserPlaylists(Long userId) {
        List<Playlist> playlists = playlistRepository.findByOwnerIdOrderByUpdatedAtDesc(userId);
        return toUserPlaylistDtos(playlists);
    }

    @Transactional(readOnly = true)
    public UserPlaylistDto getPlaylist(String publicId, Long requesterUserId) {
        Playlist playlist = playlistRepository.findByPublicId(publicId)
                .orElseThrow(() -> new ResourceNotFoundException("Playlist not found."));

        boolean isOwner = playlist.getOwner().getId().equals(requesterUserId);
        if (!playlist.isPublic() && !isOwner) {
            throw new AccessDeniedException("You do not have permission to view this playlist.");
        }
        return toUserPlaylistDto(playlist);
    }

    @Transactional(readOnly = true)
    public UserPlaylistDto getPublicPlaylist(String publicId) {
        Playlist playlist = playlistRepository.findByPublicId(publicId)
                .filter(Playlist::isPublic)
                .orElseThrow(() -> new ResourceNotFoundException("Playlist not found."));
        return toUserPlaylistDto(playlist);
    }

    @Transactional
    public UserPlaylistDto createPlaylist(Long userId, CreatePlaylistRequest request) {
        User owner = userRepository.getReferenceById(userId);
        Playlist playlist = new Playlist();
        playlist.setPublicId(generateUniquePublicId(request.name()));
        playlist.setOwner(owner);
        playlist.setName(request.name().trim());
        playlist.setDescription(normalizeDescription(request.description()));
        playlist.setPublic(Boolean.TRUE.equals(request.isPublic()));

        Playlist saved = playlistRepository.saveAndFlush(playlist);
        return toUserPlaylistDto(saved);
    }

    @Transactional
    public UserPlaylistDto updatePlaylist(Long userId, String publicId, UpdatePlaylistRequest request) {
        Playlist playlist = requireOwnedPlaylist(publicId, userId);
        playlist.setName(request.name().trim());
        if (request.description() != null) {
            playlist.setDescription(normalizeDescription(request.description()));
        }
        if (request.isPublic() != null) {
            playlist.setPublic(request.isPublic());
        }
        Playlist saved = playlistRepository.saveAndFlush(playlist);
        return toUserPlaylistDto(saved);
    }

    @Transactional
    public void deletePlaylist(Long userId, String publicId) {
        Playlist playlist = requireOwnedPlaylist(publicId, userId);
        List<PlaylistSong> entries = playlistSongRepository.findByPlaylistIdOrderByPositionAsc(playlist.getId());
        if (!entries.isEmpty()) {
            playlistSongRepository.deleteAll(entries);
        }
        playlist.getSongs().clear();
        playlistRepository.delete(playlist);
        playlistRepository.flush();
    }

    @Transactional
    public UserPlaylistDto addSongToPlaylist(Long userId, String publicId, PlaylistSongRequest request) {
        Playlist playlist = requireOwnedPlaylist(publicId, userId);
        Song song = songRepository.findByPublicId(request.songId().trim())
                .filter(s -> s.getReleaseStatus() == ReleaseStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        if (playlistSongRepository.findByPlaylistIdAndSongId(playlist.getId(), song.getId()).isPresent()) {
            throw new ConflictException("Song is already in this playlist.");
        }

        List<PlaylistSong> existing = playlistSongRepository.findByPlaylistIdWithSongOrderByPositionAsc(playlist.getId());
        int nextPosition = existing.isEmpty() ? 0 : existing.get(existing.size() - 1).getPosition() + 1;
        playlistSongRepository.save(new PlaylistSong(playlist, song, nextPosition));
        playlistRepository.saveAndFlush(playlist);
        return toUserPlaylistDto(playlist);
    }

    @Transactional
    public UserPlaylistDto removeSongFromPlaylist(Long userId, String publicId, String songPublicId) {
        Playlist playlist = requireOwnedPlaylist(publicId, userId);
        Song song = songRepository.findByPublicId(songPublicId)
                .orElseThrow(() -> new ResourceNotFoundException("Song not found."));

        List<PlaylistSong> entries = new ArrayList<>(
                playlistSongRepository.findByPlaylistIdWithSongOrderByPositionAsc(playlist.getId())
        );
        boolean removed = entries.removeIf(entry -> entry.getSong().getId().equals(song.getId()));
        if (!removed) {
            throw new ResourceNotFoundException("Song is not in this playlist.");
        }

        playlistSongRepository.deleteByPlaylistIdAndSongId(playlist.getId(), song.getId());
        for (int i = 0; i < entries.size(); i++) {
            entries.get(i).setPosition(i);
        }
        playlistSongRepository.saveAll(entries);
        playlistRepository.saveAndFlush(playlist);
        return toUserPlaylistDto(playlist);
    }

    @Transactional
    public UserPlaylistDto reorderPlaylistSongs(
            Long userId,
            String publicId,
            ReorderPlaylistSongsRequest request
    ) {
        Playlist playlist = requireOwnedPlaylist(publicId, userId);
        List<PlaylistSong> entries = new ArrayList<>(
                playlistSongRepository.findByPlaylistIdWithSongOrderByPositionAsc(playlist.getId())
        );
        int fromIndex = request.fromIndex();
        int toIndex = request.toIndex();
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= entries.size() || toIndex >= entries.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Playlist reorder index is out of range.");
        }
        if (fromIndex != toIndex) {
            PlaylistSong moved = entries.remove(fromIndex);
            entries.add(toIndex, moved);
            for (int i = 0; i < entries.size(); i++) {
                entries.get(i).setPosition(i);
            }
            playlistSongRepository.saveAll(entries);
            playlistRepository.saveAndFlush(playlist);
        }
        return toUserPlaylistDto(playlist);
    }

    private Playlist requireOwnedPlaylist(String publicId, Long userId) {
        Playlist playlist = playlistRepository.findByPublicId(publicId)
                .orElseThrow(() -> new ResourceNotFoundException("Playlist not found."));
        if (!playlist.getOwner().getId().equals(userId)) {
            throw new AccessDeniedException("You do not have permission to modify this playlist.");
        }
        return playlist;
    }

    private String generateUniquePublicId(String rawName) {
        String candidate = "pl-" + PublicIdGenerator.toUniqueSlug(rawName);
        while (playlistRepository.findByPublicId(candidate).isPresent()) {
            candidate = "pl-" + PublicIdGenerator.toUniqueSlug(rawName);
        }
        return candidate;
    }

    private String normalizeDescription(String description) {
        return description == null ? "" : description.trim();
    }

    private UserPlaylistDto toUserPlaylistDto(Playlist playlist) {
        List<UserPlaylistDto> list = toUserPlaylistDtos(List.of(playlist));
        return list.get(0);
    }

    private List<UserPlaylistDto> toUserPlaylistDtos(List<Playlist> playlists) {
        if (playlists.isEmpty()) {
            return List.of();
        }
        List<Long> playlistIds = playlists.stream().map(Playlist::getId).toList();
        List<PlaylistSong> entries = playlistSongRepository.findByPlaylistIdInWithSongOrderByPositionAsc(playlistIds);

        Map<Long, List<Long>> songIdsByPlaylistId = new LinkedHashMap<>();
        for (PlaylistSong entry : entries) {
            songIdsByPlaylistId
                    .computeIfAbsent(entry.getPlaylist().getId(), ignored -> new ArrayList<>())
                    .add(entry.getSong().getId());
        }

        Set<Long> allSongIds = entries.stream()
                .map(entry -> entry.getSong().getId())
                .collect(Collectors.toSet());

        Map<Long, SongCardDto> dtoBySongId = allSongIds.isEmpty()
                ? Map.of()
                : songRepository.findAllDetailedByIdIn(allSongIds).stream()
                        .filter(song -> song.getReleaseStatus() == ReleaseStatus.PUBLISHED)
                        .collect(Collectors.toMap(
                                Song::getId,
                                catalogMapper::toSongCardDto,
                                (a, b) -> a
                        ));

        return playlists.stream()
                .map(playlist -> {
                    List<Long> internalSongIds = songIdsByPlaylistId.getOrDefault(playlist.getId(), List.of());
                    List<SongCardDto> tracks = internalSongIds.stream()
                            .map(dtoBySongId::get)
                            .filter(Objects::nonNull)
                            .toList();
                    List<String> songPublicIds = tracks.stream()
                            .map(SongCardDto::id)
                            .toList();
                    return new UserPlaylistDto(
                            playlist.getPublicId(),
                            playlist.getName(),
                            playlist.getDescription() != null ? playlist.getDescription() : "",
                            playlist.isPublic(),
                            songPublicIds,
                            tracks,
                            playlist.getCreatedAt(),
                            playlist.getUpdatedAt()
                    );
                })
                .toList();
    }
}
