package com.zolo.storage;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.zolo.entity.enums.AudioFormat;
import com.zolo.storage.AudioFileValidator.ValidatedAudioFile;
import com.zolo.storage.ByteRange.ResolvedByteRange;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

class AudioStorageComponentsTest {

    private final AudioFileValidator validator = new AudioFileValidator(new MediaStorageProperties(
            "cloudinary",
            "test-cloud",
            "test-key",
            "test-secret",
            "zolo/test",
            180L,
            256L,
            null
    ));

    @Test
    void validatesSupportedFormatsAndSanitizesFilename() {
        byte[] wav = validWavBytes(64);
        ValidatedAudioFile validatedWav = validator.validate(
                new MockMultipartFile("file", "../../dir/demo track!.wav", "audio/wav", wav)
        );
        assertEquals(AudioFormat.WAV, validatedWav.audioFormat());
        assertEquals("audio/wav", validatedWav.mimeType());
        assertEquals(64, validatedWav.fileSizeBytes());
        assertEquals("demo_track_.wav", validatedWav.sanitizedFilename());
        assertEquals(64, validatedWav.sha256Checksum().length());

        byte[] id3Mp3 = new byte[] {'I', 'D', '3', 3, 0, 0, 0, 0, 0, 10, 1, 2};
        ValidatedAudioFile validatedMp3 = validator.validateBytes("song.mp3", "audio/mpeg", id3Mp3);
        assertEquals(AudioFormat.MP3, validatedMp3.audioFormat());

        byte[] flac = new byte[] {'f', 'L', 'a', 'C', 0, 0, 0, 34, 1, 2};
        assertEquals(AudioFormat.FLAC, validator.validateBytes("lossless.flac", "audio/flac", flac).audioFormat());

        byte[] ogg = new byte[] {'O', 'g', 'g', 'S', 0, 2, 0, 0};
        assertEquals(AudioFormat.OGG, validator.validateBytes("vorbis.ogg", "audio/ogg", ogg).audioFormat());
    }

    @Test
    void rejectsEmptyUnsupportedMimeSpoofedSignatureAndOversizedFiles() {
        AudioValidationException emptyEx = assertThrows(
                AudioValidationException.class,
                () -> validator.validate(new MockMultipartFile("file", "empty.wav", "audio/wav", new byte[0]))
        );
        assertEquals(HttpStatus.BAD_REQUEST, emptyEx.getStatus());

        byte[] wav = validWavBytes(48);
        AudioValidationException mimeEx = assertThrows(
                AudioValidationException.class,
                () -> validator.validateBytes("script.exe", "application/octet-stream", wav)
        );
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, mimeEx.getStatus());

        byte[] spoofedBytes = "<!DOCTYPE html><html>not-audio</html>".getBytes(StandardCharsets.UTF_8);
        AudioValidationException sigEx = assertThrows(
                AudioValidationException.class,
                () -> validator.validateBytes("fake.mp3", "audio/mpeg", spoofedBytes)
        );
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, sigEx.getStatus());

        byte[] oversizedWav = validWavBytes(300);
        AudioValidationException sizeEx = assertThrows(
                AudioValidationException.class,
                () -> validator.validateBytes("huge.wav", "audio/wav", oversizedWav)
        );
        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, sizeEx.getStatus());
    }

    @Test
    void parsesAndResolvesValidAndInvalidByteRanges() {
        ResolvedByteRange bounded = ByteRange.parse("bytes=10-49").orElseThrow().resolve(100);
        assertEquals(10L, bounded.start());
        assertEquals(49L, bounded.end());
        assertEquals(40L, bounded.contentLength());
        assertEquals("bytes 10-49/100", bounded.toContentRangeHeader());

        ResolvedByteRange openEnded = ByteRange.parse("bytes=60-").orElseThrow().resolve(100);
        assertEquals(60L, openEnded.start());
        assertEquals(99L, openEnded.end());

        ResolvedByteRange suffix = ByteRange.parse("bytes=-15").orElseThrow().resolve(100);
        assertEquals(85L, suffix.start());
        assertEquals(99L, suffix.end());

        assertEquals(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE, assertThrows(
                AudioValidationException.class,
                () -> ByteRange.parse("items=0-5")
        ).getStatus());

        assertEquals(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE, assertThrows(
                AudioValidationException.class,
                () -> ByteRange.parse("bytes=200-250").orElseThrow().resolve(100)
        ).getStatus());
    }

    @Test
    void cloudinaryProviderSupportsUploadHeadRangeMissingObjectFailureAndSignedUrl() throws Exception {
        byte[] storedContent = validWavBytes(64);
        AtomicInteger headMode = new AtomicInteger(200);
        AtomicInteger uploadStatus = new AtomicInteger(200);

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1_1/demo-cloud/video/upload", exchange -> {
            exchange.getRequestBody().readAllBytes();
            int code = uploadStatus.get();
            byte[] resp = code == 200
                    ? ("{\"public_id\":\"zolo/audio/song-1/aud\",\"asset_id\":\"asset-123\","
                            + "\"bytes\":64,\"etag\":\"etag-1\"}").getBytes(StandardCharsets.UTF_8)
                    : "{\"error\":{\"message\":\"upstream failure\"}}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(code, resp.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(resp);
            }
        });
        server.createContext("/demo-cloud/video/authenticated/", exchange -> {
            String method = exchange.getRequestMethod();
            if ("HEAD".equals(method)) {
                int code = headMode.get();
                if (code == 200) {
                    exchange.getResponseHeaders().set("Content-Type", "audio/wav");
                    exchange.getResponseHeaders().set("Content-Length", String.valueOf(storedContent.length));
                    exchange.getResponseHeaders().set("Accept-Ranges", "bytes");
                    exchange.getResponseHeaders().set("ETag", "\"etag-1\"");
                    exchange.sendResponseHeaders(200, -1);
                } else {
                    exchange.sendResponseHeaders(code, -1);
                }
                exchange.close();
                return;
            }
            if ("GET".equals(method)) {
                String rangeHeader = exchange.getRequestHeaders().getFirst("Range");
                if (rangeHeader != null && rangeHeader.equals("bytes=0-3")) {
                    byte[] slice = new byte[] {
                            storedContent[0], storedContent[1], storedContent[2], storedContent[3]
                    };
                    exchange.getResponseHeaders().add("Content-Type", "audio/wav");
                    exchange.getResponseHeaders().add("Content-Range", "bytes 0-3/" + storedContent.length);
                    exchange.sendResponseHeaders(206, slice.length);
                    try (OutputStream out = exchange.getResponseBody()) {
                        out.write(slice);
                    }
                    return;
                }
                exchange.getResponseHeaders().add("Content-Type", "audio/wav");
                exchange.sendResponseHeaders(200, storedContent.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(storedContent);
                }
            }
        });
        server.start();

        try {
            URI baseUri = URI.create("http://127.0.0.1:" + server.getAddress().getPort());
            MediaStorageProperties props = new MediaStorageProperties(
                    "cloudinary",
                    "demo-cloud",
                    "secret-api-key-value",
                    "super-secret-signing-key",
                    "zolo/audio",
                    120L,
                    1024L,
                    List.of("audio/wav")
            );
            CloudinaryAudioStorageProvider provider = new CloudinaryAudioStorageProvider(
                    props,
                    HttpClient.newHttpClient(),
                    new ObjectMapper(),
                    baseUri,
                    baseUri
            );

            StoredAudioObject stored = provider.store(new AudioUploadCommand(
                    "zolo/audio/song-1/aud",
                    "track.wav",
                    "audio/wav",
                    storedContent.length,
                    () -> new ByteArrayInputStream(storedContent)
            ));
            assertEquals("cloudinary", stored.providerName());
            assertEquals("asset-123", stored.providerAssetId());

            AudioObjectDescriptor descriptor = provider.headObject("zolo/audio/song-1/aud");
            assertEquals(storedContent.length, descriptor.contentLength());
            assertTrue(descriptor.supportsRange());

            AudioStreamPayload payload = provider.openRangeStream(
                    "zolo/audio/song-1/aud",
                    new ByteRange(0L, 3L, null)
            );
            try (var stream = payload.inputStream()) {
                assertTrue(payload.partialContent());
                assertArrayEquals(
                        new byte[] {'R', 'I', 'F', 'F'},
                        stream.readAllBytes()
                );
            }

            String signedUrl = provider.createSignedPlaybackUrl("zolo/audio/song-1/aud.wav", Duration.ofSeconds(90));
            assertTrue(signedUrl.contains("/video/authenticated/s--"));
            assertTrue(signedUrl.endsWith("/zolo/audio/song-1/aud.wav"));
            assertFalse(signedUrl.contains("secret-api-key-value"));
            assertFalse(signedUrl.contains("super-secret-signing-key"));

            headMode.set(404);
            assertThrows(AudioObjectNotFoundException.class, () -> provider.headObject("zolo/audio/song-1/aud"));

            headMode.set(500);
            assertThrows(AudioStorageException.class, () -> provider.headObject("zolo/audio/song-1/aud"));

            uploadStatus.set(502);
            AudioStorageException uploadFailure = assertThrows(
                    AudioStorageException.class,
                    () -> provider.store(new AudioUploadCommand(
                            "zolo/audio/song-1/fail",
                            "track.wav",
                            "audio/wav",
                            storedContent.length,
                            () -> new ByteArrayInputStream(storedContent)
                    ))
            );
            assertEquals(HttpStatus.BAD_GATEWAY, uploadFailure.getStatus());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void cloudinaryProviderRejectsMissingCredentialsSafely() {
        CloudinaryAudioStorageProvider unconfigured = new CloudinaryAudioStorageProvider(
                new MediaStorageProperties("cloudinary", "", "", "", null, 0, 0, null),
                new ObjectMapper()
        );
        AudioStorageException ex = assertThrows(
                AudioStorageException.class,
                () -> unconfigured.headObject("zolo/audio/missing")
        );
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
    }

    @Test
    void cloudinaryProviderSendsAssetFolderSeparatelyPreservesPublicIdAndRequiresSignedDelivery() throws Exception {
        byte[] mp3Bytes = new byte[] {'I', 'D', '3', 3, 0, 0, 0, 0, 0, 12, 1, 2, 3, 4, 5, 6};
        AtomicReference<String> capturedUploadBody = new AtomicReference<>("");
        String apiSecret = "super-secret-signing-key";

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1_1/demo-cloud/video/upload", exchange -> {
            byte[] reqBytes = exchange.getRequestBody().readAllBytes();
            capturedUploadBody.set(new String(reqBytes, StandardCharsets.UTF_8));
            byte[] resp = ("{\"public_id\":\"zolo/audio/velvet-echo/15672689-947\","
                    + "\"asset_folder\":\"zolo/audio\","
                    + "\"type\":\"authenticated\","
                    + "\"format\":\"mp3\","
                    + "\"asset_id\":\"asset-velvet-1\","
                    + "\"bytes\":" + mp3Bytes.length + ","
                    + "\"etag\":\"etag-velvet\"}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(resp);
            }
        });
        server.createContext("/demo-cloud/video/authenticated/", exchange -> {
            String expectedSig = expectedUrlSignature("zolo/audio/velvet-echo/15672689-947.mp3" + apiSecret);
            String path = exchange.getRequestURI().getPath();
            if (!path.contains("/" + expectedSig + "/zolo/audio/velvet-echo/15672689-947.mp3")) {
                exchange.sendResponseHeaders(401, -1);
                exchange.close();
                return;
            }
            if ("HEAD".equals(exchange.getRequestMethod())) {
                exchange.getResponseHeaders().set("Content-Type", "audio/mpeg");
                exchange.getResponseHeaders().set("Content-Length", String.valueOf(mp3Bytes.length));
                exchange.getResponseHeaders().set("Accept-Ranges", "bytes");
                exchange.sendResponseHeaders(200, -1);
                exchange.close();
                return;
            }
            String rangeHeader = exchange.getRequestHeaders().getFirst("Range");
            if ("bytes=0-2".equals(rangeHeader)) {
                byte[] slice = new byte[] {mp3Bytes[0], mp3Bytes[1], mp3Bytes[2]};
                exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
                exchange.getResponseHeaders().add("Content-Range", "bytes 0-2/" + mp3Bytes.length);
                exchange.sendResponseHeaders(206, slice.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(slice);
                }
                return;
            }
            exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
            exchange.sendResponseHeaders(200, mp3Bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(mp3Bytes);
            }
        });
        server.start();

        try {
            URI baseUri = URI.create("http://127.0.0.1:" + server.getAddress().getPort());
            MediaStorageProperties props = new MediaStorageProperties(
                    "cloudinary",
                    "demo-cloud",
                    "api-key-value",
                    apiSecret,
                    "/zolo/audio/",
                    120L,
                    1024L,
                    List.of("audio/mpeg")
            );
            CloudinaryAudioStorageProvider provider = new CloudinaryAudioStorageProvider(
                    props,
                    HttpClient.newHttpClient(),
                    new ObjectMapper(),
                    baseUri,
                    baseUri
            );

            StoredAudioObject stored = provider.store(new AudioUploadCommand(
                    "zolo/audio/velvet-echo/15672689-947.mp3",
                    "velvet.mp3",
                    "audio/mpeg",
                    mp3Bytes.length,
                    () -> new ByteArrayInputStream(mp3Bytes)
            ));
            assertEquals("zolo/audio/velvet-echo/15672689-947.mp3", stored.objectKey());

            Map<String, String> fields = extractMultipartTextFields(capturedUploadBody.get());
            assertEquals("zolo/audio", fields.get("asset_folder"));
            assertEquals("zolo/audio/velvet-echo/15672689-947", fields.get("public_id"));
            assertEquals("authenticated", fields.get("type"));
            assertFalse(fields.containsKey("access_control"));
            assertFalse(fields.containsKey("use_asset_folder_as_public_id_prefix"));

            String expectedUploadSig = sha1Hex(
                    "asset_folder=zolo/audio"
                            + "&public_id=zolo/audio/velvet-echo/15672689-947"
                            + "&timestamp=" + fields.get("timestamp")
                            + "&type=authenticated"
                            + apiSecret
            );
            assertEquals(expectedUploadSig, fields.get("signature"));

            // Unsigned request against authenticated endpoint fails with 401
            HttpClient rawClient = HttpClient.newHttpClient();
            var unsignedResp = rawClient.send(
                    java.net.http.HttpRequest.newBuilder(
                            baseUri.resolve("/demo-cloud/video/authenticated/zolo/audio/velvet-echo/15672689-947.mp3")
                    ).GET().build(),
                    java.net.http.HttpResponse.BodyHandlers.discarding()
            );
            assertEquals(401, unsignedResp.statusCode());

            // Provider-signed playback works and reads ID3 header bytes cleanly
            AudioStreamPayload payload = provider.openRangeStream(stored.objectKey(), new ByteRange(0L, 2L, null));
            try (var stream = payload.inputStream()) {
                assertTrue(payload.partialContent());
                assertArrayEquals(new byte[] {'I', 'D', '3'}, stream.readAllBytes());
            }
        } finally {
            server.stop(0);
        }
    }

    private Map<String, String> extractMultipartTextFields(String multipartBody) {
        Map<String, String> fields = new HashMap<>();
        Pattern pattern = Pattern.compile("name=\"([^\"]+)\"\\r\\n\\r\\n([^\\r\\n]*)\\r\\n");
        Matcher matcher = pattern.matcher(multipartBody);
        while (matcher.find()) {
            fields.put(matcher.group(1), matcher.group(2));
        }
        return fields;
    }

    private String sha1Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String expectedUrlSignature(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            String encoded = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
            return "s--" + encoded.substring(0, 8) + "--";
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    static byte[] validWavBytes(int totalLength) {
        int size = Math.max(16, totalLength);
        byte[] wav = new byte[size];
        wav[0] = 'R';
        wav[1] = 'I';
        wav[2] = 'F';
        wav[3] = 'F';
        wav[8] = 'W';
        wav[9] = 'A';
        wav[10] = 'V';
        wav[11] = 'E';
        return wav;
    }
}
