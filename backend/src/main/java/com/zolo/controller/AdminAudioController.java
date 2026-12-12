package com.zolo.controller;

import com.zolo.dto.storage.AdminSongAudioDto;
import com.zolo.dto.storage.SongAudioMetadataDto;
import com.zolo.security.UserPrincipal;
import com.zolo.service.AdminAudioUploadService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Admin-only endpoints for uploading, inspecting, and deleting real song audio assets.
 */
@RestController
@RequestMapping("/api/admin/songs")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAudioController {

    private final AdminAudioUploadService adminAudioUploadService;

    public AdminAudioController(AdminAudioUploadService adminAudioUploadService) {
        this.adminAudioUploadService = adminAudioUploadService;
    }

    @GetMapping
    public ResponseEntity<List<AdminSongAudioDto>> listSongsForAudio(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(adminAudioUploadService.listSongsForAudioManagement(principal));
    }

    @PostMapping(value = "/{songPublicId}/audio", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SongAudioMetadataDto> uploadSongAudio(
            @PathVariable String songPublicId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "durationSeconds", required = false) Integer durationSeconds,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        SongAudioMetadataDto metadata = adminAudioUploadService.uploadSongAudio(
                songPublicId,
                file,
                durationSeconds,
                principal
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(metadata);
    }

    @GetMapping("/{songPublicId}/audio")
    public ResponseEntity<SongAudioMetadataDto> getSongAudioMetadata(
            @PathVariable String songPublicId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(adminAudioUploadService.getSongAudioMetadata(songPublicId, principal));
    }

    @DeleteMapping("/{songPublicId}/audio")
    public ResponseEntity<Void> deleteSongAudio(
            @PathVariable String songPublicId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        adminAudioUploadService.deleteSongAudio(songPublicId, principal);
        return ResponseEntity.noContent().build();
    }
}
