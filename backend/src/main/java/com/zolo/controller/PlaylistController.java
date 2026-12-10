package com.zolo.controller;

import com.zolo.dto.library.CreatePlaylistRequest;
import com.zolo.dto.library.PlaylistSongRequest;
import com.zolo.dto.library.ReorderPlaylistSongsRequest;
import com.zolo.dto.library.UpdatePlaylistRequest;
import com.zolo.dto.library.UserPlaylistDto;
import com.zolo.security.UserPrincipal;
import com.zolo.service.PlaylistService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated user playlist management endpoints plus public curated playlist detail lookup.
 */
@RestController
@RequestMapping("/api/playlists")
public class PlaylistController {

    private final PlaylistService playlistService;

    public PlaylistController(PlaylistService playlistService) {
        this.playlistService = playlistService;
    }

    @GetMapping
    public ResponseEntity<List<UserPlaylistDto>> getUserPlaylists(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(playlistService.getUserPlaylists(principal.getId()));
    }

    @GetMapping("/public/{publicId}")
    public ResponseEntity<UserPlaylistDto> getPublicPlaylist(@PathVariable String publicId) {
        return ResponseEntity.ok(playlistService.getPublicPlaylist(publicId));
    }

    @GetMapping("/{publicId}")
    public ResponseEntity<UserPlaylistDto> getPlaylist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId
    ) {
        return ResponseEntity.ok(playlistService.getPlaylist(publicId, principal.getId()));
    }

    @PostMapping
    public ResponseEntity<UserPlaylistDto> createPlaylist(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreatePlaylistRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(playlistService.createPlaylist(principal.getId(), request));
    }

    @PutMapping("/{publicId}")
    public ResponseEntity<UserPlaylistDto> updatePlaylist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId,
            @Valid @RequestBody UpdatePlaylistRequest request
    ) {
        return ResponseEntity.ok(playlistService.updatePlaylist(principal.getId(), publicId, request));
    }

    @DeleteMapping("/{publicId}")
    public ResponseEntity<Void> deletePlaylist(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId
    ) {
        playlistService.deletePlaylist(principal.getId(), publicId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{publicId}/songs")
    public ResponseEntity<UserPlaylistDto> addSong(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId,
            @Valid @RequestBody PlaylistSongRequest request
    ) {
        return ResponseEntity.ok(playlistService.addSongToPlaylist(principal.getId(), publicId, request));
    }

    @DeleteMapping("/{publicId}/songs/{songPublicId}")
    public ResponseEntity<UserPlaylistDto> removeSong(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId,
            @PathVariable String songPublicId
    ) {
        return ResponseEntity.ok(
                playlistService.removeSongFromPlaylist(principal.getId(), publicId, songPublicId)
        );
    }

    @PutMapping("/{publicId}/songs/reorder")
    public ResponseEntity<UserPlaylistDto> reorderSongs(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String publicId,
            @Valid @RequestBody ReorderPlaylistSongsRequest request
    ) {
        return ResponseEntity.ok(
                playlistService.reorderPlaylistSongs(principal.getId(), publicId, request)
        );
    }
}
