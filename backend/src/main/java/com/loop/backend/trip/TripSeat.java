package com.loop.backend.trip;

import com.loop.backend.vehicle.VehicleSeat;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trip_seats")
public class TripSeat {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_seat_id", nullable = false)
    private VehicleSeat vehicleSeat;

    @Column(name = "seat_code", nullable = false, length = 16)
    private String seatCode;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal fare;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private TripSeatStatus status = TripSeatStatus.AVAILABLE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "active_hold_id")
    private SeatHold activeHold;

    @Enumerated(EnumType.STRING)
    @Column(name = "locked_gender_restriction", nullable = false, length = 24)
    private GenderRestriction lockedGenderRestriction = GenderRestriction.NONE;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        updatedAt = Instant.now();
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Trip getTrip() {
        return trip;
    }

    public void setTrip(Trip trip) {
        this.trip = trip;
    }

    public VehicleSeat getVehicleSeat() {
        return vehicleSeat;
    }

    public void setVehicleSeat(VehicleSeat vehicleSeat) {
        this.vehicleSeat = vehicleSeat;
    }

    public String getSeatCode() {
        return seatCode;
    }

    public void setSeatCode(String seatCode) {
        this.seatCode = seatCode;
    }

    public BigDecimal getFare() {
        return fare;
    }

    public void setFare(BigDecimal fare) {
        this.fare = fare;
    }

    public TripSeatStatus getStatus() {
        return status;
    }

    public void setStatus(TripSeatStatus status) {
        this.status = status;
    }

    public SeatHold getActiveHold() {
        return activeHold;
    }

    public void setActiveHold(SeatHold activeHold) {
        this.activeHold = activeHold;
    }

    public GenderRestriction getLockedGenderRestriction() {
        return lockedGenderRestriction;
    }

    public void setLockedGenderRestriction(GenderRestriction lockedGenderRestriction) {
        this.lockedGenderRestriction = lockedGenderRestriction;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
