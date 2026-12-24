package com.loop.backend.security;

import com.loop.backend.user.Role;
import com.loop.backend.user.RoleName;
import com.loop.backend.user.User;
import com.loop.backend.user.UserStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public class LoopUserDetails implements UserDetails {

    private final UUID id;
    private final String fullName;
    private final String email;
    private final String phone;
    private final String passwordHash;
    private final UserStatus status;
    private final String preferredLanguage;
    private final List<RoleName> roleNames;
    private final Collection<? extends GrantedAuthority> authorities;

    public LoopUserDetails(
            UUID id,
            String fullName,
            String email,
            String phone,
            String passwordHash,
            UserStatus status,
            String preferredLanguage,
            List<RoleName> roleNames,
            Collection<? extends GrantedAuthority> authorities
    ) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.passwordHash = passwordHash;
        this.status = status;
        this.preferredLanguage = preferredLanguage;
        this.roleNames = roleNames;
        this.authorities = authorities;
    }

    public static LoopUserDetails fromUser(User user) {
        List<RoleName> roles = user.getRoles().stream()
                .map(Role::getName)
                .distinct()
                .toList();
        List<SimpleGrantedAuthority> granted = roles.stream()
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role.name()))
                .toList();
        return new LoopUserDetails(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getPasswordHash(),
                user.getStatus(),
                user.getPreferredLanguage(),
                roles,
                granted
        );
    }

    public UUID getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public UserStatus getStatus() {
        return status;
    }

    public String getPreferredLanguage() {
        return preferredLanguage;
    }

    public List<RoleName> getRoleNames() {
        return roleNames;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return id.toString();
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return status == UserStatus.ACTIVE;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return status == UserStatus.ACTIVE;
    }
}
