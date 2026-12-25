package com.loop.backend.admin;

import com.loop.backend.admin.dto.AdminAgencySummaryResponse;
import com.loop.backend.admin.dto.AdminAuditLogResponse;
import com.loop.backend.admin.dto.AdminDecisionRequest;
import com.loop.backend.admin.dto.AdminUserSummaryResponse;
import com.loop.backend.agency.AdminAuditLog;
import com.loop.backend.agency.AdminAuditLogRepository;
import com.loop.backend.agency.Agency;
import com.loop.backend.agency.AgencyMemberRepository;
import com.loop.backend.agency.AgencyRepository;
import com.loop.backend.agency.ApprovalEntityType;
import com.loop.backend.agency.ApprovalPresenter;
import com.loop.backend.agency.ApprovalRequest;
import com.loop.backend.agency.ApprovalRequestRepository;
import com.loop.backend.agency.ApprovalStatus;
import com.loop.backend.agency.dto.AgencyBookingResponse;
import com.loop.backend.agency.dto.AgencyTripResponse;
import com.loop.backend.agency.dto.ApprovalRequestResponse;
import com.loop.backend.agency.dto.RouteResponse;
import com.loop.backend.agency.dto.VehicleResponse;
import com.loop.backend.booking.BookingRepository;
import com.loop.backend.common.ApiException;
import com.loop.backend.route.Route;
import com.loop.backend.route.RouteRepository;
import com.loop.backend.route.RouteStopRepository;
import com.loop.backend.trip.Trip;
import com.loop.backend.trip.TripRepository;
import com.loop.backend.trip.TripSeatRepository;
import com.loop.backend.trip.TripSeatStatus;
import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import com.loop.backend.vehicle.Vehicle;
import com.loop.backend.vehicle.VehicleAmenitiesCodec;
import com.loop.backend.vehicle.VehicleRepository;
import com.loop.backend.vehicle.VehicleSeatRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AdminOperationsService {

    private final ApprovalRequestRepository approvalRequestRepository;
    private final ApprovalPresenter approvalPresenter;
    private final AgencyRepository agencyRepository;
    private final AgencyMemberRepository agencyMemberRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleSeatRepository vehicleSeatRepository;
    private final VehicleAmenitiesCodec amenitiesCodec;
    private final RouteRepository routeRepository;
    private final RouteStopRepository routeStopRepository;
    private final TripRepository tripRepository;
    private final TripSeatRepository tripSeatRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final AdminAuditLogRepository auditLogRepository;

    public AdminOperationsService(
            ApprovalRequestRepository approvalRequestRepository,
            ApprovalPresenter approvalPresenter,
            AgencyRepository agencyRepository,
            AgencyMemberRepository agencyMemberRepository,
            VehicleRepository vehicleRepository,
            VehicleSeatRepository vehicleSeatRepository,
            VehicleAmenitiesCodec amenitiesCodec,
            RouteRepository routeRepository,
            RouteStopRepository routeStopRepository,
            TripRepository tripRepository,
            TripSeatRepository tripSeatRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository,
            AdminAuditLogRepository auditLogRepository
    ) {
        this.approvalRequestRepository = approvalRequestRepository;
        this.approvalPresenter = approvalPresenter;
        this.agencyRepository = agencyRepository;
        this.agencyMemberRepository = agencyMemberRepository;
        this.vehicleRepository = vehicleRepository;
        this.vehicleSeatRepository = vehicleSeatRepository;
        this.amenitiesCodec = amenitiesCodec;
        this.routeRepository = routeRepository;
        this.routeStopRepository = routeStopRepository;
        this.tripRepository = tripRepository;
        this.tripSeatRepository = tripSeatRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestResponse> listApprovals(String statusRaw, String entityTypeRaw) {
        ApprovalStatus statusFilter = parseOptionalStatus(statusRaw);
        ApprovalEntityType typeFilter = parseOptionalEntityType(entityTypeRaw);

        List<ApprovalRequest> base = statusFilter != null
                ? approvalRequestRepository.findByStatusOrderBySubmittedAtDesc(statusFilter)
                : approvalRequestRepository.findAllByOrderBySubmittedAtDesc();

        return base.stream()
                .filter(req -> typeFilter == null || req.getEntityType() == typeFilter)
                .map(approvalPresenter::toResponse)
                .toList();
    }

    @Transactional
    public ApprovalRequestResponse approve(UUID approvalId, UUID adminUserId, AdminDecisionRequest request) {
        String notes = request != null ? request.effectiveNotes() : null;
        return reviewApproval(approvalId, adminUserId, ApprovalStatus.APPROVED, "APPROVE", notes);
    }

    @Transactional
    public ApprovalRequestResponse reject(UUID approvalId, UUID adminUserId, AdminDecisionRequest request) {
        String reason = requireReason(request, "A rejection reason is required.");
        return reviewApproval(approvalId, adminUserId, ApprovalStatus.REJECTED, "REJECT", reason);
    }

    @Transactional
    public ApprovalRequestResponse requestCorrections(UUID approvalId, UUID adminUserId, AdminDecisionRequest request) {
        String reason = requireReason(request, "Correction feedback is required.");
        return reviewApproval(approvalId, adminUserId, ApprovalStatus.CORRECTION_REQUIRED, "REQUEST_CORRECTIONS", reason);
    }

    @Transactional
    public AdminAuditLogResponse suspendEntity(String entityTypeRaw, UUID entityId, UUID adminUserId, AdminDecisionRequest request) {
        String reason = requireReason(request, "A suspension reason is required.");
        return changeEntitySuspension(entityTypeRaw, entityId, adminUserId, ApprovalStatus.SUSPENDED, "SUSPEND", reason);
    }

    @Transactional
    public AdminAuditLogResponse reactivateEntity(String entityTypeRaw, UUID entityId, UUID adminUserId, AdminDecisionRequest request) {
        String notes = request != null ? request.effectiveNotes() : null;
        return changeEntitySuspension(entityTypeRaw, entityId, adminUserId, ApprovalStatus.APPROVED, "REACTIVATE", notes);
    }

    @Transactional(readOnly = true)
    public List<AdminAgencySummaryResponse> listAgencies() {
        return agencyRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(AdminAgencySummaryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> listVehicles() {
        return vehicleRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(v -> VehicleResponse.from(
                        v,
                        amenitiesCodec.decode(v.getAmenitiesJson()),
                        vehicleSeatRepository.findByVehicleIdOrderByDeckAscRowIndexAscColIndexAsc(v.getId())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RouteResponse> listRoutes() {
        return routeRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(r -> RouteResponse.from(r, routeStopRepository.findByRouteIdOrderByStopOrderAsc(r.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AgencyTripResponse> listTrips() {
        return tripRepository.findAllByOrderByScheduledDepartureAtDesc().stream()
                .map(this::toTripResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AgencyBookingResponse> listBookings() {
        return bookingRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(AgencyBookingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminUserSummaryResponse> listUsers() {
        return userRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(AdminUserSummaryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminAuditLogResponse> listAuditLogs() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(AdminAuditLogResponse::from)
                .toList();
    }

    // ── Shared Governance Helpers ────────────────────────────────────────────

    private ApprovalRequestResponse reviewApproval(
            UUID approvalId,
            UUID adminUserId,
            ApprovalStatus targetStatus,
            String action,
            String notes
    ) {
        ApprovalRequest req = approvalRequestRepository.findWithDetailsById(approvalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "APPROVAL_NOT_FOUND", "Approval request not found."));

        if (req.getStatus() != ApprovalStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "APPROVAL_ALREADY_REVIEWED", "This approval request has already been reviewed.");
        }

        ensureNotSelfApproval(req.getAgency(), req.getSubmittedBy(), adminUserId);
        User admin = userRepository.getReferenceById(adminUserId);

        String previousStatus = updateTargetEntityStatus(req.getEntityType(), req.getEntityId(), targetStatus, notes);
        req.setStatus(targetStatus);
        req.setReviewedBy(admin);
        req.setReviewedAt(Instant.now());
        req.setReviewNotes(notes);
        ApprovalRequest savedReq = approvalRequestRepository.save(req);

        writeAuditLog(admin, req.getAgency(), req.getEntityType(), req.getEntityId(), action, previousStatus, targetStatus.name(), notes);
        return approvalPresenter.toResponse(savedReq);
    }

    private AdminAuditLogResponse changeEntitySuspension(
            String entityTypeRaw,
            UUID entityId,
            UUID adminUserId,
            ApprovalStatus targetStatus,
            String action,
            String notes
    ) {
        ApprovalEntityType entityType = parseRequiredEntityType(entityTypeRaw);
        Agency owningAgency = resolveOwningAgency(entityType, entityId);
        ensureNotSelfApproval(owningAgency, null, adminUserId);

        String previousStatus = updateTargetEntityStatus(entityType, entityId, targetStatus, notes);
        User admin = userRepository.getReferenceById(adminUserId);
        AdminAuditLog savedLog = writeAuditLog(
                admin,
                owningAgency,
                entityType,
                entityId,
                action,
                previousStatus,
                targetStatus.name(),
                notes
        );
        return AdminAuditLogResponse.from(savedLog);
    }

    private void ensureNotSelfApproval(Agency agency, User submittedBy, UUID adminUserId) {
        if (submittedBy != null && submittedBy.getId().equals(adminUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SELF_APPROVAL_FORBIDDEN", "A submitter cannot review their own request.");
        }
        if (agency != null && agencyMemberRepository.existsByAgencyIdAndUserIdAndActiveTrue(agency.getId(), adminUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SELF_APPROVAL_FORBIDDEN", "An agency member cannot review or approve their own agency's submissions.");
        }
    }

    private Agency resolveOwningAgency(ApprovalEntityType entityType, UUID entityId) {
        return switch (entityType) {
            case AGENCY -> agencyRepository.findById(entityId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENCY_NOT_FOUND", "Agency not found."));
            case VEHICLE -> vehicleRepository.findById(entityId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VEHICLE_NOT_FOUND", "Vehicle not found."))
                    .getAgency();
            case ROUTE -> routeRepository.findById(entityId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ROUTE_NOT_FOUND", "Route not found."))
                    .getAgency();
        };
    }

    private String updateTargetEntityStatus(
            ApprovalEntityType entityType,
            UUID entityId,
            ApprovalStatus nextStatus,
            String notes
    ) {
        return switch (entityType) {
            case AGENCY -> {
                Agency agency = agencyRepository.findById(entityId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENCY_NOT_FOUND", "Agency not found."));
                String prev = agency.getApprovalStatus().name();
                agency.setApprovalStatus(nextStatus);
                agency.setReviewNotes(notes);
                agencyRepository.save(agency);
                yield prev;
            }
            case VEHICLE -> {
                Vehicle vehicle = vehicleRepository.findById(entityId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VEHICLE_NOT_FOUND", "Vehicle not found."));
                String prev = vehicle.getApprovalStatus().name();
                vehicle.setApprovalStatus(nextStatus);
                vehicle.setReviewNotes(notes);
                vehicleRepository.save(vehicle);
                yield prev;
            }
            case ROUTE -> {
                Route route = routeRepository.findById(entityId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ROUTE_NOT_FOUND", "Route not found."));
                String prev = route.getApprovalStatus().name();
                route.setApprovalStatus(nextStatus);
                route.setReviewNotes(notes);
                routeRepository.save(route);
                yield prev;
            }
        };
    }

    private AdminAuditLog writeAuditLog(
            User actor,
            Agency agency,
            ApprovalEntityType entityType,
            UUID entityId,
            String action,
            String previousStatus,
            String newStatus,
            String notes
    ) {
        AdminAuditLog log = new AdminAuditLog();
        log.setActorUser(actor);
        log.setAgency(agency);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setAction(action);
        log.setPreviousStatus(previousStatus);
        log.setNewStatus(newStatus);
        log.setNotes(notes);
        return auditLogRepository.save(log);
    }

    private AgencyTripResponse toTripResponse(Trip trip) {
        long total = tripSeatRepository.countByTripId(trip.getId());
        long available = tripSeatRepository.countByTripIdAndStatus(trip.getId(), TripSeatStatus.AVAILABLE);
        long booked = tripSeatRepository.countByTripIdAndStatus(trip.getId(), TripSeatStatus.BOOKED);
        return AgencyTripResponse.from(trip, total, available, booked);
    }

    private String requireReason(AdminDecisionRequest request, String message) {
        String text = request != null ? request.effectiveNotes() : null;
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REVIEW_REASON_REQUIRED", message);
        }
        return text;
    }

    private ApprovalStatus parseOptionalStatus(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return ApprovalStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS_FILTER", "Invalid approval status: " + raw);
        }
    }

    private ApprovalEntityType parseOptionalEntityType(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return parseRequiredEntityType(raw);
    }

    private ApprovalEntityType parseRequiredEntityType(String raw) {
        try {
            return ApprovalEntityType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTITY_TYPE", "Entity type must be AGENCY, VEHICLE, or ROUTE.");
        }
    }
}
