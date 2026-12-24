package com.loop.backend.auth;

import java.time.Instant;

public interface OtpProvider {

    OtpDeliveryResult sendOtp(String normalizedPhone, String code, Instant expiresAt);

    record OtpDeliveryResult(String deliveryMode, String devHint) {
    }
}
