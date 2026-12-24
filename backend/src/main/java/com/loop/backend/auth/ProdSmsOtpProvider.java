package com.loop.backend.auth;

import com.loop.backend.common.ApiException;
import com.loop.backend.common.SensitiveDataRedactor;
import com.loop.backend.config.LoopProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Production SMS OTP provider boundary. Fails safely when SMS credentials are not configured,
 * and never logs or exposes raw OTP codes.
 */
@Component
@Profile("!dev")
public class ProdSmsOtpProvider implements OtpProvider {

    private static final Logger log = LoggerFactory.getLogger(ProdSmsOtpProvider.class);

    private final LoopProperties properties;

    public ProdSmsOtpProvider(LoopProperties properties) {
        this.properties = properties;
    }

    @Override
    public OtpDeliveryResult sendOtp(String normalizedPhone, String code, Instant expiresAt) {
        LoopProperties.Sms sms = properties.getSms();
        if (!sms.isEnabled() || sms.getApiKey() == null || sms.getApiKey().isBlank()) {
            log.warn("SMS OTP request rejected because SMS provider is disabled or unconfigured for phone={}",
                    SensitiveDataRedactor.maskPhone(normalizedPhone));
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SMS_PROVIDER_UNCONFIGURED",
                    "SMS OTP delivery is not configured in this environment."
            );
        }

        // Future gateway HTTP dispatch hook belongs here without logging `code`.
        throw new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "SMS_GATEWAY_UNAVAILABLE",
                "External SMS gateway adapter is awaiting provider credentials."
        );
    }
}
