package com.loop.backend.config;

import com.loop.backend.user.Role;
import com.loop.backend.user.RoleName;
import com.loop.backend.user.RoleRepository;
import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import com.loop.backend.user.UserStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Development-only bootstrap for the initial ADMIN account.
 * Activated strictly in the {@code dev} profile when {@code loop.dev-admin.enabled=true}.
 */
@Component
@Profile("dev")
public class DevAdminBootstrapRunner {

    private static final Logger log = LoggerFactory.getLogger(DevAdminBootstrapRunner.class);

    private final LoopProperties properties;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    public DevAdminBootstrapRunner(
            LoopProperties properties,
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void ensureDevAdmin() {
        LoopProperties.DevAdmin cfg = properties.getDevAdmin();
        if (!cfg.isEnabled()) {
            return;
        }
        String email = cfg.getEmail() == null ? "" : cfg.getEmail().trim().toLowerCase();
        String password = cfg.getPassword() == null ? "" : cfg.getPassword();
        if (email.isBlank() || password.length() < 10) {
            log.warn("loop.dev-admin.enabled is true, but email or a >=10 char password is missing. Skipping admin seed.");
            return;
        }

        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }

        Role adminRole = roleRepository.findByName(RoleName.ADMIN)
                .orElseThrow(() -> new IllegalStateException("ADMIN role missing from roles table."));

        User admin = new User();
        admin.setFullName(cfg.getFullName().isBlank() ? "Loop Platform Admin" : cfg.getFullName().trim());
        admin.setEmail(email);
        admin.setEmailVerified(true);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setPreferredLanguage("en");
        admin.setStatus(UserStatus.ACTIVE);
        admin.getRoles().add(adminRole);

        userRepository.save(admin);
        log.info("Development ADMIN account ensured for email={}", email);
    }
}
