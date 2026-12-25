package com.loop.backend.route;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RouteStopRepository extends JpaRepository<RouteStop, UUID> {

    List<RouteStop> findByRouteIdOrderByStopOrderAsc(UUID routeId);

    void deleteByRouteId(UUID routeId);
}
