package com.zolo.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Cloudinary object-storage provider implementation using authenticated resource
 * uploads and short-lived time-bounded signed delivery URLs without exposing credentials.
 */
@Component
@ConditionalOnProperty(name = "zolo.storage.provider", havingValue = "cloudinary", matchIfMissing = true)
public class CloudinaryAudioStorageProvider implements AudioStorageProvider {

    private static final URI DEFAULT_API_BASE = URI.create("https://api.cloudinary.com");
    private static final URI DEFAULT_DELIVERY_BASE = URI.create("https://res.cloudinary.com");

    private final MediaStorageProperties properties;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    private final URI apiBaseUri;
    private final URI deliveryBaseUri;

    @Autowired
    public CloudinaryAudioStorageProvider(
            MediaStorageProperties properties,
            ObjectMapper objectMapper
    ) {
        this(
                properties,
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(10))
                        .followRedirects(HttpClient.Redirect.NORMAL)
                        .build(),
                objectMapper,
                DEFAULT_API_BASE,
                DEFAULT_DELIVERY_BASE
        );
    }

    public CloudinaryAudioStorageProvider(
            MediaStorageProperties properties,
            HttpClient httpClient,
            ObjectMapper objectMapper,
            URI apiBaseUri,
            URI deliveryBaseUri
    ) {
        this.properties = properties;
        this.httpClient = httpClient;
        this.objectMapper = objectMapper;
        this.apiBaseUri = apiBaseUri;
        this.deliveryBaseUri = deliveryBaseUri;
    }

    @Override
    public String providerName() {
        return "cloudinary";
    }

    @Override
    public StoredAudioObject store(AudioUploadCommand command) {
        requireCredentials();
        if (command == null || command.objectKey() == null || command.objectKey().isBlank()) {
            throw new AudioValidationException(HttpStatus.BAD_REQUEST, "Object key is required for upload.");
        }

        String cloudinaryPublicId = stripKnownAudioExtension(command.objectKey());
        String assetFolder = normalizeAssetFolder(properties.effectiveUploadFolder());
        long timestamp = Instant.now().getEpochSecond();
        Map<String, String> signedParams = new TreeMap<>();
        if (!assetFolder.isEmpty()) {
            signedParams.put("asset_folder", assetFolder);
        }
        signedParams.put("public_id", cloudinaryPublicId);
        signedParams.put("timestamp", String.valueOf(timestamp));
        signedParams.put("type", "authenticated");
        String signature = signCloudinaryParams(signedParams, properties.apiSecret());

        byte[] fileBytes;
        try (InputStream stream = command.contentStreamSupplier().get()) {
            fileBytes = stream.readAllBytes();
        } catch (IOException ex) {
            throw new AudioStorageException("Failed to read audio stream for object upload.");
        }

        String boundary = "----ZoloBoundary" + UUID.randomUUID().toString().replace("-", "");
        byte[] multipartBody = buildMultipartUploadBody(
                boundary,
                signedParams,
                signature,
                properties.apiKey(),
                command.originalFilename(),
                command.mimeType(),
                fileBytes
        );

        URI endpoint = apiBaseUri.resolve("/v1_1/" + urlEncode(properties.cloudName()) + "/video/upload");
        HttpRequest request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(multipartBody))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new AudioStorageException(
                        HttpStatus.BAD_GATEWAY,
                        "Audio storage provider rejected upload with status " + response.statusCode() + "."
                );
            }
            JsonNode payload = objectMapper.readTree(response.body());
            String storedPublicId = payload.path("public_id").asText(cloudinaryPublicId);
            String format = payload.path("format").asText("");
            String resolvedKey = resolveStoredObjectKey(command.objectKey(), storedPublicId, format);
            String assetId = payload.path("asset_id").asText(null);
            long bytesStored = payload.path("bytes").asLong(fileBytes.length);
            String etag = payload.path("etag").asText("");
            return new StoredAudioObject(providerName(), resolvedKey, assetId, bytesStored, etag);
        } catch (AudioStorageException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AudioStorageException("Audio upload was interrupted while contacting storage provider.");
        } catch (IOException ex) {
            throw new AudioStorageException("Unable to reach audio storage provider for upload.");
        }
    }

    @Override
    public AudioObjectDescriptor headObject(String objectKey) {
        requireCredentials();
        URI signedUri = URI.create(createSignedPlaybackUrl(objectKey, Duration.ofSeconds(60)));
        HttpRequest request = HttpRequest.newBuilder(signedUri)
                .timeout(Duration.ofSeconds(15))
                .method("HEAD", HttpRequest.BodyPublishers.noBody())
                .build();
        try {
            HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
            if (response.statusCode() == 404) {
                throw new AudioObjectNotFoundException("Audio object not found in storage.");
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new AudioStorageException(
                        HttpStatus.BAD_GATEWAY,
                        "Storage provider HEAD check failed with status " + response.statusCode() + "."
                );
            }
            long length = response.headers().firstValueAsLong("Content-Length").orElse(-1L);
            String mime = response.headers().firstValue("Content-Type").orElse("application/octet-stream");
            String etag = response.headers().firstValue("ETag").orElse("");
            boolean supportsRange = response.headers().firstValue("Accept-Ranges")
                    .map(v -> v.toLowerCase().contains("bytes"))
                    .orElse(true);
            return new AudioObjectDescriptor(objectKey, length, mime, etag, supportsRange);
        } catch (AudioObjectNotFoundException | AudioStorageException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AudioStorageException("Storage object lookup interrupted.");
        } catch (IOException ex) {
            throw new AudioStorageException("Unable to verify audio object in storage.");
        }
    }

    @Override
    public AudioStreamPayload openRangeStream(String objectKey, ByteRange byteRange) {
        requireCredentials();
        AudioObjectDescriptor descriptor = headObject(objectKey);
        if (descriptor.contentLength() <= 0) {
            throw new AudioStorageException("Audio object has unknown or empty length in storage.");
        }

        ByteRange.ResolvedByteRange resolvedRange = byteRange != null
                ? byteRange.resolve(descriptor.contentLength())
                : new ByteRange.ResolvedByteRange(0L, descriptor.contentLength() - 1, descriptor.contentLength());

        URI signedUri = URI.create(createSignedPlaybackUrl(
                objectKey,
                Duration.ofSeconds(properties.effectiveSignedUrlTtlSeconds())
        ));
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder(signedUri)
                .timeout(Duration.ofSeconds(30))
                .GET();
        if (byteRange != null) {
            reqBuilder.header("Range", resolvedRange.toRangeHeaderValue());
        }

        try {
            HttpResponse<InputStream> response = httpClient.send(
                    reqBuilder.build(),
                    HttpResponse.BodyHandlers.ofInputStream()
            );
            if (response.statusCode() == 404) {
                closeQuietly(response.body());
                throw new AudioObjectNotFoundException("Audio object not found in storage.");
            }
            if (response.statusCode() != 200 && response.statusCode() != 206) {
                closeQuietly(response.body());
                throw new AudioStorageException(
                        HttpStatus.BAD_GATEWAY,
                        "Storage provider stream request failed with status " + response.statusCode() + "."
                );
            }
            String contentType = response.headers().firstValue("Content-Type").orElse(descriptor.mimeType());
            InputStream stream = response.body();
            boolean partial = response.statusCode() == 206 || byteRange != null;
            if (response.statusCode() == 200 && byteRange != null && resolvedRange.start() > 0) {
                try {
                    stream.skipNBytes(resolvedRange.start());
                } catch (IOException ex) {
                    closeQuietly(stream);
                    throw new AudioStorageException("Unable to seek to requested audio byte offset.");
                }
            }
            return new AudioStreamPayload(
                    stream,
                    resolvedRange,
                    contentType,
                    partial
            );
        } catch (AudioObjectNotFoundException | AudioStorageException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AudioStorageException("Audio stream retrieval was interrupted.");
        } catch (IOException ex) {
            throw new AudioStorageException("Unable to open audio stream from storage provider.");
        }
    }

    @Override
    public String createSignedPlaybackUrl(String objectKey, Duration ttl) {
        requireCredentials();
        if (objectKey == null || objectKey.isBlank()) {
            throw new AudioObjectNotFoundException("Audio object key is missing.");
        }
        String normalizedKey = objectKey.startsWith("/") ? objectKey.substring(1) : objectKey;
        String deliverySignature = cloudinaryUrlSignature(normalizedKey + properties.apiSecret());

        String path = "/" + urlEncode(properties.cloudName())
                + "/video/authenticated/"
                + deliverySignature + "/"
                + normalizedKey;
        return deliveryBaseUri.resolve(path).toString();
    }

    @Override
    public void delete(String objectKey) {
        requireCredentials();
        if (objectKey == null || objectKey.isBlank()) {
            return;
        }
        String destroyPublicId = stripKnownAudioExtension(objectKey);
        long timestamp = Instant.now().getEpochSecond();
        Map<String, String> signedParams = new TreeMap<>();
        signedParams.put("public_id", destroyPublicId);
        signedParams.put("timestamp", String.valueOf(timestamp));
        signedParams.put("type", "authenticated");
        String signature = signCloudinaryParams(signedParams, properties.apiSecret());

        String form = "public_id=" + urlEncode(destroyPublicId)
                + "&type=authenticated"
                + "&timestamp=" + timestamp
                + "&api_key=" + urlEncode(properties.apiKey())
                + "&signature=" + urlEncode(signature);

        URI endpoint = apiBaseUri.resolve("/v1_1/" + urlEncode(properties.cloudName()) + "/video/destroy");
        HttpRequest request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new AudioStorageException(
                        HttpStatus.BAD_GATEWAY,
                        "Storage provider delete failed with status " + response.statusCode() + "."
                );
            }
        } catch (AudioStorageException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AudioStorageException("Audio delete request was interrupted.");
        } catch (IOException ex) {
            throw new AudioStorageException("Unable to delete audio object from storage provider.");
        }
    }

    private void requireCredentials() {
        if (isBlank(properties.cloudName()) || isBlank(properties.apiKey()) || isBlank(properties.apiSecret())) {
            throw new AudioStorageException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Cloudinary audio storage credentials are not configured."
            );
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private String signCloudinaryParams(Map<String, String> sortedParams, String apiSecret) {
        String joined = sortedParams.entrySet().stream()
                .filter(e -> e.getValue() != null && !e.getValue().isBlank())
                .map(e -> e.getKey() + "=" + e.getValue())
                .collect(Collectors.joining("&"));
        return sha1Hex(joined + apiSecret);
    }

    private String cloudinaryUrlSignature(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
            return "s--" + encoded.substring(0, 8) + "--";
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-1 unavailable.", ex);
        }
    }

    private String sha1Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-1 unavailable.", ex);
        }
    }

    private byte[] buildMultipartUploadBody(
            String boundary,
            Map<String, String> signedParams,
            String signature,
            String apiKey,
            String filename,
            String mimeType,
            byte[] fileBytes
    ) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            for (Map.Entry<String, String> entry : signedParams.entrySet()) {
                writeFormField(out, boundary, entry.getKey(), entry.getValue());
            }
            writeFormField(out, boundary, "api_key", apiKey);
            writeFormField(out, boundary, "signature", signature);

            out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.write(("Content-Type: " + mimeType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            out.write(fileBytes);
            out.write("\r\n".getBytes(StandardCharsets.UTF_8));
            out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            return out.toByteArray();
        } catch (IOException ex) {
            throw new AudioStorageException("Failed to build multipart upload payload.");
        }
    }

    private void writeFormField(ByteArrayOutputStream out, String boundary, String name, String value)
            throws IOException {
        out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(("Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n")
                .getBytes(StandardCharsets.UTF_8));
        out.write(value.getBytes(StandardCharsets.UTF_8));
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }

    private String normalizeAssetFolder(String folder) {
        if (folder == null || folder.isBlank()) {
            return "";
        }
        return folder.trim()
                .replace('\\', '/')
                .replaceAll("/+", "/")
                .replaceAll("^/+|/+$", "");
    }

    private String stripKnownAudioExtension(String objectKey) {
        String normalized = objectKey.startsWith("/") ? objectKey.substring(1) : objectKey;
        return normalized.replaceFirst("(?i)\\.(mp3|wav|flac|ogg|aac|m4a)$", "");
    }

    private String resolveStoredObjectKey(String requestedKey, String storedPublicId, String format) {
        String cleanStored = storedPublicId.startsWith("/") ? storedPublicId.substring(1) : storedPublicId;
        if (format != null && !format.isBlank()) {
            String suffix = "." + format.trim().toLowerCase(java.util.Locale.ROOT);
            return cleanStored.toLowerCase(java.util.Locale.ROOT).endsWith(suffix)
                    ? cleanStored
                    : cleanStored + suffix;
        }
        if (requestedKey != null && !requestedKey.isBlank()) {
            int dot = requestedKey.lastIndexOf('.');
            if (dot > requestedKey.lastIndexOf('/') && !cleanStored.contains(".")) {
                return cleanStored + requestedKey.substring(dot);
            }
        }
        return cleanStored;
    }

    private String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private void closeQuietly(InputStream stream) {
        if (stream != null) {
            try {
                stream.close();
            } catch (IOException ignored) {
                // Ignore close failure on error response stream
            }
        }
    }
}
