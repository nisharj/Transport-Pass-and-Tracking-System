package com.loop.backend.route;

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

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "route_stops")
public class RouteStop {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "route_id", nullable = false)
    private Route route;

    @Column(name = "stop_order", nullable = false)
    private int stopOrder;

    @Column(name = "stop_name", nullable = false, length = 160)
    private String stopName;

    @Column(length = 200)
    private String landmark;

    @Column(length = 255)
    private String address;

    private Double lat;

    private Double lng;

    @Column(name = "offset_mins", nullable = false)
    private int offsetMins = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "stop_role", nullable = false, length = 24)
    private StopRole stopRole = StopRole.BOTH;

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

    public Route getRoute() {
        return route;
    }

    public void setRoute(Route route) {
        this.route = route;
    }

    public int getStopOrder() {
        return stopOrder;
    }

    public void setStopOrder(int stopOrder) {
        this.stopOrder = stopOrder;
    }

    public String getStopName() {
        return stopName;
    }

    public void setStopName(String stopName) {
        this.stopName = stopName;
    }

    public String getLandmark() {
        return landmark;
    }

    public void setLandmark(String landmark) {
        this.landmark = landmark;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public Double getLat() {
        return lat;
    }

    public void setLat(Double lat) {
        this.lat = lat;
    }

    public Double getLng() {
        return lng;
    }

    public void setLng(Double lng) {
        this.lng = lng;
    }

    public int getOffsetMins() {
        return offsetMins;
    }

    public void setOffsetMins(int offsetMins) {
        this.offsetMins = offsetMins;
    }

    public StopRole getStopRole() {
        return stopRole;
    }

    public void setStopRole(StopRole stopRole) {
        this.stopRole = stopRole;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
