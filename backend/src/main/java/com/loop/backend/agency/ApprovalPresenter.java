package com.loop.backend.agency;

import com.loop.backend.agency.dto.ApprovalRequestResponse;
import com.loop.backend.route.Route;
import com.loop.backend.route.RouteRepository;
import com.loop.backend.vehicle.Vehicle;
import com.loop.backend.vehicle.VehicleRepository;
import org.springframework.stereotype.Component;

@Component
public class ApprovalPresenter {

    private final AgencyRepository agencyRepository;
    private final VehicleRepository vehicleRepository;
    private final RouteRepository routeRepository;

    public ApprovalPresenter(
            AgencyRepository agencyRepository,
            VehicleRepository vehicleRepository,
            RouteRepository routeRepository
    ) {
        this.agencyRepository = agencyRepository;
        this.vehicleRepository = vehicleRepository;
        this.routeRepository = routeRepository;
    }

    public ApprovalRequestResponse toResponse(ApprovalRequest req) {
        String entityLabel = req.getAgency().getName();
        String entityStatus = req.getStatus().name();

        switch (req.getEntityType()) {
            case AGENCY -> {
                Agency agency = agencyRepository.findById(req.getEntityId()).orElse(req.getAgency());
                entityLabel = agency.getName() + " (" + agency.getRegistrationNumber() + ")";
                entityStatus = agency.getApprovalStatus().name();
            }
            case VEHICLE -> {
                Vehicle vehicle = vehicleRepository.findById(req.getEntityId()).orElse(null);
                if (vehicle != null) {
                    entityLabel = vehicle.getRegistrationNo() + " · " + vehicle.getBusType();
                    entityStatus = vehicle.getApprovalStatus().name();
                } else {
                    entityLabel = "Vehicle " + req.getEntityId();
                }
            }
            case ROUTE -> {
                Route route = routeRepository.findById(req.getEntityId()).orElse(null);
                if (route != null) {
                    entityLabel = route.getRouteCode() + " · " + route.getOriginCity() + " → " + route.getDestinationCity();
                    entityStatus = route.getApprovalStatus().name();
                } else {
                    entityLabel = "Route " + req.getEntityId();
                }
            }
        }

        return ApprovalRequestResponse.from(req, entityLabel, entityStatus);
    }
}
