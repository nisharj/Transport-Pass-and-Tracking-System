package com.loop.backend.agency;

import com.loop.backend.agency.dto.AgencyRegisterRequest;
import com.loop.backend.agency.dto.AgencySummaryResponse;
import com.loop.backend.auth.AuthRateLimiter;
import com.loop.backend.auth.AuthService;
import com.loop.backend.auth.dto.AuthResponse;
import com.loop.backend.common.ApiException;
import com.loop.backend.common.PhoneNormalizer;
import com.loop.backend.security.OwnershipGuard;
import com.loop.backend.user.Role;
import com.loop.backend.user.RoleName;
import com.loop.backend.user.RoleRepository;
import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import com.loop.backend.user.UserStatus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
public class AgencyService {

    private final AgencyRepository agencyRepository;
    private final AgencyMemberRepository agencyMemberRepository;
    private final ApprovalRequestRepository approvalRequestRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final AuthRateLimiter rateLimiter;
    private final OwnershipGuard ownershipGuard;

    public AgencyService(
            AgencyRepository agencyRepository,
            AgencyMemberRepository agencyMemberRepository,
            ApprovalRequestRepository approvalRequestRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            AuthService authService,
            AuthRateLimiter rateLimiter,
            OwnershipGuard ownershipGuard
    ) {
        this.agencyRepository = agencyRepository;
        this.agencyMemberRepository = agencyMemberRepository;
        this.approvalRequestRepository = approvalRequestRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authService = authService;
        this.rateLimiter = rateLimiter;
        this.ownershipGuard = ownershipGuard;
    }

    @Transactional
    public AuthResponse registerAgency(
            AgencyRegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        rateLimiter.checkAuthAttempt(httpRequest.getRemoteAddr() != null ? httpRequest.getRemoteAddr() : "unknown");

        String ownerEmail = request.ownerEmail().trim().toLowerCase(Locale.ROOT);
        String ownerPhone = PhoneNormalizer.normalize(request.ownerPhone());
        String regNumber = request.registrationNumber().trim().toUpperCase(Locale.ROOT);

        if (userRepository.existsByEmailIgnoreCase(ownerEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.");
        }
        if (userRepository.existsByPhone(ownerPhone)) {
            throw new ApiException(HttpStatus.CONFLICT, "PHONE_ALREADY_EXISTS", "An account with this phone number already exists.");
        }
        if (agencyRepository.existsByRegistrationNumberIgnoreCase(regNumber)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "AGENCY_REGISTRATION_EXISTS",
                    "An agency with this registration number is already registered."
            );
        }

        Role agencyRole = roleRepository.findByName(RoleName.AGENCY)
                .orElseThrow(() -> new IllegalStateException("AGENCY role missing from database."));

        User owner = new User();
        owner.setFullName(request.ownerFullName().trim());
        owner.setEmail(ownerEmail);
        owner.setPhone(ownerPhone);
        owner.setPasswordHash(passwordEncoder.encode(request.password()));
        owner.setPreferredLanguage(normalizeLanguage(request.preferredLanguage()));
        owner.setStatus(UserStatus.ACTIVE);
        owner.getRoles().add(agencyRole);
        User savedOwner = userRepository.save(owner);

        Agency agency = new Agency();
        agency.setName(request.agencyName().trim());
        agency.setRegistrationNumber(regNumber);
        agency.setContactPhone(request.contactPhone() != null && !request.contactPhone().isBlank()
                ? PhoneNormalizer.normalize(request.contactPhone())
                : ownerPhone);
        agency.setContactEmail(request.contactEmail() != null && !request.contactEmail().isBlank()
                ? request.contactEmail().trim().toLowerCase(Locale.ROOT)
                : ownerEmail);
        agency.setCity(request.city() != null && !request.city().isBlank()
                ? request.city().trim()
                : "Coimbatore");
        agency.setApprovalStatus(ApprovalStatus.PENDING);
        agency.setFemaleAdjacentPolicyEnabled(Boolean.TRUE.equals(request.femaleAdjacentPolicyEnabled()));
        Agency savedAgency = agencyRepository.save(agency);

        AgencyMember membership = new AgencyMember();
        membership.setAgency(savedAgency);
        membership.setUser(savedOwner);
        membership.setMemberRole(AgencyMemberRole.OWNER);
        membership.setActive(true);
        agencyMemberRepository.save(membership);

        ApprovalRequest approvalRequest = new ApprovalRequest();
        approvalRequest.setAgency(savedAgency);
        approvalRequest.setEntityType(ApprovalEntityType.AGENCY);
        approvalRequest.setEntityId(savedAgency.getId());
        approvalRequest.setStatus(ApprovalStatus.PENDING);
        approvalRequest.setSubmittedBy(savedOwner);
        approvalRequestRepository.save(approvalRequest);

        return authService.issueSession(savedOwner, httpRequest, httpResponse);
    }

    @Transactional(readOnly = true)
    public AgencySummaryResponse getMyAgency(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return AgencySummaryResponse.from(member);
    }

    @Transactional(readOnly = true)
    public AgencySummaryResponse getAgencyForMember(UUID agencyId, UUID userId) {
        ownershipGuard.requireAgencyAccess(agencyId, userId);
        AgencyMember member = agencyMemberRepository.findByAgencyIdAndUserIdAndActiveTrue(agencyId, userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "AGENCY_OWNERSHIP_REQUIRED",
                        "You are not authorized to access records belonging to another agency."
                ));
        return AgencySummaryResponse.from(member);
    }

    private String normalizeLanguage(String lang) {
        if (lang != null && "ta".equalsIgnoreCase(lang.trim())) {
            return "ta";
        }
        return "en";
    }
}
