package com.zolo.controller;

import com.zolo.dto.common.HealthResponse;
import java.time.Instant;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    @GetMapping("/api/health")
    public HealthResponse health() {
        return new HealthResponse("UP", "zolo-backend", "0.1.0-SNAPSHOT", Instant.now());
    }

    @GetMapping("/api/admin/health")
    @PreAuthorize("hasRole('ADMIN')")
    public HealthResponse adminHealth() {
        return new HealthResponse("UP", "zolo-admin", "0.1.0-SNAPSHOT", Instant.now());
    }
}
