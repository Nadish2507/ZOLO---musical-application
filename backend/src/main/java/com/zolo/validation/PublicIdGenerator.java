package com.zolo.validation;

import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

/**
 * Generates URL-safe public string identifiers (slugs) matching ZOLO frontend route IDs
 * while keeping internal numeric surrogate primary keys in the database.
 */
public final class PublicIdGenerator {

    private PublicIdGenerator() {
    }

    public static String toSlug(String rawTitle) {
        if (rawTitle == null || rawTitle.isBlank()) {
            return "item-" + UUID.randomUUID().toString().substring(0, 8);
        }
        String normalized = Normalizer.normalize(rawTitle, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.isEmpty()) {
            return "item-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return normalized.length() > 80 ? normalized.substring(0, 80) : normalized;
    }

    public static String toUniqueSlug(String rawTitle) {
        return toSlug(rawTitle) + "-" + UUID.randomUUID().toString().substring(0, 6);
    }
}
