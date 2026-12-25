package com.loop.backend.driver;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DriverRepository extends JpaRepository<Driver, UUID> {

    List<Driver> findByAgencyIdOrderByCreatedAtDesc(UUID agencyId);

    Optional<Driver> findByIdAndAgencyId(UUID id, UUID agencyId);

    boolean existsByAgencyIdAndLicenseNumberIgnoreCase(UUID agencyId, String licenseNumber);

    boolean existsByAgencyIdAndLicenseNumberIgnoreCaseAndIdNot(UUID agencyId, String licenseNumber, UUID id);

    long countByAgencyId(UUID agencyId);

    long countByAgencyIdAndActiveTrue(UUID agencyId);
}
