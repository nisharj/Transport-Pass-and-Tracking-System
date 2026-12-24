package com.loop.backend.vehicle;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "vehicle_seats")
public class VehicleSeat {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false)
    private Vehicle vehicle;

    @Column(name = "seat_code", nullable = false, length = 16)
    private String seatCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SeatDeck deck = SeatDeck.LOWER;

    @Column(name = "row_index", nullable = false)
    private int rowIndex;

    @Column(name = "col_index", nullable = false)
    private int colIndex;

    @Enumerated(EnumType.STRING)
    @Column(name = "seat_kind", nullable = false, length = 16)
    private SeatKind seatKind = SeatKind.SEATER;

    @Column(name = "is_window", nullable = false)
    private boolean window = false;

    @Column(name = "base_price_delta", nullable = false, precision = 12, scale = 2)
    private BigDecimal basePriceDelta = BigDecimal.ZERO;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "adjacent_seat_id")
    private VehicleSeat adjacentSeat;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Vehicle getVehicle() {
        return vehicle;
    }

    public void setVehicle(Vehicle vehicle) {
        this.vehicle = vehicle;
    }

    public String getSeatCode() {
        return seatCode;
    }

    public void setSeatCode(String seatCode) {
        this.seatCode = seatCode;
    }

    public SeatDeck getDeck() {
        return deck;
    }

    public void setDeck(SeatDeck deck) {
        this.deck = deck;
    }

    public int getRowIndex() {
        return rowIndex;
    }

    public void setRowIndex(int rowIndex) {
        this.rowIndex = rowIndex;
    }

    public int getColIndex() {
        return colIndex;
    }

    public void setColIndex(int colIndex) {
        this.colIndex = colIndex;
    }

    public SeatKind getSeatKind() {
        return seatKind;
    }

    public void setSeatKind(SeatKind seatKind) {
        this.seatKind = seatKind;
    }

    public boolean isWindow() {
        return window;
    }

    public void setWindow(boolean window) {
        this.window = window;
    }

    public BigDecimal getBasePriceDelta() {
        return basePriceDelta;
    }

    public void setBasePriceDelta(BigDecimal basePriceDelta) {
        this.basePriceDelta = basePriceDelta;
    }

    public VehicleSeat getAdjacentSeat() {
        return adjacentSeat;
    }

    public void setAdjacentSeat(VehicleSeat adjacentSeat) {
        this.adjacentSeat = adjacentSeat;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
