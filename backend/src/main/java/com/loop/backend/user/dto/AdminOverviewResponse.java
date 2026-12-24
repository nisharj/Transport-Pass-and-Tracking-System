package com.loop.backend.user.dto;

public record AdminOverviewResponse(
        long totalUsers,
        long activeUsers,
        long totalAgencies,
        long pendingAgencies,
        long approvedAgencies,
        long pendingApprovalRequests
) {
}
