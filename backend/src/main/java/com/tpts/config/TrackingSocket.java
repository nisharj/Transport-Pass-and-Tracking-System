package com.tpts.config;

import java.time.Instant;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

import com.tpts.auth.Profiles;
import com.tpts.operations.TripTracking;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Configuration
@EnableWebSocketMessageBroker
public class TrackingSocket implements WebSocketMessageBrokerConfigurer {
    private static final Pattern TOPIC = Pattern.compile("/topic/trips/([0-9a-fA-F-]{36})/location");
    private final JwtDecoder decoder;
    private final Profiles profiles;
    private final ObjectProvider<TripTracking> tracking;
    private final String[] origins;
    private final Map<String, Jwt> sessions = new ConcurrentHashMap<>();

    public TrackingSocket(JwtDecoder decoder, Profiles profiles, ObjectProvider<TripTracking> tracking,
            @Value("${app.allowed-origins:http://localhost:5173}") String origins) {
        this.decoder = decoder;
        this.profiles = profiles;
        this.tracking = tracking;
        this.origins = Arrays.stream(origins.split(",")).map(String::trim).toArray(String[]::new);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(origins);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor frame = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (frame == null) {
                    throw denied();
                }

                StompCommand command = frame.getCommand();
                if (command == StompCommand.CONNECT || command == StompCommand.STOMP) {
                    String authorization = frame.getFirstNativeHeader("Authorization");
                    if (authorization == null || !authorization.startsWith("Bearer ")
                            || sessions.containsKey(frame.getSessionId())) {
                        throw denied();
                    }
                    try {
                        Jwt jwt = decoder.decode(authorization.substring(7));
                        profiles.current(jwt);
                        frame.removeNativeHeader("Authorization");
                        frame.setUser(new JwtAuthenticationToken(jwt));
                        sessions.put(frame.getSessionId(), jwt);
                    } catch (RuntimeException exception) {
                        throw denied();
                    }
                } else if (command == StompCommand.SUBSCRIBE) {
                    if (!permitted(frame.getSessionId(), frame.getDestination())) {
                        throw denied();
                    }
                } else if (command != StompCommand.DISCONNECT && command != StompCommand.UNSUBSCRIBE
                        && frame.getMessageType() != SimpMessageType.HEARTBEAT) {
                    throw denied();
                }
                return message;
            }
        });
    }

    @Override
    public void configureClientOutboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                var headers = message.getHeaders();
                if (SimpMessageHeaderAccessor.getMessageType(headers) != SimpMessageType.MESSAGE) {
                    return message;
                }
                return permitted(SimpMessageHeaderAccessor.getSessionId(headers),
                        SimpMessageHeaderAccessor.getDestination(headers)) ? message : null;
            }
        });
    }

    @EventListener
    void disconnected(SessionDisconnectEvent event) {
        sessions.remove(event.getSessionId());
    }

    private boolean permitted(String sessionId, String destination) {
        if (sessionId == null || destination == null) {
            return false;
        }
        Jwt jwt = sessions.get(sessionId);
        var match = TOPIC.matcher(destination);
        if (jwt == null || !jwt.getExpiresAt().isAfter(Instant.now()) || !match.matches()) {
            return false;
        }

        try {
            tracking.getObject().position(jwt, UUID.fromString(match.group(1)));
            return true;
        } catch (RuntimeException exception) {
            return false;
        }
    }

    private static AccessDeniedException denied() {
        return new AccessDeniedException("WebSocket operation denied");
    }
}
