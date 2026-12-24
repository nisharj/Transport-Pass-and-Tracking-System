package com.loop.backend.security;

import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class LoopUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public LoopUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public LoopUserDetails loadUserByUsername(String identifier) throws UsernameNotFoundException {
        User user = findByIdentifier(identifier)
                .orElseThrow(() -> new UsernameNotFoundException("User account not found."));
        return LoopUserDetails.fromUser(user);
    }

    @Transactional(readOnly = true)
    public LoopUserDetails loadUserById(UUID userId) throws UsernameNotFoundException {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User account not found."));
        return LoopUserDetails.fromUser(user);
    }

    private java.util.Optional<User> findByIdentifier(String identifier) {
        if (identifier == null || identifier.isBlank()) {
            return java.util.Optional.empty();
        }
        String trimmed = identifier.trim();
        try {
            UUID id = UUID.fromString(trimmed);
            return userRepository.findWithRolesById(id);
        } catch (IllegalArgumentException ignored) {
            // Fall through to email / phone lookup
        }
        if (trimmed.contains("@")) {
            return userRepository.findWithRolesByEmailIgnoreCase(trimmed);
        }
        return userRepository.findWithRolesByPhone(trimmed);
    }
}
