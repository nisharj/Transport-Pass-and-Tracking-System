package com.loop.backend;

import com.loop.backend.common.ApiException;
import com.loop.backend.common.PhoneNormalizer;
import com.loop.backend.config.LoopProperties;
import com.loop.backend.security.JwtService;
import org.junit.jupiter.api.Test;

import java.time.Clock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PhoneAndSecurityUnitTest {

    @Test
    void normalizesTenDigitAndPrefixedIndianPhoneNumbers() {
        assertEquals("+919876543210", PhoneNormalizer.normalize("9876543210"));
        assertEquals("+919876543210", PhoneNormalizer.normalize("09876543210"));
        assertEquals("+919876543210", PhoneNormalizer.normalize("91 98765 43210"));
        assertEquals("+919876543210", PhoneNormalizer.normalize("+91-9876543210"));
    }

    @Test
    void rejectsInvalidPhoneNumbers() {
        assertThrows(ApiException.class, () -> PhoneNormalizer.normalize("123"));
        assertThrows(ApiException.class, () -> PhoneNormalizer.normalize("not-a-phone"));
    }

    @Test
    void jwtServiceRejectsShortOrMissingSecret() {
        LoopProperties props = new LoopProperties();
        props.getJwt().setSecret("too-short-secret");
        assertThrows(IllegalStateException.class, () -> new JwtService(props, Clock.systemUTC()));
    }
}
