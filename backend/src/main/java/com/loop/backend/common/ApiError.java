package com.loop.backend.common;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(
        String code,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
    public static ApiError of(String code, String message, String path) {
        return new ApiError(code, message, path, null);
    }

    public static ApiError validation(String message, String path, Map<String, String> fieldErrors) {
        return new ApiError("VALIDATION_ERROR", message, path, fieldErrors);
    }
}
