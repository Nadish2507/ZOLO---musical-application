package com.zolo.controller;

import com.zolo.dto.catalog.SongCardDto;
import com.zolo.dto.library.LikeStatusDto;
import com.zolo.security.UserPrincipal;
import com.zolo.service.LibraryService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated personal library endpoints (favorites / liked songs).
 */
@RestController
@RequestMapping("/api/library")
public class LibraryController {

    private final LibraryService libraryService;

    public LibraryController(LibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @GetMapping("/likes")
    public ResponseEntity<List<SongCardDto>> getLikedSongs(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(libraryService.getLikedSongs(principal.getId()));
    }

    @PostMapping("/likes/{songPublicId}")
    public ResponseEntity<LikeStatusDto> likeSong(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String songPublicId
    ) {
        return ResponseEntity.ok(libraryService.likeSong(principal.getId(), songPublicId));
    }

    @DeleteMapping("/likes/{songPublicId}")
    public ResponseEntity<Void> unlikeSong(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String songPublicId
    ) {
        libraryService.unlikeSong(principal.getId(), songPublicId);
        return ResponseEntity.noContent().build();
    }
}
