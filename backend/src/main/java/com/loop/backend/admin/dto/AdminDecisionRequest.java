package com.loop.backend.admin.dto;

import jakarta.validation.constraints.Size;

public record AdminDecisionRequest(
        @Size(max = 1000)
        String reason,

        @Size(max = 1000)
        String notes
) {
    public String effectiveNotes() {
        if (reason != null && !reason.isBlank()) {
            return reason.trim();
        }
        if (notes != null && !notes.isBlank()) {
            return notes.trim();
        }
        return null;
    }
}
