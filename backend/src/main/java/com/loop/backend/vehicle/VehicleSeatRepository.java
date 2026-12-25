package com.loop.backend.vehicle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface VehicleSeatRepository extends JpaRepository<VehicleSeat, UUID> {

    List<VehicleSeat> findByVehicleIdOrderByDeckAscRowIndexAscColIndexAsc(UUID vehicleId);

    void deleteByVehicleId(UUID vehicleId);
}
