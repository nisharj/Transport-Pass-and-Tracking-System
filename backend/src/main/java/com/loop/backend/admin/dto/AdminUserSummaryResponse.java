package com.loop.backend.admin.dto;

import com.loop.backend.user.Role;
import com.loop.backend.user.User;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AdminUserSummaryResponse(
        UUID id,
        String fullName,
        String email,
        String phone,
        String status,
        List<String> roles,
        Instant createdAt
) {
    public static AdminUserSummaryResponse from(User user) {
        return new AdminUserSummaryResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getStatus().name(),
                user.getRoles().stream().map(r -> r.getName().name()).sorted().toList(),
                user.getCreatedAt()
        );
    }
}
