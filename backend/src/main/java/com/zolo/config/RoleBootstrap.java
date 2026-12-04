package com.zolo.config;

import com.zolo.entity.Role;
import com.zolo.repository.RoleRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Seeds base roles in non-production dev/test profiles before Phase 8 Flyway migrations exist.
 */
@Component
@Profile({"dev", "test"})
public class RoleBootstrap implements ApplicationRunner {

    private final RoleRepository roleRepository;

    public RoleBootstrap(RoleRepository roleRepository) {
        this.roleRepository = roleRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureRole(Role.ROLE_USER);
        ensureRole(Role.ROLE_ADMIN);
    }

    private void ensureRole(String roleName) {
        if (roleRepository.findByName(roleName).isEmpty()) {
            roleRepository.save(new Role(roleName));
        }
    }
}
