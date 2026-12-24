package com.loop.backend.auth;

import com.loop.backend.common.ApiException;
import com.loop.backend.config.LoopProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private final LoopProperties properties;
    private final Clock clock;
    private final ConcurrentHashMap<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();

    public AuthRateLimiter(LoopProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public void checkAuthAttempt(String key) {
        LoopProperties.RateLimit rl = properties.getRateLimit();
        enforce("auth:" + key, rl.getAuthMaxRequests(), rl.getAuthWindowSeconds(),
                "Too many authentication attempts. Please wait a moment and try again.");
    }

    public void checkOtpAttempt(String normalizedPhone) {
        LoopProperties.RateLimit rl = properties.getRateLimit();
        enforce("otp:" + normalizedPhone, rl.getOtpMaxRequests(), rl.getOtpWindowSeconds(),
                "Too many OTP requests for this phone number. Please try again later.");
    }

    public void clearAllForTests() {
        buckets.clear();
    }

    private void enforce(String bucketKey, int maxRequests, long windowSeconds, String message) {
        if (maxRequests <= 0 || windowSeconds <= 0) {
            return;
        }
        Instant now = clock.instant();
        Instant cutoff = now.minusSeconds(windowSeconds);
        Deque<Instant> timestamps = buckets.computeIfAbsent(bucketKey, ignored -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMIT_EXCEEDED", message);
            }
            timestamps.addLast(now);
        }
    }
}
