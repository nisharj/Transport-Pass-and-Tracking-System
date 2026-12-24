package com.loop.backend.user.dto;

import com.loop.backend.user.Gender;
import com.loop.backend.user.Role;
import com.loop.backend.user.User;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record UserProfileResponse(
        UUID id,
        String fullName,
        String email,
        String phone,
        Gender gender,
        String preferredLanguage,
        boolean phoneVerified,
        boolean emailVerified,
        String status,
        List<String> roles,
        Instant createdAt,
        Instant updatedAt
) {
    public static UserProfileResponse from(User user) {
        List<String> roleNames = user.getRoles().stream()
                .map(Role::getName)
                .map(Enum::name)
                .sorted()
                .toList();
        return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getGender(),
                user.getPreferredLanguage(),
                user.isPhoneVerified(),
                user.isEmailVerified(),
                user.getStatus().name(),
                roleNames,
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
