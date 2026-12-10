package com.zolo.dto.library;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record ReorderPlaylistSongsRequest(
        @NotNull(message = "fromIndex is required.")
        @Min(value = 0, message = "fromIndex must be 0 or greater.")
        Integer fromIndex,
        @NotNull(message = "toIndex is required.")
        @Min(value = 0, message = "toIndex must be 0 or greater.")
        Integer toIndex
) {
}
