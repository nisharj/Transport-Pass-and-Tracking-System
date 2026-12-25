package com.loop.backend.agency;

import com.loop.backend.agency.dto.AgencyBookingResponse;
import com.loop.backend.agency.dto.AgencyProfileUpdateRequest;
import com.loop.backend.agency.dto.AgencyStatsResponse;
import com.loop.backend.agency.dto.AgencySummaryResponse;
import com.loop.backend.agency.dto.AgencyTripResponse;
import com.loop.backend.agency.dto.ApprovalRequestResponse;
import com.loop.backend.agency.dto.DriverResponse;
import com.loop.backend.agency.dto.DriverSaveRequest;
import com.loop.backend.agency.dto.RouteResponse;
import com.loop.backend.agency.dto.RouteSaveRequest;
import com.loop.backend.agency.dto.TripCreateRequest;
import com.loop.backend.agency.dto.TripUpdateRequest;
import com.loop.backend.agency.dto.VehicleResponse;
import com.loop.backend.agency.dto.VehicleSaveRequest;
import com.loop.backend.booking.Booking;
import com.loop.backend.booking.BookingRepository;
import com.loop.backend.booking.BookingStatus;
import com.loop.backend.common.ApiException;
import com.loop.backend.common.PhoneNormalizer;
import com.loop.backend.driver.Driver;
import com.loop.backend.driver.DriverRepository;
import com.loop.backend.route.Route;
import com.loop.backend.route.RouteRepository;
import com.loop.backend.route.RouteStop;
import com.loop.backend.route.RouteStopRepository;
import com.loop.backend.route.RouteType;
import com.loop.backend.route.StopRole;
import com.loop.backend.security.OwnershipGuard;
import com.loop.backend.trip.GenderRestriction;
import com.loop.backend.trip.Trip;
import com.loop.backend.trip.TripRepository;
import com.loop.backend.trip.TripSeat;
import com.loop.backend.trip.TripSeatRepository;
import com.loop.backend.trip.TripSeatStatus;
import com.loop.backend.trip.TripStatus;
import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import com.loop.backend.vehicle.SeatDeck;
import com.loop.backend.vehicle.SeatKind;
import com.loop.backend.vehicle.Vehicle;
import com.loop.backend.vehicle.VehicleAmenitiesCodec;
import com.loop.backend.vehicle.VehicleRepository;
import com.loop.backend.vehicle.VehicleSeat;
import com.loop.backend.vehicle.VehicleSeatRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class AgencyOperationsService {

    private final OwnershipGuard ownershipGuard;
    private final AgencyRepository agencyRepository;
    private final ApprovalRequestRepository approvalRequestRepository;
    private final ApprovalPresenter approvalPresenter;
    private final VehicleRepository vehicleRepository;
    private final VehicleSeatRepository vehicleSeatRepository;
    private final VehicleAmenitiesCodec amenitiesCodec;
    private final DriverRepository driverRepository;
    private final RouteRepository routeRepository;
    private final RouteStopRepository routeStopRepository;
    private final TripRepository tripRepository;
    private final TripSeatRepository tripSeatRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;

    public AgencyOperationsService(
            OwnershipGuard ownershipGuard,
            AgencyRepository agencyRepository,
            ApprovalRequestRepository approvalRequestRepository,
            ApprovalPresenter approvalPresenter,
            VehicleRepository vehicleRepository,
            VehicleSeatRepository vehicleSeatRepository,
            VehicleAmenitiesCodec amenitiesCodec,
            DriverRepository driverRepository,
            RouteRepository routeRepository,
            RouteStopRepository routeStopRepository,
            TripRepository tripRepository,
            TripSeatRepository tripSeatRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository
    ) {
        this.ownershipGuard = ownershipGuard;
        this.agencyRepository = agencyRepository;
        this.approvalRequestRepository = approvalRequestRepository;
        this.approvalPresenter = approvalPresenter;
        this.vehicleRepository = vehicleRepository;
        this.vehicleSeatRepository = vehicleSeatRepository;
        this.amenitiesCodec = amenitiesCodec;
        this.driverRepository = driverRepository;
        this.routeRepository = routeRepository;
        this.routeStopRepository = routeStopRepository;
        this.tripRepository = tripRepository;
        this.tripSeatRepository = tripSeatRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public AgencySummaryResponse getProfile(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return AgencySummaryResponse.from(member);
    }

    @Transactional
    public AgencySummaryResponse updateProfile(UUID userId, AgencyProfileUpdateRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();

        if (agency.getApprovalStatus() == ApprovalStatus.SUSPENDED && Boolean.TRUE.equals(request.resubmit())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "ENTITY_SUSPENDED",
                    "A suspended agency must be reactivated by a platform administrator."
            );
        }

        agency.setName(request.name().trim());
        agency.setContactPhone(PhoneNormalizer.normalize(request.contactPhone()));
        agency.setContactEmail(request.contactEmail().trim().toLowerCase(Locale.ROOT));
        agency.setCity(request.city().trim());
        if (request.femaleAdjacentPolicyEnabled() != null) {
            agency.setFemaleAdjacentPolicyEnabled(request.femaleAdjacentPolicyEnabled());
        }

        boolean shouldResubmit = agency.getApprovalStatus() != ApprovalStatus.SUSPENDED && (
                Boolean.TRUE.equals(request.resubmit())
                        || agency.getApprovalStatus() == ApprovalStatus.REJECTED
                        || agency.getApprovalStatus() == ApprovalStatus.CORRECTION_REQUIRED
        );

        if (shouldResubmit) {
            agency.setApprovalStatus(ApprovalStatus.PENDING);
            agency.setReviewNotes(null);
            createApprovalRequest(agency, ApprovalEntityType.AGENCY, agency.getId(), member.getUser());
        }

        agencyRepository.save(agency);
        return AgencySummaryResponse.from(member);
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestResponse> listApprovals(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return approvalRequestRepository.findByAgencyIdOrderBySubmittedAtDesc(member.getAgency().getId())
                .stream()
                .map(approvalPresenter::toResponse)
                .toList();
    }

    // ── Vehicles & Seat Layouts ──────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<VehicleResponse> listVehicles(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return vehicleRepository.findByAgencyIdOrderByCreatedAtDesc(member.getAgency().getId())
                .stream()
                .map(this::toVehicleResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleResponse getVehicle(UUID userId, UUID vehicleId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Vehicle vehicle = requireOwnedVehicle(vehicleId, member.getAgency().getId());
        return toVehicleResponse(vehicle);
    }

    @Transactional
    public VehicleResponse createVehicle(UUID userId, VehicleSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();

        String regNo = normalizeRegNo(request.registrationNo());
        if (vehicleRepository.existsByRegistrationNoIgnoreCase(regNo)) {
            throw new ApiException(HttpStatus.CONFLICT, "VEHICLE_EXISTS", "A vehicle with this registration number already exists.");
        }

        String layout = normalizeLayoutType(request.layoutType());
        boolean hasUpperDeck = Boolean.TRUE.equals(request.hasUpperDeck());

        Vehicle vehicle = new Vehicle();
        vehicle.setAgency(agency);
        vehicle.setRegistrationNo(regNo);
        vehicle.setBusType(request.busType().trim());
        vehicle.setLayoutType(layout);
        vehicle.setHasUpperDeck(hasUpperDeck);
        vehicle.setTotalCapacity(request.totalCapacity());
        vehicle.setAmenitiesJson(amenitiesCodec.encode(request.amenities()));
        vehicle.setDocumentsRef(trimOrNull(request.documentsRef()));
        vehicle.setApprovalStatus(ApprovalStatus.PENDING);
        vehicle.setActive(request.active() == null || request.active());

        Vehicle saved = vehicleRepository.save(vehicle);
        List<VehicleSeat> savedSeats = persistVehicleSeats(saved, layout, hasUpperDeck, request.totalCapacity(), request.seats());
        createApprovalRequest(agency, ApprovalEntityType.VEHICLE, saved.getId(), member.getUser());
        return VehicleResponse.from(saved, amenitiesCodec.decode(saved.getAmenitiesJson()), savedSeats);
    }

    @Transactional
    public VehicleResponse updateVehicle(UUID userId, UUID vehicleId, VehicleSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();
        Vehicle vehicle = requireOwnedVehicle(vehicleId, agency.getId());

        if (vehicle.getApprovalStatus() == ApprovalStatus.SUSPENDED && Boolean.TRUE.equals(request.resubmit())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ENTITY_SUSPENDED", "Suspended vehicles must be reactivated by an administrator.");
        }

        String regNo = normalizeRegNo(request.registrationNo());
        if (vehicleRepository.existsByRegistrationNoIgnoreCaseAndIdNot(regNo, vehicleId)) {
            throw new ApiException(HttpStatus.CONFLICT, "VEHICLE_EXISTS", "Another vehicle already uses this registration number.");
        }

        String layout = normalizeLayoutType(request.layoutType());
        boolean hasUpperDeck = Boolean.TRUE.equals(request.hasUpperDeck());
        boolean inUseByTrips = tripRepository.existsByVehicleId(vehicleId);

        boolean structuralChanged = !regNo.equalsIgnoreCase(vehicle.getRegistrationNo())
                || !vehicle.getBusType().equals(request.busType().trim())
                || !vehicle.getLayoutType().equals(layout)
                || vehicle.isHasUpperDeck() != hasUpperDeck
                || vehicle.getTotalCapacity() != request.totalCapacity()
                || (request.seats() != null && !request.seats().isEmpty());

        if (inUseByTrips && (
                !vehicle.getLayoutType().equals(layout)
                        || vehicle.isHasUpperDeck() != hasUpperDeck
                        || vehicle.getTotalCapacity() != request.totalCapacity()
                        || (request.seats() != null && !request.seats().isEmpty())
        )) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "VEHICLE_IN_USE",
                    "Cannot replace seat geometry on a vehicle with scheduled trips."
            );
        }

        vehicle.setRegistrationNo(regNo);
        vehicle.setBusType(request.busType().trim());
        vehicle.setLayoutType(layout);
        vehicle.setHasUpperDeck(hasUpperDeck);
        vehicle.setTotalCapacity(request.totalCapacity());
        vehicle.setAmenitiesJson(amenitiesCodec.encode(request.amenities()));
        vehicle.setDocumentsRef(trimOrNull(request.documentsRef()));
        if (request.active() != null) {
            vehicle.setActive(request.active());
        }

        boolean shouldResubmit = vehicle.getApprovalStatus() != ApprovalStatus.SUSPENDED && (
                Boolean.TRUE.equals(request.resubmit())
                        || vehicle.getApprovalStatus() == ApprovalStatus.REJECTED
                        || vehicle.getApprovalStatus() == ApprovalStatus.CORRECTION_REQUIRED
                        || (vehicle.getApprovalStatus() == ApprovalStatus.APPROVED && structuralChanged)
        );
        if (shouldResubmit) {
            vehicle.setApprovalStatus(ApprovalStatus.PENDING);
            vehicle.setReviewNotes(null);
            createApprovalRequest(agency, ApprovalEntityType.VEHICLE, vehicle.getId(), member.getUser());
        }

        Vehicle saved = vehicleRepository.save(vehicle);
        List<VehicleSeat> seats;
        if (!inUseByTrips) {
            vehicleSeatRepository.deleteByVehicleId(vehicleId);
            vehicleSeatRepository.flush();
            seats = persistVehicleSeats(saved, layout, hasUpperDeck, request.totalCapacity(), request.seats());
        } else {
            seats = vehicleSeatRepository.findByVehicleIdOrderByDeckAscRowIndexAscColIndexAsc(vehicleId);
        }
        return VehicleResponse.from(saved, amenitiesCodec.decode(saved.getAmenitiesJson()), seats);
    }

    // ── Drivers (Agency-managed only) ────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<DriverResponse> listDrivers(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return driverRepository.findByAgencyIdOrderByCreatedAtDesc(member.getAgency().getId())
                .stream()
                .map(DriverResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public DriverResponse getDriver(UUID userId, UUID driverId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return DriverResponse.from(requireOwnedDriver(driverId, member.getAgency().getId()));
    }

    @Transactional
    public DriverResponse createDriver(UUID userId, DriverSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();

        String license = request.licenseNumber().trim().toUpperCase(Locale.ROOT);
        if (driverRepository.existsByAgencyIdAndLicenseNumberIgnoreCase(agency.getId(), license)) {
            throw new ApiException(HttpStatus.CONFLICT, "DRIVER_LICENSE_EXISTS", "A driver with this license number already exists in your agency.");
        }

        Driver driver = new Driver();
        driver.setAgency(agency);
        driver.setFullName(request.fullName().trim());
        driver.setPhone(PhoneNormalizer.normalize(request.phone()));
        driver.setLicenseNumber(license);
        driver.setLicenseExpiry(request.licenseExpiry());
        driver.setActive(request.active() == null || request.active());
        return DriverResponse.from(driverRepository.save(driver));
    }

    @Transactional
    public DriverResponse updateDriver(UUID userId, UUID driverId, DriverSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();
        Driver driver = requireOwnedDriver(driverId, agency.getId());

        String license = request.licenseNumber().trim().toUpperCase(Locale.ROOT);
        if (driverRepository.existsByAgencyIdAndLicenseNumberIgnoreCaseAndIdNot(agency.getId(), license, driverId)) {
            throw new ApiException(HttpStatus.CONFLICT, "DRIVER_LICENSE_EXISTS", "Another driver already uses this license number.");
        }

        driver.setFullName(request.fullName().trim());
        driver.setPhone(PhoneNormalizer.normalize(request.phone()));
        driver.setLicenseNumber(license);
        driver.setLicenseExpiry(request.licenseExpiry());
        if (request.active() != null) {
            driver.setActive(request.active());
        }
        return DriverResponse.from(driverRepository.save(driver));
    }

    // ── Routes & Ordered Stops ───────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<RouteResponse> listRoutes(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return routeRepository.findByAgencyIdOrderByCreatedAtDesc(member.getAgency().getId())
                .stream()
                .map(this::toRouteResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public RouteResponse getRoute(UUID userId, UUID routeId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Route route = requireOwnedRoute(routeId, member.getAgency().getId());
        return toRouteResponse(route);
    }

    @Transactional
    public RouteResponse createRoute(UUID userId, RouteSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();

        String routeCode = request.routeCode().trim().toUpperCase(Locale.ROOT);
        if (routeRepository.existsByAgencyIdAndRouteCodeIgnoreCase(agency.getId(), routeCode)) {
            throw new ApiException(HttpStatus.CONFLICT, "ROUTE_CODE_EXISTS", "A route with this code already exists in your agency.");
        }
        validateRouteCitiesAndStops(request);

        Route route = new Route();
        route.setAgency(agency);
        route.setRouteCode(routeCode);
        route.setOriginCity(request.originCity().trim());
        route.setDestinationCity(request.destinationCity().trim());
        route.setRouteType(parseRouteType(request.routeType()));
        route.setDistanceKm(request.distanceKm() != null ? request.distanceKm() : BigDecimal.ZERO);
        route.setEstimatedDurationMins(request.estimatedDurationMins());
        route.setBaseFare(request.baseFare());
        route.setPolylineGeojson(trimOrNull(request.polylineGeojson()));
        route.setApprovalStatus(ApprovalStatus.PENDING);

        Route saved = routeRepository.save(route);
        List<RouteStop> stops = persistRouteStops(saved, request.stops());
        createApprovalRequest(agency, ApprovalEntityType.ROUTE, saved.getId(), member.getUser());
        return RouteResponse.from(saved, stops);
    }

    @Transactional
    public RouteResponse updateRoute(UUID userId, UUID routeId, RouteSaveRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();
        Route route = requireOwnedRoute(routeId, agency.getId());

        if (route.getApprovalStatus() == ApprovalStatus.SUSPENDED && Boolean.TRUE.equals(request.resubmit())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ENTITY_SUSPENDED", "Suspended routes must be reactivated by an administrator.");
        }

        String routeCode = request.routeCode().trim().toUpperCase(Locale.ROOT);
        if (routeRepository.existsByAgencyIdAndRouteCodeIgnoreCaseAndIdNot(agency.getId(), routeCode, routeId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ROUTE_CODE_EXISTS", "Another route already uses this code.");
        }
        validateRouteCitiesAndStops(request);

        boolean inUseByTrips = tripRepository.existsByRouteId(routeId);
        route.setRouteCode(routeCode);
        route.setOriginCity(request.originCity().trim());
        route.setDestinationCity(request.destinationCity().trim());
        route.setRouteType(parseRouteType(request.routeType()));
        route.setDistanceKm(request.distanceKm() != null ? request.distanceKm() : BigDecimal.ZERO);
        route.setEstimatedDurationMins(request.estimatedDurationMins());
        route.setBaseFare(request.baseFare());
        route.setPolylineGeojson(trimOrNull(request.polylineGeojson()));

        if (route.getApprovalStatus() != ApprovalStatus.SUSPENDED && (
                Boolean.TRUE.equals(request.resubmit())
                        || route.getApprovalStatus() == ApprovalStatus.REJECTED
                        || route.getApprovalStatus() == ApprovalStatus.CORRECTION_REQUIRED
                        || route.getApprovalStatus() == ApprovalStatus.APPROVED
        )) {
            route.setApprovalStatus(ApprovalStatus.PENDING);
            route.setReviewNotes(null);
            createApprovalRequest(agency, ApprovalEntityType.ROUTE, route.getId(), member.getUser());
        }

        Route saved = routeRepository.save(route);
        List<RouteStop> stops;
        if (!inUseByTrips) {
            routeStopRepository.deleteByRouteId(routeId);
            routeStopRepository.flush();
            stops = persistRouteStops(saved, request.stops());
        } else {
            stops = routeStopRepository.findByRouteIdOrderByStopOrderAsc(routeId);
        }
        return RouteResponse.from(saved, stops);
    }

    // ── Trip Publishing & Management ─────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<AgencyTripResponse> listTrips(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return tripRepository.findByAgencyIdOrderByScheduledDepartureAtDesc(member.getAgency().getId())
                .stream()
                .map(this::toAgencyTripResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AgencyTripResponse getTrip(UUID userId, UUID tripId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Trip trip = requireOwnedTrip(tripId, member.getAgency().getId());
        return toAgencyTripResponse(trip);
    }

    @Transactional
    public AgencyTripResponse createTrip(UUID userId, TripCreateRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();

        if (agency.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "AGENCY_NOT_APPROVED",
                    "Your agency must be approved before publishing trips. Current status: " + agency.getApprovalStatus()
            );
        }

        Route route = requireOwnedRoute(request.routeId(), agency.getId());
        if (route.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "ROUTE_NOT_APPROVED",
                    "Route must be approved before scheduling trips. Current status: " + route.getApprovalStatus()
            );
        }

        Vehicle vehicle = requireOwnedVehicle(request.vehicleId(), agency.getId());
        if (vehicle.getApprovalStatus() != ApprovalStatus.APPROVED || !vehicle.isActive()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "VEHICLE_NOT_APPROVED",
                    "Vehicle must be approved and active before scheduling trips."
            );
        }

        Driver driver = requireOwnedDriver(request.driverId(), agency.getId());
        if (!driver.isActive()) {
            throw new ApiException(HttpStatus.CONFLICT, "DRIVER_INACTIVE", "Assigned driver must be active.");
        }

        List<VehicleSeat> vehicleSeats = vehicleSeatRepository.findByVehicleIdOrderByDeckAscRowIndexAscColIndexAsc(vehicle.getId());
        if (vehicleSeats.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VEHICLE_NO_SEATS", "Vehicle must have at least one configured seat.");
        }

        Trip trip = new Trip();
        trip.setAgency(agency);
        trip.setRoute(route);
        trip.setVehicle(vehicle);
        trip.setDriver(driver);
        trip.setScheduledDepartureAt(request.scheduledDepartureAt());
        trip.setStatus(TripStatus.SCHEDULED);
        trip.setBaseFare(request.baseFare() != null ? request.baseFare() : route.getBaseFare());
        trip.setSimulated(false);
        Trip savedTrip = tripRepository.save(trip);

        List<TripSeat> tripSeats = new ArrayList<>(vehicleSeats.size());
        for (VehicleSeat vs : vehicleSeats) {
            TripSeat ts = new TripSeat();
            ts.setTrip(savedTrip);
            ts.setVehicleSeat(vs);
            ts.setSeatCode(vs.getSeatCode());
            BigDecimal computedFare = savedTrip.getBaseFare().add(vs.getBasePriceDelta() != null ? vs.getBasePriceDelta() : BigDecimal.ZERO);
            ts.setFare(computedFare.max(BigDecimal.ONE));
            ts.setStatus(TripSeatStatus.AVAILABLE);
            ts.setLockedGenderRestriction(GenderRestriction.NONE);
            tripSeats.add(ts);
        }
        tripSeatRepository.saveAll(tripSeats);

        return AgencyTripResponse.from(savedTrip, tripSeats.size(), tripSeats.size(), 0);
    }

    @Transactional
    public AgencyTripResponse updateTrip(UUID userId, UUID tripId, TripUpdateRequest request) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();
        Trip trip = requireOwnedTrip(tripId, agency.getId());

        if (request.driverId() != null) {
            Driver driver = requireOwnedDriver(request.driverId(), agency.getId());
            if (!driver.isActive()) {
                throw new ApiException(HttpStatus.CONFLICT, "DRIVER_INACTIVE", "Assigned driver must be active.");
            }
            trip.setDriver(driver);
        }
        if (request.revisedDepartureAt() != null) {
            trip.setRevisedDepartureAt(request.revisedDepartureAt());
        }
        if (request.delayReason() != null) {
            trip.setDelayReason(trimOrNull(request.delayReason()));
        }
        if (request.status() != null && !request.status().isBlank()) {
            TripStatus nextStatus = parseAllowedAgencyTripStatus(request.status());
            trip.setStatus(nextStatus);
        }

        Trip saved = tripRepository.save(trip);
        return toAgencyTripResponse(saved);
    }

    // ── Bookings & Stats ─────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<AgencyBookingResponse> listBookings(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        return bookingRepository.findByTripAgencyIdOrderByCreatedAtDesc(member.getAgency().getId())
                .stream()
                .map(AgencyBookingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public AgencyStatsResponse getStats(UUID userId) {
        AgencyMember member = ownershipGuard.requireMembership(userId);
        Agency agency = member.getAgency();
        UUID agencyId = agency.getId();

        List<Booking> bookings = bookingRepository.findByTripAgencyIdOrderByCreatedAtDesc(agencyId);
        BigDecimal confirmedRevenue = bookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                .map(Booking::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new AgencyStatsResponse(
                agency.getApprovalStatus().name(),
                vehicleRepository.countByAgencyId(agencyId),
                vehicleRepository.countByAgencyIdAndApprovalStatus(agencyId, ApprovalStatus.APPROVED),
                driverRepository.countByAgencyId(agencyId),
                driverRepository.countByAgencyIdAndActiveTrue(agencyId),
                routeRepository.countByAgencyId(agencyId),
                routeRepository.countByAgencyIdAndApprovalStatus(agencyId, ApprovalStatus.APPROVED),
                tripRepository.countByAgencyId(agencyId),
                tripRepository.countByAgencyIdAndStatusIn(agencyId, List.of(TripStatus.SCHEDULED, TripStatus.DELAYED, TripStatus.STARTED, TripStatus.IN_TRANSIT, TripStatus.RESUMED)),
                bookings.size(),
                confirmedRevenue
        );
    }

    // ── Private Helpers ──────────────────────────────────────────────────────

    private Vehicle requireOwnedVehicle(UUID vehicleId, UUID agencyId) {
        Vehicle vehicle = vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VEHICLE_NOT_FOUND", "Vehicle not found."));
        if (!vehicle.getAgency().getId().equals(agencyId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AGENCY_OWNERSHIP_REQUIRED", "You are not authorized to access vehicles belonging to another agency.");
        }
        return vehicle;
    }

    private Driver requireOwnedDriver(UUID driverId, UUID agencyId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DRIVER_NOT_FOUND", "Driver not found."));
        if (!driver.getAgency().getId().equals(agencyId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AGENCY_OWNERSHIP_REQUIRED", "You are not authorized to access drivers belonging to another agency.");
        }
        return driver;
    }

    private Route requireOwnedRoute(UUID routeId, UUID agencyId) {
        Route route = routeRepository.findById(routeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ROUTE_NOT_FOUND", "Route not found."));
        if (!route.getAgency().getId().equals(agencyId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AGENCY_OWNERSHIP_REQUIRED", "You are not authorized to access routes belonging to another agency.");
        }
        return route;
    }

    private Trip requireOwnedTrip(UUID tripId, UUID agencyId) {
        Trip trip = tripRepository.findWithDetailsById(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TRIP_NOT_FOUND", "Trip not found."));
        if (!trip.getAgency().getId().equals(agencyId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AGENCY_OWNERSHIP_REQUIRED", "You are not authorized to access trips belonging to another agency.");
        }
        return trip;
    }

    private void createApprovalRequest(Agency agency, ApprovalEntityType type, UUID entityId, User submittedBy) {
        User managedSubmitter = userRepository.getReferenceById(submittedBy.getId());
        ApprovalRequest req = new ApprovalRequest();
        req.setAgency(agency);
        req.setEntityType(type);
        req.setEntityId(entityId);
        req.setStatus(ApprovalStatus.PENDING);
        req.setSubmittedBy(managedSubmitter);
        approvalRequestRepository.save(req);
    }

    private VehicleResponse toVehicleResponse(Vehicle vehicle) {
        List<VehicleSeat> seats = vehicleSeatRepository.findByVehicleIdOrderByDeckAscRowIndexAscColIndexAsc(vehicle.getId());
        return VehicleResponse.from(vehicle, amenitiesCodec.decode(vehicle.getAmenitiesJson()), seats);
    }

    private RouteResponse toRouteResponse(Route route) {
        List<RouteStop> stops = routeStopRepository.findByRouteIdOrderByStopOrderAsc(route.getId());
        return RouteResponse.from(route, stops);
    }

    private AgencyTripResponse toAgencyTripResponse(Trip trip) {
        long total = tripSeatRepository.countByTripId(trip.getId());
        long available = tripSeatRepository.countByTripIdAndStatus(trip.getId(), TripSeatStatus.AVAILABLE);
        long booked = tripSeatRepository.countByTripIdAndStatus(trip.getId(), TripSeatStatus.BOOKED);
        return AgencyTripResponse.from(trip, total, available, booked);
    }

    private List<VehicleSeat> persistVehicleSeats(
            Vehicle vehicle,
            String layoutType,
            boolean hasUpperDeck,
            int totalCapacity,
            List<VehicleSaveRequest.SeatInput> seatInputs
    ) {
        List<VehicleSeat> seats = new ArrayList<>();
        Map<String, String> adjacencyLinks = new HashMap<>();

        if (seatInputs != null && !seatInputs.isEmpty()) {
            if (seatInputs.size() > totalCapacity) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEAT_CAPACITY", "Seat count cannot exceed totalCapacity.");
            }
            Set<String> seenCodes = new HashSet<>();
            int maxCol = "1+2".equals(layoutType) ? 2 : 3;

            for (VehicleSaveRequest.SeatInput input : seatInputs) {
                String code = input.seatCode().trim().toUpperCase(Locale.ROOT);
                if (!seenCodes.add(code)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "DUPLICATE_SEAT_CODE", "Duplicate seat code: " + code);
                }
                if (input.colIndex() > maxCol) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEAT_COLUMN", "Column index exceeds layout width for " + code);
                }
                SeatDeck deck = parseDeck(input.deck());
                if (deck == SeatDeck.UPPER && !hasUpperDeck) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "UPPER_DECK_DISABLED", "Upper deck seat provided while hasUpperDeck is false.");
                }
                VehicleSeat seat = new VehicleSeat();
                seat.setVehicle(vehicle);
                seat.setSeatCode(code);
                seat.setDeck(deck);
                seat.setRowIndex(input.rowIndex());
                seat.setColIndex(input.colIndex());
                seat.setSeatKind(parseSeatKind(input.seatKind()));
                seat.setWindow(input.window());
                seat.setBasePriceDelta(input.basePriceDelta() != null ? input.basePriceDelta() : BigDecimal.ZERO);
                seats.add(seat);
                if (input.adjacentSeatCode() != null && !input.adjacentSeatCode().isBlank()) {
                    adjacencyLinks.put(code, input.adjacentSeatCode().trim().toUpperCase(Locale.ROOT));
                }
            }
        } else {
            int colsPerRow = "1+2".equals(layoutType) ? 3 : 4;
            int lowerTarget = hasUpperDeck ? (int) Math.ceil(totalCapacity / 2.0) : totalCapacity;
            int upperTarget = totalCapacity - lowerTarget;

            generateDeckSeats(vehicle, SeatDeck.LOWER, layoutType, colsPerRow, lowerTarget, seats, adjacencyLinks);
            if (hasUpperDeck && upperTarget > 0) {
                generateDeckSeats(vehicle, SeatDeck.UPPER, layoutType, colsPerRow, upperTarget, seats, adjacencyLinks);
            }
        }

        List<VehicleSeat> persisted = vehicleSeatRepository.saveAll(seats);
        vehicleSeatRepository.flush();

        if (!adjacencyLinks.isEmpty()) {
            Map<String, VehicleSeat> byCode = new HashMap<>();
            for (VehicleSeat seat : persisted) {
                byCode.put(seat.getSeatCode(), seat);
            }
            for (VehicleSeat seat : persisted) {
                String partnerCode = adjacencyLinks.get(seat.getSeatCode());
                if (partnerCode != null) {
                    VehicleSeat partner = byCode.get(partnerCode);
                    if (partner == null) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ADJACENT_SEAT", "Adjacent seat not found: " + partnerCode);
                    }
                    validateSameSideAdjacency(layoutType, seat, partner);
                    seat.setAdjacentSeat(partner);
                }
            }
            persisted = vehicleSeatRepository.saveAll(persisted);
        }

        return persisted;
    }

    private void generateDeckSeats(
            Vehicle vehicle,
            SeatDeck deck,
            String layoutType,
            int colsPerRow,
            int count,
            List<VehicleSeat> out,
            Map<String, String> adjacencyLinks
    ) {
        String deckPrefix = deck == SeatDeck.LOWER ? "L" : "U";
        String[] colLetters = {"A", "B", "C", "D"};
        for (int i = 0; i < count; i++) {
            int row = i / colsPerRow;
            int col = i % colsPerRow;
            String code = "1+2".equals(layoutType)
                    ? deckPrefix + (i + 1)
                    : (deck == SeatDeck.UPPER ? "U" : "") + (row + 1) + colLetters[col];
            boolean isWindow = col == 0 || col == (colsPerRow - 1);
            SeatKind kind = ("1+2".equals(layoutType) || deck == SeatDeck.UPPER) ? SeatKind.SLEEPER : SeatKind.SEATER;

            VehicleSeat seat = new VehicleSeat();
            seat.setVehicle(vehicle);
            seat.setSeatCode(code);
            seat.setDeck(deck);
            seat.setRowIndex(row);
            seat.setColIndex(col);
            seat.setSeatKind(kind);
            seat.setWindow(isWindow);
            seat.setBasePriceDelta(deck == SeatDeck.UPPER ? BigDecimal.valueOf(50) : (isWindow && kind == SeatKind.SEATER ? BigDecimal.valueOf(20) : BigDecimal.ZERO));
            out.add(seat);

            if ("1+2".equals(layoutType)) {
                if (col == 2) {
                    String leftPartner = deckPrefix + i;
                    adjacencyLinks.put(code, leftPartner);
                    adjacencyLinks.put(leftPartner, code);
                }
            } else {
                if (col == 1 || col == 3) {
                    String leftPartner = (deck == SeatDeck.UPPER ? "U" : "") + (row + 1) + colLetters[col - 1];
                    adjacencyLinks.put(code, leftPartner);
                    adjacencyLinks.put(leftPartner, code);
                }
            }
        }
    }

    private void validateSameSideAdjacency(String layoutType, VehicleSeat a, VehicleSeat b) {
        if (a.getId().equals(b.getId()) || a.getDeck() != b.getDeck() || a.getRowIndex() != b.getRowIndex()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ADJACENT_SEAT", "Adjacent seats must share the same deck and row.");
        }
        int sideA = aisleSide(layoutType, a.getColIndex());
        int sideB = aisleSide(layoutType, b.getColIndex());
        if (sideA != sideB || Math.abs(a.getColIndex() - b.getColIndex()) != 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ADJACENT_SEAT", "Adjacent seats cannot cross the bus aisle.");
        }
    }

    private int aisleSide(String layoutType, int colIndex) {
        if ("1+2".equals(layoutType)) {
            return colIndex == 0 ? 0 : 1;
        }
        return colIndex <= 1 ? 0 : 1;
    }

    private void validateRouteCitiesAndStops(RouteSaveRequest request) {
        if (request.originCity().trim().equalsIgnoreCase(request.destinationCity().trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROUTE_CITIES", "Origin and destination cities must be different.");
        }
        if (request.stops().size() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INSUFFICIENT_STOPS", "A route must contain at least 2 stops.");
        }
        Set<Integer> orders = new HashSet<>();
        boolean hasBoarding = false;
        boolean hasDropping = false;
        for (RouteSaveRequest.StopInput stop : request.stops()) {
            if (!orders.add(stop.stopOrder())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "DUPLICATE_STOP_ORDER", "Duplicate stop order: " + stop.stopOrder());
            }
            StopRole role = parseStopRole(stop.stopRole());
            if (role == StopRole.BOARDING || role == StopRole.BOTH) hasBoarding = true;
            if (role == StopRole.DROPPING || role == StopRole.BOTH) hasDropping = true;
        }
        if (!hasBoarding || !hasDropping) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STOP_ROLES", "Route stops must cover at least one boarding point and one dropping point.");
        }
    }

    private List<RouteStop> persistRouteStops(Route route, List<RouteSaveRequest.StopInput> stopInputs) {
        List<RouteSaveRequest.StopInput> sorted = stopInputs.stream()
                .sorted(Comparator.comparingInt(RouteSaveRequest.StopInput::stopOrder))
                .toList();
        List<RouteStop> stops = new ArrayList<>(sorted.size());
        for (RouteSaveRequest.StopInput input : sorted) {
            RouteStop stop = new RouteStop();
            stop.setRoute(route);
            stop.setStopOrder(input.stopOrder());
            stop.setStopName(input.stopName().trim());
            stop.setLandmark(trimOrNull(input.landmark()));
            stop.setAddress(trimOrNull(input.address()));
            stop.setLat(input.lat());
            stop.setLng(input.lng());
            stop.setOffsetMins(input.offsetMins());
            stop.setStopRole(parseStopRole(input.stopRole()));
            stops.add(stop);
        }
        return routeStopRepository.saveAll(stops);
    }

    private String normalizeRegNo(String regNo) {
        return regNo.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private String normalizeLayoutType(String layoutType) {
        String cleaned = layoutType.trim();
        if (!"1+2".equals(cleaned) && !"2+2".equals(cleaned)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LAYOUT_TYPE", "Layout type must be '1+2' or '2+2'.");
        }
        return cleaned;
    }

    private SeatDeck parseDeck(String raw) {
        try {
            return SeatDeck.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEAT_DECK", "Seat deck must be LOWER or UPPER.");
        }
    }

    private SeatKind parseSeatKind(String raw) {
        try {
            return SeatKind.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEAT_KIND", "Seat kind must be SEATER or SLEEPER.");
        }
    }

    private RouteType parseRouteType(String raw) {
        if (raw == null || raw.isBlank()) {
            return RouteType.INTERCITY;
        }
        try {
            return RouteType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROUTE_TYPE", "Route type must be LOCAL or INTERCITY.");
        }
    }

    private StopRole parseStopRole(String raw) {
        try {
            return StopRole.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STOP_ROLE", "Stop role must be BOARDING, DROPPING, or BOTH.");
        }
    }

    private TripStatus parseAllowedAgencyTripStatus(String raw) {
        try {
            TripStatus status = TripStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
            if (status != TripStatus.SCHEDULED && status != TripStatus.DELAYED && status != TripStatus.CANCELLED) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TRIP_STATUS", "Phase 3 agency trip updates support SCHEDULED, DELAYED, or CANCELLED.");
            }
            return status;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TRIP_STATUS", "Invalid trip status: " + raw);
        }
    }

    private String trimOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
