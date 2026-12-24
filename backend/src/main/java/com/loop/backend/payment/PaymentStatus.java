package com.loop.backend.payment;

public enum PaymentStatus {
    CREATED,
    PENDING,
    SUCCEEDED,
    FAILED,
    LATE_AFTER_EXPIRY,
    REFUNDED
}
