package com.loop.backend.trip;

import com.loop.backend.common.ApiException;
import com.loop.backend.route.Route;
import com.loop.backend.route.RouteStop;
import com.loop.backend.route.RouteStopRepository;
import com.loop.backend.route.StopRole;
import com.loop.backend.trip.dto.PublicTripResponse;
import com.loop.backend.vehicle.SeatKind;
import com.loop.backend.vehicle.Vehicle;
import com.loop.backend.vehicle.VehicleAmenitiesCodec;
import com.loop.backend.vehicle.VehicleSeat;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PublicTripService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter TIME_24H = DateTimeFormatter.ofPattern("HH:mm", Locale.ENGLISH);
    private static final DateTimeFormatter TIME_12H = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter DATE_LABEL = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);
    private static final List<TripStatus> PUBLIC_ACTIVE_STATUSES = List.of(
            TripStatus.SCHEDULED,
            TripStatus.DELAYED,
            TripStatus.RESUMED
    );

    private final TripRepository tripRepository;
    private final TripSeatRepository tripSeatRepository;
    private final RouteStopRepository routeStopRepository;
    private final VehicleAmenitiesCodec amenitiesCodec;

    public PublicTripService(
            TripRepository tripRepository,
            TripSeatRepository tripSeatRepository,
            RouteStopRepository routeStopRepository,
            VehicleAmenitiesCodec amenitiesCodec
    ) {
        this.tripRepository = tripRepository;
        this.tripSeatRepository = tripSeatRepository;
        this.routeStopRepository = routeStopRepository;
        this.amenitiesCodec = amenitiesCodec;
    }

    @Transactional(readOnly = true)
    public List<PublicTripResponse> searchTrips(String fromCity, String toCity, String dateIso) {
        if (fromCity == null || fromCity.isBlank() || toCity == null || toCity.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SEARCH_CITIES_REQUIRED", "Both 'from' and 'to' cities are required.");
        }

        LocalDate travelDate = parseTravelDate(dateIso);
        Instant startInclusive = travelDate.atStartOfDay(IST).toInstant();
        Instant endExclusive = travelDate.plusDays(1).atStartOfDay(IST).toInstant();

        List<Trip> trips = tripRepository.searchApprovedTrips(
                fromCity.trim(),
                toCity.trim(),
                startInclusive,
                endExclusive,
                PUBLIC_ACTIVE_STATUSES
        );

        return trips.stream().map(this::toPublicResponse).toList();
    }

    @Transactional(readOnly = true)
    public PublicTripResponse getApprovedTrip(UUID tripId) {
        Trip trip = tripRepository.findPublicApprovedTrip(tripId, PUBLIC_ACTIVE_STATUSES)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TRIP_NOT_FOUND", "Approved bus trip not found."));
        return toPublicResponse(trip);
    }

    private PublicTripResponse toPublicResponse(Trip trip) {
        Route route = trip.getRoute();
        Vehicle vehicle = trip.getVehicle();
        List<RouteStop> routeStops = routeStopRepository.findByRouteIdOrderByStopOrderAsc(route.getId());
        List<TripSeat> tripSeats = tripSeatRepository.findByTripIdOrderBySeatCodeAsc(trip.getId());

        Instant effectiveDeparture = trip.getRevisedDepartureAt() != null
                ? trip.getRevisedDepartureAt()
                : trip.getScheduledDepartureAt();
        ZonedDateTime depIst = effectiveDeparture.atZone(IST);
        int durationMins = Math.max(10, route.getEstimatedDurationMins());
        ZonedDateTime arrIst = depIst.plusMinutes(durationMins);
        int departureMinutes = depIst.getHour() * 60 + depIst.getMinute();
        boolean arrivesNextDay = !depIst.toLocalDate().equals(arrIst.toLocalDate());

        List<PublicTripResponse.StopPointDto> boardingPoints = new ArrayList<>();
        List<PublicTripResponse.StopPointDto> droppingPoints = new ArrayList<>();
        for (RouteStop stop : routeStops) {
            ZonedDateTime stopTime = depIst.plusMinutes(stop.getOffsetMins());
            PublicTripResponse.StopPointDto dto = new PublicTripResponse.StopPointDto(
                    stop.getId().toString(),
                    stop.getStopName(),
                    stop.getLandmark() != null ? stop.getLandmark() : "",
                    stop.getAddress() != null ? stop.getAddress() : "",
                    stopTime.format(TIME_12H),
                    stopTime.format(DATE_LABEL),
                    stop.getOffsetMins(),
                    stop.getStopRole().name()
            );
            if (stop.getStopRole() == StopRole.BOARDING || stop.getStopRole() == StopRole.BOTH) {
                boardingPoints.add(dto);
            }
            if (stop.getStopRole() == StopRole.DROPPING || stop.getStopRole() == StopRole.BOTH) {
                droppingPoints.add(dto);
            }
        }

        List<PublicTripResponse.SeatDto> seatDtos = new ArrayList<>(tripSeats.size());
        int availableCount = 0;
        boolean hasSleeper = false;
        boolean hasSeater = false;
        for (TripSeat ts : tripSeats) {
            VehicleSeat vs = ts.getVehicleSeat();
            if (vs.getSeatKind() == SeatKind.SLEEPER) hasSleeper = true;
            if (vs.getSeatKind() == SeatKind.SEATER) hasSeater = true;

            String status;
            if (ts.getStatus() != TripSeatStatus.AVAILABLE) {
                status = "booked";
            } else if (ts.getLockedGenderRestriction() == GenderRestriction.FEMALE_ONLY) {
                status = "ladies";
                availableCount++;
            } else {
                status = "available";
                availableCount++;
            }

            seatDtos.add(new PublicTripResponse.SeatDto(
                    ts.getId().toString(),
                    ts.getSeatCode(),
                    vs.getDeck().name().toLowerCase(Locale.ROOT),
                    vs.getRowIndex(),
                    vs.getColIndex(),
                    vs.getSeatKind().name().toLowerCase(Locale.ROOT),
                    ts.getFare(),
                    status,
                    vs.isWindow()
            ));
        }

        String busTypeLower = vehicle.getBusType().toLowerCase(Locale.ROOT);
        boolean isAC = busTypeLower.contains("ac") && !busTypeLower.contains("non-ac") && !busTypeLower.contains("non ac");
        if (!hasSleeper && !hasSeater) {
            hasSleeper = busTypeLower.contains("sleeper");
            hasSeater = !hasSleeper || busTypeLower.contains("seater");
        }

        String agencyName = trip.getAgency().getName();
        String operatorShort = buildOperatorShort(agencyName);
        String operatorColor = pickOperatorColor(agencyName);
        List<String> amenities = amenitiesCodec.decode(vehicle.getAmenitiesJson());
        boolean liveTracking = amenities.stream().anyMatch(a -> a.toLowerCase(Locale.ROOT).contains("gps"));

        return new PublicTripResponse(
                trip.getId(),
                agencyName,
                operatorShort,
                operatorColor,
                vehicle.getBusType(),
                isAC,
                hasSleeper,
                hasSeater,
                vehicle.getLayoutType(),
                vehicle.isHasUpperDeck(),
                route.getOriginCity(),
                route.getDestinationCity(),
                depIst.format(TIME_24H),
                arrIst.format(TIME_24H),
                depIst.format(TIME_12H),
                arrIst.format(TIME_12H),
                departureMinutes,
                durationMins,
                formatDuration(durationMins),
                arrivesNextDay,
                trip.getBaseFare(),
                BigDecimal.ZERO,
                4.5,
                0,
                seatDtos.size(),
                availableCount,
                liveTracking,
                amenities,
                vehicle.getRegistrationNo(),
                route.getDistanceKm().doubleValue(),
                depIst.toLocalDate().toString(),
                effectiveDeparture.toString(),
                trip.getStatus().name(),
                boardingPoints,
                droppingPoints,
                seatDtos
        );
    }

    private LocalDate parseTravelDate(String dateIso) {
        if (dateIso == null || dateIso.isBlank()) {
            return LocalDate.now(IST);
        }
        try {
            return LocalDate.parse(dateIso.trim());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE", "Date must use YYYY-MM-DD format.");
        }
    }

    private String formatDuration(int mins) {
        int h = mins / 60;
        int m = mins % 60;
        return m == 0 ? h + "h" : h + "h " + m + "m";
    }

    private String buildOperatorShort(String name) {
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(4, parts[0].length())).toUpperCase(Locale.ROOT);
        }
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (!p.isEmpty() && sb.length() < 4) {
                sb.append(Character.toUpperCase(p.charAt(0)));
            }
        }
        return sb.toString();
    }

    private String pickOperatorColor(String name) {
        String[] palette = {"#006B60", "#0E4C92", "#7C3AED", "#B45309", "#0369A1", "#BE185D"};
        int idx = Math.floorMod(name.hashCode(), palette.length);
        return palette[idx];
    }
}
