package com.loop.backend.auth;

import com.loop.backend.common.SensitiveDataRedactor;
import com.loop.backend.config.LoopProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Isolated development-only OTP adapter. Never active in production.
 */
@Component
@Profile("dev")
public class DevOtpProvider implements OtpProvider {

    private static final Logger log = LoggerFactory.getLogger(DevOtpProvider.class);

    private final LoopProperties properties;

    public DevOtpProvider(LoopProperties properties) {
        this.properties = properties;
    }

    @Override
    public OtpDeliveryResult sendOtp(String normalizedPhone, String code, Instant expiresAt) {
        log.info("[DEV OTP] phone={} otp={} expiresAt={}",
                SensitiveDataRedactor.maskPhone(normalizedPhone), code, expiresAt);
        String hint = properties.getOtp().isDevExposeHint() ? code : null;
        return new OtpDeliveryResult("DEV_ADAPTER", hint);
    }
}
