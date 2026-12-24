package com.loop.backend.security;

import com.loop.backend.agency.AgencyMember;
import com.loop.backend.agency.AgencyMemberRepository;
import com.loop.backend.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component("ownershipGuard")
public class OwnershipGuard {

    private final AgencyMemberRepository agencyMemberRepository;

    public OwnershipGuard(AgencyMemberRepository agencyMemberRepository) {
        this.agencyMemberRepository = agencyMemberRepository;
    }

    public boolean isAgencyMember(UUID agencyId, UUID userId) {
        if (agencyId == null || userId == null) {
            return false;
        }
        return agencyMemberRepository.existsByAgencyIdAndUserIdAndActiveTrue(agencyId, userId);
    }

    public AgencyMember requireMembership(UUID userId) {
        return agencyMemberRepository.findFirstByUserIdAndActiveTrueOrderByCreatedAtAsc(userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "AGENCY_MEMBERSHIP_REQUIRED",
                        "No active travel agency membership is linked to this account."
                ));
    }

    public void requireAgencyAccess(UUID agencyId, UUID userId) {
        if (!isAgencyMember(agencyId, userId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "AGENCY_OWNERSHIP_REQUIRED",
                    "You are not authorized to access records belonging to another agency."
            );
        }
    }
}
