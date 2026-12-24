package com.loop.backend.common;

import org.springframework.http.HttpStatus;

import java.util.regex.Pattern;

public final class PhoneNormalizer {

    private static final Pattern NON_PHONE_CHARS = Pattern.compile("[\\s\\-()]");
    private static final Pattern DIGITS_ONLY = Pattern.compile("^[0-9]{10}$");
    private static final Pattern E164_LIKE = Pattern.compile("^\\+[1-9][0-9]{7,14}$");

    private PhoneNormalizer() {
    }

    /**
     * Normalizes 10-digit Indian phone numbers and +E.164 phone numbers into a consistent E.164 format.
     */
    public static String normalize(String rawPhone) {
        if (rawPhone == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PHONE", "Phone number is required.");
        }
        String cleaned = NON_PHONE_CHARS.matcher(rawPhone.trim()).replaceAll("");
        if (cleaned.startsWith("91") && cleaned.length() == 12 && DIGITS_ONLY.matcher(cleaned.substring(2)).matches()) {
            cleaned = "+" + cleaned;
        } else if (cleaned.startsWith("0") && cleaned.length() == 11 && DIGITS_ONLY.matcher(cleaned.substring(1)).matches()) {
            cleaned = "+91" + cleaned.substring(1);
        } else if (DIGITS_ONLY.matcher(cleaned).matches()) {
            cleaned = "+91" + cleaned;
        }
        if (!E164_LIKE.matcher(cleaned).matches()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PHONE",
                    "Enter a valid 10-digit mobile number or international phone number."
            );
        }
        return cleaned;
    }
}
