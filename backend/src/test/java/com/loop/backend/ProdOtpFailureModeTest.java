package com.loop.backend;

import com.loop.backend.auth.ProdSmsOtpProvider;
import com.loop.backend.common.ApiException;
import com.loop.backend.config.LoopProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ProdOtpFailureModeTest {

    @Test
    void prodOtpFailsSafelyWhenSmsProviderDisabled() {
        LoopProperties props = new LoopProperties();
        props.getSms().setEnabled(false);
        ProdSmsOtpProvider provider = new ProdSmsOtpProvider(props);

        ApiException ex = assertThrows(ApiException.class,
                () -> provider.sendOtp("+919876543210", "123456", Instant.now().plusSeconds(300)));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
        assertEquals("SMS_PROVIDER_UNCONFIGURED", ex.getCode());
    }
}
