package com.loop.backend.user;

import com.loop.backend.agency.AgencyRepository;
import com.loop.backend.agency.ApprovalRequestRepository;
import com.loop.backend.agency.ApprovalStatus;
import com.loop.backend.common.ApiException;
import com.loop.backend.user.dto.AdminOverviewResponse;
import com.loop.backend.user.dto.UpdateProfileRequest;
import com.loop.backend.user.dto.UserProfileResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final AgencyRepository agencyRepository;
    private final ApprovalRequestRepository approvalRequestRepository;

    public UserService(
            UserRepository userRepository,
            AgencyRepository agencyRepository,
            ApprovalRequestRepository approvalRequestRepository
    ) {
        this.userRepository = userRepository;
        this.agencyRepository = agencyRepository;
        this.approvalRequestRepository = approvalRequestRepository;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName().trim());
        }
        if (request.gender() != null) {
            user.setGender(request.gender());
        }
        if (request.preferredLanguage() != null && !request.preferredLanguage().isBlank()) {
            user.setPreferredLanguage(request.preferredLanguage().trim().toLowerCase());
        }

        User saved = userRepository.save(user);
        return UserProfileResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public AdminOverviewResponse getAdminOverview() {
        return new AdminOverviewResponse(
                userRepository.count(),
                userRepository.countByStatus(UserStatus.ACTIVE),
                agencyRepository.count(),
                agencyRepository.countByApprovalStatus(ApprovalStatus.PENDING),
                agencyRepository.countByApprovalStatus(ApprovalStatus.APPROVED),
                approvalRequestRepository.countByStatus(ApprovalStatus.PENDING)
        );
    }
}
