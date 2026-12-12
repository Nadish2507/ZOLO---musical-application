package com.zolo.controller;

import com.zolo.dto.admin.AdminCatalogOptionsDto;
import com.zolo.dto.admin.PublishSongRequest;
import com.zolo.dto.admin.UpdateAdminSongRequest;
import com.zolo.dto.storage.AdminSongAudioDto;
import com.zolo.service.AdminCatalogService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin-only endpoints for inspecting catalogue reference options and editing song metadata.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminCatalogController {

    private final AdminCatalogService adminCatalogService;

    public AdminCatalogController(AdminCatalogService adminCatalogService) {
        this.adminCatalogService = adminCatalogService;
    }

    @GetMapping("/catalog/options")
    public ResponseEntity<AdminCatalogOptionsDto> getCatalogOptions() {
        return ResponseEntity.ok(adminCatalogService.getCatalogOptions());
    }

    @PutMapping("/songs/{songPublicId}")
    public ResponseEntity<AdminSongAudioDto> updateSong(
            @PathVariable String songPublicId,
            @Valid @RequestBody UpdateAdminSongRequest request
    ) {
        return ResponseEntity.ok(adminCatalogService.updateSong(songPublicId, request));
    }

    @PatchMapping("/songs/{songPublicId}/publish")
    public ResponseEntity<AdminSongAudioDto> updatePublishStatus(
            @PathVariable String songPublicId,
            @RequestBody PublishSongRequest request
    ) {
        return ResponseEntity.ok(adminCatalogService.updateSongPublishStatus(songPublicId, request.published()));
    }
}
