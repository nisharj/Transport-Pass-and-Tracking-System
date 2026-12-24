package com.loop.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties(prefix = "loop")
public class LoopProperties {

    private Jwt jwt = new Jwt();
    private Cookie cookie = new Cookie();
    private Cors cors = new Cors();
    private Otp otp = new Otp();
    private RateLimit rateLimit = new RateLimit();
    private DevAdmin devAdmin = new DevAdmin();
    private Sms sms = new Sms();

    public Jwt getJwt() {
        return jwt;
    }

    public void setJwt(Jwt jwt) {
        this.jwt = jwt;
    }

    public Cookie getCookie() {
        return cookie;
    }

    public void setCookie(Cookie cookie) {
        this.cookie = cookie;
    }

    public Cors getCors() {
        return cors;
    }

    public void setCors(Cors cors) {
        this.cors = cors;
    }

    public Otp getOtp() {
        return otp;
    }

    public void setOtp(Otp otp) {
        this.otp = otp;
    }

    public RateLimit getRateLimit() {
        return rateLimit;
    }

    public void setRateLimit(RateLimit rateLimit) {
        this.rateLimit = rateLimit;
    }

    public DevAdmin getDevAdmin() {
        return devAdmin;
    }

    public void setDevAdmin(DevAdmin devAdmin) {
        this.devAdmin = devAdmin;
    }

    public Sms getSms() {
        return sms;
    }

    public void setSms(Sms sms) {
        this.sms = sms;
    }

    public static class Jwt {
        private String secret = "";
        private String issuer = "loop-backend";
        private long accessExpirationSeconds = 900;
        private long refreshExpirationSeconds = 604800;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public String getIssuer() {
            return issuer;
        }

        public void setIssuer(String issuer) {
            this.issuer = issuer;
        }

        public long getAccessExpirationSeconds() {
            return accessExpirationSeconds;
        }

        public void setAccessExpirationSeconds(long accessExpirationSeconds) {
            this.accessExpirationSeconds = accessExpirationSeconds;
        }

        public long getRefreshExpirationSeconds() {
            return refreshExpirationSeconds;
        }

        public void setRefreshExpirationSeconds(long refreshExpirationSeconds) {
            this.refreshExpirationSeconds = refreshExpirationSeconds;
        }
    }

    public static class Cookie {
        private String name = "loop_refresh_token";
        private String csrfCookieName = "XSRF-TOKEN";
        private String csrfHeaderName = "X-XSRF-TOKEN";
        private boolean secure = false;
        private String sameSite = "Lax";

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public String getCsrfCookieName() {
            return csrfCookieName;
        }

        public void setCsrfCookieName(String csrfCookieName) {
            this.csrfCookieName = csrfCookieName;
        }

        public String getCsrfHeaderName() {
            return csrfHeaderName;
        }

        public void setCsrfHeaderName(String csrfHeaderName) {
            this.csrfHeaderName = csrfHeaderName;
        }

        public boolean isSecure() {
            return secure;
        }

        public void setSecure(boolean secure) {
            this.secure = secure;
        }

        public String getSameSite() {
            return sameSite;
        }

        public void setSameSite(String sameSite) {
            this.sameSite = sameSite;
        }
    }

    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>(List.of("http://localhost:8081", "http://localhost:19006"));

        public List<String> getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }
    }

    public static class Otp {
        private long expirationSeconds = 300;
        private int maxAttempts = 5;
        private long resendCooldownSeconds = 30;
        private boolean devExposeHint = false;

        public long getExpirationSeconds() {
            return expirationSeconds;
        }

        public void setExpirationSeconds(long expirationSeconds) {
            this.expirationSeconds = expirationSeconds;
        }

        public int getMaxAttempts() {
            return maxAttempts;
        }

        public void setMaxAttempts(int maxAttempts) {
            this.maxAttempts = maxAttempts;
        }

        public long getResendCooldownSeconds() {
            return resendCooldownSeconds;
        }

        public void setResendCooldownSeconds(long resendCooldownSeconds) {
            this.resendCooldownSeconds = resendCooldownSeconds;
        }

        public boolean isDevExposeHint() {
            return devExposeHint;
        }

        public void setDevExposeHint(boolean devExposeHint) {
            this.devExposeHint = devExposeHint;
        }
    }

    public static class RateLimit {
        private int authMaxRequests = 15;
        private long authWindowSeconds = 60;
        private int otpMaxRequests = 5;
        private long otpWindowSeconds = 300;

        public int getAuthMaxRequests() {
            return authMaxRequests;
        }

        public void setAuthMaxRequests(int authMaxRequests) {
            this.authMaxRequests = authMaxRequests;
        }

        public long getAuthWindowSeconds() {
            return authWindowSeconds;
        }

        public void setAuthWindowSeconds(long authWindowSeconds) {
            this.authWindowSeconds = authWindowSeconds;
        }

        public int getOtpMaxRequests() {
            return otpMaxRequests;
        }

        public void setOtpMaxRequests(int otpMaxRequests) {
            this.otpMaxRequests = otpMaxRequests;
        }

        public long getOtpWindowSeconds() {
            return otpWindowSeconds;
        }

        public void setOtpWindowSeconds(long otpWindowSeconds) {
            this.otpWindowSeconds = otpWindowSeconds;
        }
    }

    public static class DevAdmin {
        private boolean enabled = false;
        private String email = "";
        private String password = "";
        private String fullName = "Loop Platform Admin";

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }

        public String getFullName() {
            return fullName;
        }

        public void setFullName(String fullName) {
            this.fullName = fullName;
        }
    }

    public static class Sms {
        private boolean enabled = false;
        private String apiKey = "";
        private String senderId = "LOOPTR";

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getSenderId() {
            return senderId;
        }

        public void setSenderId(String senderId) {
            this.senderId = senderId;
        }
    }
}
