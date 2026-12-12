package com.zolo.controller;

import com.zolo.dto.storage.StreamSessionResponseDto;
import com.zolo.security.UserPrincipal;
import com.zolo.service.AudioStorageAccessService;
import com.zolo.storage.AudioObjectDescriptor;
import com.zolo.storage.AudioStreamPayload;
import com.zolo.storage.ByteRange.ResolvedByteRange;
import java.io.IOException;
import java.io.InputStream;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * Authenticated audio streaming endpoints mediating HTTP Range playback
 * without exposing underlying object-storage credentials or private URLs.
 */
@RestController
@RequestMapping("/api/songs")
public class SongAudioController {

    private static final int STREAM_BUFFER_SIZE = 8192;

    private final AudioStorageAccessService audioStorageAccessService;

    public SongAudioController(AudioStorageAccessService audioStorageAccessService) {
        this.audioStorageAccessService = audioStorageAccessService;
    }

    @PostMapping("/{publicId}/stream-session")
    public ResponseEntity<StreamSessionResponseDto> createStreamSession(
            @PathVariable String publicId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(audioStorageAccessService.authorizeAndCreateStreamSession(publicId, principal));
    }

    @RequestMapping(value = "/{publicId}/stream", method = RequestMethod.HEAD)
    public ResponseEntity<Void> headAudioStream(
            @PathVariable String publicId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        AudioObjectDescriptor descriptor = audioStorageAccessService.authorizeAndInspectAudio(publicId, principal);
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.ACCEPT_RANGES, descriptor.supportsRange() ? "bytes" : "none");
        headers.setContentType(parseMediaType(descriptor.mimeType()));
        if (descriptor.contentLength() >= 0) {
            headers.setContentLength(descriptor.contentLength());
        }
        headers.setCacheControl(CacheControl.noStore());
        return new ResponseEntity<>(headers, HttpStatus.OK);
    }

    @GetMapping("/{publicId}/stream")
    public ResponseEntity<StreamingResponseBody> streamAudio(
            @PathVariable String publicId,
            @RequestHeader(value = HttpHeaders.RANGE, required = false) String rangeHeader,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        AudioStreamPayload payload = audioStorageAccessService.authorizeAndOpenRangeStream(
                publicId,
                principal,
                rangeHeader
        );
        ResolvedByteRange range = payload.resolvedRange();
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.ACCEPT_RANGES, "bytes");
        headers.setContentType(parseMediaType(payload.mimeType()));
        headers.setContentLength(range.contentLength());
        headers.setCacheControl(CacheControl.noStore());

        HttpStatus status = HttpStatus.OK;
        if (payload.partialContent()) {
            status = HttpStatus.PARTIAL_CONTENT;
            headers.set(HttpHeaders.CONTENT_RANGE, range.toContentRangeHeader());
        }

        StreamingResponseBody body = outputStream -> {
            byte[] buffer = new byte[STREAM_BUFFER_SIZE];
            try (InputStream source = payload.inputStream()) {
                int bytesRead;
                while ((bytesRead = source.read(buffer)) != -1) {
                    outputStream.write(buffer, 0, bytesRead);
                }
                outputStream.flush();
            } catch (IOException ex) {
                // Client abort / seek cancellation closes socket cleanly
            }
        };

        return ResponseEntity.status(status)
                .headers(headers)
                .body(body);
    }

    private MediaType parseMediaType(String mimeType) {
        try {
            return mimeType != null && !mimeType.isBlank()
                    ? MediaType.parseMediaType(mimeType)
                    : MediaType.APPLICATION_OCTET_STREAM;
        } catch (IllegalArgumentException ex) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }
}
