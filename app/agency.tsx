import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBadge } from '@/components/portals/StatusBadge';
import { Masthead, transit } from '@/components/transit';
import { LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '@/utils/i18n';
import {
  agencyOpsApi,
  type AgencyBookingRecord,
  type AgencyStatsRecord,
  type AgencyTripRecord,
  type ApprovalRequestRecord,
  type DriverRecord,
  type RouteRecord,
  type RouteStopRecord,
  type VehicleRecord,
} from '@/utils/operationsApi';
import { hydrateSession, sessionStore, type AgencySummary } from '@/utils/session';

type TabKey = 'overview' | 'vehicles' | 'drivers' | 'routes' | 'trips';

const AMENITY_CHOICES = ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'];
const STOP_ROLES = ['BOARDING', 'DROPPING', 'BOTH'] as const;

function createEmptyStop(order: number, role: 'BOARDING' | 'DROPPING' | 'BOTH' = 'BOTH'): RouteStopRecord {
  return {
    stopOrder: order,
    stopName: '',
    landmark: '',
    offsetMins: order === 1 ? 0 : (order - 1) * 60,
    stopRole: role,
  };
}

function defaultDepartureInput(): string {
  const dt = new Date(Date.now() + 26 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} 10:00`;
}

function parseDepartureToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const withTz = /([zZ]|[+-]\d{2}:\d{2})$/.test(normalized) ? normalized : `${normalized}:00+05:30`;
  const ms = Date.parse(withTz);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

export default function AgencyWorkspaceScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<TabKey>('overview');
  const [agency, setAgency] = useState<AgencySummary | null>(sessionStore.getSession().agency ?? null);
  const [stats, setStats] = useState<AgencyStatsRecord | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [trips, setTrips] = useState<AgencyTripRecord[]>([]);
  const [bookings, setBookings] = useState<AgencyBookingRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Profile form
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileCity, setProfileCity] = useState('Coimbatore');
  const [profileFemalePolicy, setProfileFemalePolicy] = useState(false);

  // Vehicle form
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehRegNo, setVehRegNo] = useState('');
  const [vehBusType, setVehBusType] = useState('AC Semi-Sleeper (2+2)');
  const [vehLayout, setVehLayout] = useState<'1+2' | '2+2'>('2+2');
  const [vehUpperDeck, setVehUpperDeck] = useState(false);
  const [vehCapacity, setVehCapacity] = useState('36');
  const [vehAmenities, setVehAmenities] = useState<string[]>(['Live GPS', 'Charging Point']);
  const [vehDocsRef, setVehDocsRef] = useState('');

  // Driver form
  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);
  const [drvName, setDrvName] = useState('');
  const [drvPhone, setDrvPhone] = useState('');
  const [drvLicense, setDrvLicense] = useState('');
  const [drvExpiry, setDrvExpiry] = useState('2030-12-31');
  const [drvActive, setDrvActive] = useState(true);

  // Route form
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeCode, setRouteCode] = useState('');
  const [originCity, setOriginCity] = useState('Coimbatore');
  const [destinationCity, setDestinationCity] = useState('Ooty');
  const [routeType, setRouteType] = useState<'INTERCITY' | 'LOCAL'>('INTERCITY');
  const [distanceKm, setDistanceKm] = useState('85');
  const [durationMins, setDurationMins] = useState('180');
  const [baseFare, setBaseFare] = useState('140');
  const [routeStops, setRouteStops] = useState<RouteStopRecord[]>([
    { stopOrder: 1, stopName: 'Gandhipuram Bus Stand', landmark: 'Platform 2', offsetMins: 0, stopRole: 'BOARDING' },
    { stopOrder: 2, stopName: 'Ooty Central Bus Stand', landmark: 'Hill Bay 2', offsetMins: 180, stopRole: 'DROPPING' },
  ]);

  // Trip form
  const [tripRouteId, setTripRouteId] = useState('');
  const [tripVehicleId, setTripVehicleId] = useState('');
  const [tripDriverId, setTripDriverId] = useState('');
  const [tripDepartureInput, setTripDepartureInput] = useState(defaultDepartureInput);
  const [tripFareInput, setTripFareInput] = useState('');

  const syncProfileForm = useCallback((ag: AgencySummary) => {
    setProfileName(ag.name);
    setProfilePhone(ag.contactPhone);
    setProfileEmail(ag.contactEmail);
    setProfileCity(ag.city);
    setProfileFemalePolicy(ag.femaleAdjacentPolicyEnabled);
  }, []);

  const refreshAll = useCallback(async () => {
    setErrorMsg(null);
    const [agRes, statsRes, appRes, vehRes, drvRes, rtRes, trRes, bkRes] = await Promise.all([
      sessionStore.fetchMyAgency(),
      agencyOpsApi.getStats(),
      agencyOpsApi.listApprovals(),
      agencyOpsApi.listVehicles(),
      agencyOpsApi.listDrivers(),
      agencyOpsApi.listRoutes(),
      agencyOpsApi.listTrips(),
      agencyOpsApi.listBookings(),
    ]);

    if (agRes.ok) {
      setAgency(agRes.data);
      syncProfileForm(agRes.data);
    } else {
      setErrorMsg(agRes.message);
    }
    if (statsRes.ok) setStats(statsRes.data);
    if (appRes.ok) setApprovals(appRes.data);
    if (vehRes.ok) setVehicles(vehRes.data);
    if (drvRes.ok) setDrivers(drvRes.data);
    if (rtRes.ok) setRoutes(rtRes.data);
    if (trRes.ok) setTrips(trRes.data);
    if (bkRes.ok) setBookings(bkRes.data);
  }, [syncProfileForm]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await hydrateSession();
      if (!active) return;
      if (!session.isAuthenticated || !session.user?.roles.includes('AGENCY')) {
        router.replace('/login');
        return;
      }
      await refreshAll();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshAll, router]);

  const approvedRoutes = useMemo(() => routes.filter((r) => r.approvalStatus === 'APPROVED'), [routes]);
  const approvedVehicles = useMemo(() => vehicles.filter((v) => v.approvalStatus === 'APPROVED' && v.active), [vehicles]);
  const activeDrivers = useMemo(() => drivers.filter((d) => d.active), [drivers]);

  const handleSaveProfile = async (resubmit: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = await agencyOpsApi.updateProfile({
        name: profileName,
        contactPhone: profilePhone,
        contactEmail: profileEmail,
        city: profileCity,
        femaleAdjacentPolicyEnabled: profileFemalePolicy,
        resubmit,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setSuccessMsg(resubmit ? 'Agency profile updated and resubmitted for approval.' : 'Agency profile updated.');
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVehicle = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const capacity = Number(vehCapacity);
    if (!vehRegNo.trim() || !vehBusType.trim() || !Number.isFinite(capacity) || capacity < 1) {
      setErrorMsg('Enter vehicle registration number, bus type, and valid capacity.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        registrationNo: vehRegNo.trim(),
        busType: vehBusType.trim(),
        layoutType: vehLayout,
        hasUpperDeck: vehUpperDeck,
        totalCapacity: Math.floor(capacity),
        amenities: vehAmenities,
        documentsRef: vehDocsRef.trim() || undefined,
        active: true,
        resubmit: true,
      };
      const res = editingVehicleId
        ? await agencyOpsApi.updateVehicle(editingVehicleId, payload)
        : await agencyOpsApi.createVehicle(payload);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setEditingVehicleId(null);
      setVehRegNo('');
      setVehDocsRef('');
      setSuccessMsg('Vehicle saved and submitted for admin approval.');
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const startEditVehicle = (v: VehicleRecord) => {
    setEditingVehicleId(v.id);
    setVehRegNo(v.registrationNo);
    setVehBusType(v.busType);
    setVehLayout(v.layoutType === '1+2' ? '1+2' : '2+2');
    setVehUpperDeck(v.hasUpperDeck);
    setVehCapacity(String(v.totalCapacity));
    setVehAmenities(v.amenities);
    setVehDocsRef(v.documentsRef ?? '');
    setTab('vehicles');
  };

  const handleSaveDriver = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!drvName.trim() || !drvPhone.trim() || !drvLicense.trim()) {
      setErrorMsg('Enter driver name, phone, and license number.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        fullName: drvName.trim(),
        phone: drvPhone.trim(),
        licenseNumber: drvLicense.trim(),
        licenseExpiry: drvExpiry.trim() || null,
        active: drvActive,
      };
      const res = editingDriverId
        ? await agencyOpsApi.updateDriver(editingDriverId, payload)
        : await agencyOpsApi.createDriver(payload);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setEditingDriverId(null);
      setDrvName('');
      setDrvPhone('');
      setDrvLicense('');
      setSuccessMsg('Driver record saved.');
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const startEditDriver = (d: DriverRecord) => {
    setEditingDriverId(d.id);
    setDrvName(d.fullName);
    setDrvPhone(d.phone);
    setDrvLicense(d.licenseNumber);
    setDrvExpiry(d.licenseExpiry ?? '');
    setDrvActive(d.active);
    setTab('drivers');
  };

  const handleSaveRoute = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanedStops = routeStops.map((s, idx) => ({
      ...s,
      stopOrder: idx + 1,
      stopName: s.stopName.trim(),
      landmark: s.landmark?.trim() || undefined,
      offsetMins: Number(s.offsetMins) || 0,
    }));
    if (!routeCode.trim() || !originCity.trim() || !destinationCity.trim() || cleanedStops.some((s) => !s.stopName)) {
      setErrorMsg('Enter route code, origin, destination, and all stop names.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        routeCode: routeCode.trim(),
        originCity: originCity.trim(),
        destinationCity: destinationCity.trim(),
        routeType,
        distanceKm: Number(distanceKm) || 0,
        estimatedDurationMins: Number(durationMins) || 60,
        baseFare: Number(baseFare) || 100,
        resubmit: true,
        stops: cleanedStops,
      };
      const res = editingRouteId
        ? await agencyOpsApi.updateRoute(editingRouteId, payload)
        : await agencyOpsApi.createRoute(payload);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setEditingRouteId(null);
      setRouteCode('');
      setSuccessMsg('Route saved and submitted for admin approval.');
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const startEditRoute = (r: RouteRecord) => {
    setEditingRouteId(r.id);
    setRouteCode(r.routeCode);
    setOriginCity(r.originCity);
    setDestinationCity(r.destinationCity);
    setRouteType(r.routeType === 'LOCAL' ? 'LOCAL' : 'INTERCITY');
    setDistanceKm(String(r.distanceKm));
    setDurationMins(String(r.estimatedDurationMins));
    setBaseFare(String(r.baseFare));
    setRouteStops(r.stops.length >= 2 ? r.stops : [createEmptyStop(1, 'BOARDING'), createEmptyStop(2, 'DROPPING')]);
    setTab('routes');
  };

  const handlePublishTrip = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const chosenRouteId = tripRouteId || approvedRoutes[0]?.id || '';
    const chosenVehicleId = tripVehicleId || approvedVehicles[0]?.id || '';
    const chosenDriverId = tripDriverId || activeDrivers[0]?.id || '';
    const depIso = parseDepartureToIso(tripDepartureInput);

    if (!chosenRouteId || !chosenVehicleId || !chosenDriverId || !depIso) {
      setErrorMsg('Select an approved route, approved vehicle, active driver, and valid departure time (YYYY-MM-DD HH:mm).');
      return;
    }

    setBusy(true);
    try {
      const res = await agencyOpsApi.createTrip({
        routeId: chosenRouteId,
        vehicleId: chosenVehicleId,
        driverId: chosenDriverId,
        scheduledDepartureAt: depIso,
        baseFare: tripFareInput.trim() ? Number(tripFareInput) : undefined,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setTripFareInput('');
      setSuccessMsg('Trip published and visible in public passenger search.');
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleTripStatusChange = async (tripId: string, status: 'DELAYED' | 'CANCELLED') => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await agencyOpsApi.updateTrip(tripId, {
        status,
        delayReason: status === 'DELAYED' ? 'Operational delay reported by agency' : undefined,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setSuccessMsg(`Trip updated to ${status}.`);
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await sessionStore.logout();
    router.replace('/login');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={transit.blue} />
        <Text style={styles.loadingText}>Loading agency workspace...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Masthead style={styles.hero}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.badge}>AGENCY ACCOUNT</Text>
              <Text style={styles.heroTitle}>{agency?.name ?? 'Travel Agency'}</Text>
              <Text style={styles.heroSub}>
                {agency?.city ?? 'Coimbatore'} · {agency?.registrationNumber ?? ''}
              </Text>
            </View>
            <View style={styles.heroActions}>
              {agency ? <StatusBadge status={agency.approvalStatus} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Open profile')}
                style={styles.iconBtn}
                onPress={() => router.push('/profile')}
              >
                <Feather name="user" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        </Masthead>

        <View style={styles.body}>
          {agency?.reviewNotes ? (
            <View style={styles.feedbackCard}>
              <Ionicons name="chatbox-ellipses-outline" size={18} color="#9A3412" />
              <View style={{ flex: 1 }}>
                <Text style={styles.feedbackTitle}>Admin Review Feedback</Text>
                <Text style={styles.feedbackBody}>{agency.reviewNotes}</Text>
              </View>
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={18} color="#B91C1C" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {successMsg ? (
            <View style={styles.successCard}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#166534" />
              <Text style={styles.successText}>{successMsg}</Text>
            </View>
          ) : null}

          {stats ? (
            <View style={styles.statsStrip}>
              {[
                { label: 'Vehicles', val: `${stats.approvedVehicles}/${stats.totalVehicles}` },
                { label: 'Drivers', val: `${stats.activeDrivers}/${stats.totalDrivers}` },
                { label: 'Routes', val: `${stats.approvedRoutes}/${stats.totalRoutes}` },
                { label: 'Active Trips', val: `${stats.activeTrips}` },
                { label: 'Bookings', val: `${stats.totalBookings}` },
              ].map((s) => (
                <View key={s.label} style={styles.statTile}>
                  <Text style={styles.statVal}>{s.val}</Text>
                  <Text style={styles.statLbl}>{s.label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
            {(
              [
                ['overview', 'Overview'],
                ['vehicles', 'Vehicles'],
                ['drivers', 'Drivers'],
                ['routes', 'Routes'],
                ['trips', 'Trips & Bookings'],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                style={[styles.tabPill, tab === key && styles.tabPillActive]}
                onPress={() => setTab(key)}
              >
                <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {tab === 'overview' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Agency Profile & Verification</Text>
                <Text style={styles.fieldLabel}>Agency Name</Text>
                <TextInput style={styles.input} value={profileName} onChangeText={setProfileName} />
                <Text style={styles.fieldLabel}>Contact Phone</Text>
                <TextInput style={styles.input} value={profilePhone} onChangeText={setProfilePhone} />
                <Text style={styles.fieldLabel}>Contact Email</Text>
                <TextInput style={styles.input} value={profileEmail} onChangeText={setProfileEmail} />
                <Text style={styles.fieldLabel}>Operating City</Text>
                <TextInput style={styles.input} value={profileCity} onChangeText={setProfileCity} />

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Female-Adjacent Seat Policy</Text>
                  <Switch value={profileFemalePolicy} onValueChange={setProfileFemalePolicy} />
                </View>

                <View style={styles.btnRow}>
                  <Pressable style={styles.secondaryBtn} disabled={busy} onPress={() => { void handleSaveProfile(false); }}>
                    <Text style={styles.secondaryBtnText}>Save Details</Text>
                  </Pressable>
                  {agency?.approvalStatus !== 'APPROVED' && agency?.approvalStatus !== 'SUSPENDED' && (
                    <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => { void handleSaveProfile(true); }}>
                      <Text style={styles.primaryBtnText}>Resubmit for Approval</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Submission & Review History</Text>
                {approvals.length === 0 ? (
                  <Text style={styles.emptyNote}>No approval submissions yet.</Text>
                ) : (
                  approvals.map((item) => (
                    <View key={item.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{item.entityType}: {item.entityLabel}</Text>
                        <StatusBadge status={item.status} />
                      </View>
                      {item.reviewNotes ? <Text style={styles.notesText}>Feedback: {item.reviewNotes}</Text> : null}
                      <Text style={styles.metaSmall}>Submitted {new Date(item.submittedAt).toLocaleString()}</Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {tab === 'vehicles' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>{editingVehicleId ? 'Edit & Resubmit Vehicle' : 'Register Bus Vehicle'}</Text>
                <Text style={styles.fieldLabel}>Registration Number</Text>
                <TextInput style={styles.input} placeholder="TN 38 N 2401" value={vehRegNo} onChangeText={setVehRegNo} />
                <Text style={styles.fieldLabel}>Bus Type</Text>
                <TextInput style={styles.input} value={vehBusType} onChangeText={setVehBusType} />

                <Text style={styles.fieldLabel}>Seat Layout</Text>
                <View style={styles.pillGroup}>
                  {(['2+2', '1+2'] as const).map((layout) => (
                    <Pressable
                      key={layout}
                      style={[styles.choicePill, vehLayout === layout && styles.choicePillActive]}
                      onPress={() => setVehLayout(layout)}
                    >
                      <Text style={[styles.choiceText, vehLayout === layout && styles.choiceTextActive]}>{layout}</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Has Upper Deck (Sleeper)</Text>
                  <Switch value={vehUpperDeck} onValueChange={setVehUpperDeck} />
                </View>

                <Text style={styles.fieldLabel}>Total Seat Capacity</Text>
                <TextInput style={styles.input} keyboardType="numeric" value={vehCapacity} onChangeText={setVehCapacity} />

                <Text style={styles.fieldLabel}>Amenities</Text>
                <View style={styles.pillGroup}>
                  {AMENITY_CHOICES.map((amenity) => {
                    const active = vehAmenities.includes(amenity);
                    return (
                      <Pressable
                        key={amenity}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                        onPress={() =>
                          setVehAmenities((prev) =>
                            prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
                          )
                        }
                      >
                        <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{amenity}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>RC / Permit Document Reference</Text>
                <TextInput
                  style={styles.input}
                  placeholder="RC-TN38-2026 / Fitness Cert Ref"
                  value={vehDocsRef}
                  onChangeText={setVehDocsRef}
                />

                <View style={styles.btnRow}>
                  {editingVehicleId ? (
                    <Pressable style={styles.secondaryBtn} onPress={() => { setEditingVehicleId(null); setVehRegNo(''); }}>
                      <Text style={styles.secondaryBtnText}>Cancel Edit</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => { void handleSaveVehicle(); }}>
                    <Text style={styles.primaryBtnText}>{editingVehicleId ? 'Update & Resubmit' : 'Submit Vehicle'}</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Registered Vehicles ({vehicles.length})</Text>
                {vehicles.length === 0 ? (
                  <Text style={styles.emptyNote}>No vehicles added yet.</Text>
                ) : (
                  vehicles.map((v) => (
                    <View key={v.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{v.registrationNo} · {v.busType}</Text>
                        <StatusBadge status={v.approvalStatus} />
                      </View>
                      <Text style={styles.metaSmall}>
                        Layout {v.layoutType} · {v.seats.length} seats · {v.hasUpperDeck ? 'Double deck' : 'Single deck'}
                      </Text>
                      {v.reviewNotes ? <Text style={styles.notesText}>Admin feedback: {v.reviewNotes}</Text> : null}
                      <Pressable style={styles.inlineLinkBtn} onPress={() => startEditVehicle(v)}>
                        <Text style={styles.inlineLinkText}>Edit / Resubmit</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {tab === 'drivers' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>{editingDriverId ? 'Update Driver' : 'Add Agency Driver'}</Text>
                <Text style={styles.helperNote}>Drivers are managed by your agency and do not have personal login accounts.</Text>
                <Text style={styles.fieldLabel}>Full Name</Text>
                <TextInput style={styles.input} placeholder="Karthik Subramanian" value={drvName} onChangeText={setDrvName} />
                <Text style={styles.fieldLabel}>Phone Number</Text>
                <TextInput style={styles.input} placeholder="9876543210" value={drvPhone} onChangeText={setDrvPhone} />
                <Text style={styles.fieldLabel}>License Number</Text>
                <TextInput style={styles.input} placeholder="TN38 20200012345" value={drvLicense} onChangeText={setDrvLicense} />
                <Text style={styles.fieldLabel}>License Expiry (YYYY-MM-DD)</Text>
                <TextInput style={styles.input} value={drvExpiry} onChangeText={setDrvExpiry} />

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Active for Trip Assignment</Text>
                  <Switch value={drvActive} onValueChange={setDrvActive} />
                </View>

                <View style={styles.btnRow}>
                  {editingDriverId ? (
                    <Pressable style={styles.secondaryBtn} onPress={() => { setEditingDriverId(null); setDrvName(''); }}>
                      <Text style={styles.secondaryBtnText}>Cancel Edit</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => { void handleSaveDriver(); }}>
                    <Text style={styles.primaryBtnText}>{editingDriverId ? 'Update Driver' : 'Save Driver'}</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Drivers ({drivers.length})</Text>
                {drivers.length === 0 ? (
                  <Text style={styles.emptyNote}>No drivers registered yet.</Text>
                ) : (
                  drivers.map((d) => (
                    <View key={d.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{d.fullName}</Text>
                        <StatusBadge status={d.active ? 'ACTIVE' : 'INACTIVE'} />
                      </View>
                      <Text style={styles.metaSmall}>{d.phone} · License: {d.licenseNumber}</Text>
                      <Pressable style={styles.inlineLinkBtn} onPress={() => startEditDriver(d)}>
                        <Text style={styles.inlineLinkText}>Edit Driver</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {tab === 'routes' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>{editingRouteId ? 'Edit & Resubmit Route' : 'Create Route & Ordered Stops'}</Text>
                <Text style={styles.fieldLabel}>Route Code</Text>
                <TextInput style={styles.input} placeholder="CBE-OOT-01" value={routeCode} onChangeText={setRouteCode} />
                <Text style={styles.fieldLabel}>Origin City</Text>
                <TextInput style={styles.input} value={originCity} onChangeText={setOriginCity} />
                <Text style={styles.fieldLabel}>Destination City</Text>
                <TextInput style={styles.input} value={destinationCity} onChangeText={setDestinationCity} />

                <Text style={styles.fieldLabel}>Route Type</Text>
                <View style={styles.pillGroup}>
                  {(['INTERCITY', 'LOCAL'] as const).map((rt) => (
                    <Pressable
                      key={rt}
                      style={[styles.choicePill, routeType === rt && styles.choicePillActive]}
                      onPress={() => setRouteType(rt)}
                    >
                      <Text style={[styles.choiceText, routeType === rt && styles.choiceTextActive]}>{rt}</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.rowSplit}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Distance (km)</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={distanceKm} onChangeText={setDistanceKm} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Duration (mins)</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={durationMins} onChangeText={setDurationMins} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Base Fare (₹)</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={baseFare} onChangeText={setBaseFare} />
                  </View>
                </View>

                <View style={styles.stopsHeader}>
                  <Text style={styles.fieldLabel}>Ordered Stops ({routeStops.length})</Text>
                  <Pressable
                    style={styles.inlineLinkBtn}
                    onPress={() => setRouteStops((prev) => [...prev, createEmptyStop(prev.length + 1)])}
                  >
                    <Text style={styles.inlineLinkText}>+ Add Stop</Text>
                  </Pressable>
                </View>

                {routeStops.map((stop, idx) => (
                  <View key={idx} style={styles.stopBox}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.stopNum}>Stop #{idx + 1}</Text>
                      {routeStops.length > 2 ? (
                        <Pressable onPress={() => setRouteStops((prev) => prev.filter((_, i) => i !== idx))}>
                          <Text style={styles.removeLink}>Remove</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="Stop name"
                      value={stop.stopName}
                      onChangeText={(txt) =>
                        setRouteStops((prev) => prev.map((s, i) => (i === idx ? { ...s, stopName: txt } : s)))
                      }
                    />
                    <View style={styles.rowSplit}>
                      <TextInput
                        style={[styles.input, { flex: 2 }]}
                        placeholder="Landmark"
                        value={stop.landmark ?? ''}
                        onChangeText={(txt) =>
                          setRouteStops((prev) => prev.map((s, i) => (i === idx ? { ...s, landmark: txt } : s)))
                        }
                      />
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Offset mins"
                        keyboardType="numeric"
                        value={String(stop.offsetMins)}
                        onChangeText={(txt) =>
                          setRouteStops((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, offsetMins: Number(txt) || 0 } : s))
                          )
                        }
                      />
                    </View>
                    <View style={styles.pillGroup}>
                      {STOP_ROLES.map((sr) => (
                        <Pressable
                          key={sr}
                          style={[styles.choicePill, stop.stopRole === sr && styles.choicePillActive]}
                          onPress={() =>
                            setRouteStops((prev) => prev.map((s, i) => (i === idx ? { ...s, stopRole: sr } : s)))
                          }
                        >
                          <Text style={[styles.choiceText, stop.stopRole === sr && styles.choiceTextActive]}>{sr}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}

                <View style={styles.btnRow}>
                  {editingRouteId ? (
                    <Pressable style={styles.secondaryBtn} onPress={() => { setEditingRouteId(null); setRouteCode(''); }}>
                      <Text style={styles.secondaryBtnText}>Cancel Edit</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => { void handleSaveRoute(); }}>
                    <Text style={styles.primaryBtnText}>{editingRouteId ? 'Update & Resubmit' : 'Submit Route'}</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Routes ({routes.length})</Text>
                {routes.length === 0 ? (
                  <Text style={styles.emptyNote}>No routes created yet.</Text>
                ) : (
                  routes.map((r) => (
                    <View key={r.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{r.routeCode}: {r.originCity} → {r.destinationCity}</Text>
                        <StatusBadge status={r.approvalStatus} />
                      </View>
                      <Text style={styles.metaSmall}>
                        ₹{r.baseFare} · {r.estimatedDurationMins} mins · {r.stops.length} stops
                      </Text>
                      {r.reviewNotes ? <Text style={styles.notesText}>Admin feedback: {r.reviewNotes}</Text> : null}
                      <Pressable style={styles.inlineLinkBtn} onPress={() => startEditRoute(r)}>
                        <Text style={styles.inlineLinkText}>Edit / Resubmit</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {tab === 'trips' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Publish Scheduled Trip</Text>
                {agency?.approvalStatus !== 'APPROVED' ? (
                  <Text style={styles.warnBanner}>
                    Your agency must be approved before publishing trips. Current status: {agency?.approvalStatus}
                  </Text>
                ) : approvedRoutes.length === 0 || approvedVehicles.length === 0 || activeDrivers.length === 0 ? (
                  <Text style={styles.warnBanner}>
                    Requires at least one approved route, one approved active vehicle, and one active driver.
                  </Text>
                ) : null}

                <Text style={styles.fieldLabel}>Approved Route</Text>
                <View style={styles.pillGroup}>
                  {approvedRoutes.map((r) => {
                    const selected = (tripRouteId || approvedRoutes[0]?.id) === r.id;
                    return (
                      <Pressable
                        key={r.id}
                        style={[styles.choicePill, selected && styles.choicePillActive]}
                        onPress={() => setTripRouteId(r.id)}
                      >
                        <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>
                          {r.routeCode} ({r.originCity}→{r.destinationCity})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Approved Vehicle</Text>
                <View style={styles.pillGroup}>
                  {approvedVehicles.map((v) => {
                    const selected = (tripVehicleId || approvedVehicles[0]?.id) === v.id;
                    return (
                      <Pressable
                        key={v.id}
                        style={[styles.choicePill, selected && styles.choicePillActive]}
                        onPress={() => setTripVehicleId(v.id)}
                      >
                        <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>
                          {v.registrationNo} ({v.busType})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Assigned Driver</Text>
                <View style={styles.pillGroup}>
                  {activeDrivers.map((d) => {
                    const selected = (tripDriverId || activeDrivers[0]?.id) === d.id;
                    return (
                      <Pressable
                        key={d.id}
                        style={[styles.choicePill, selected && styles.choicePillActive]}
                        onPress={() => setTripDriverId(d.id)}
                      >
                        <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>
                          {d.fullName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Departure Time (YYYY-MM-DD HH:mm IST)</Text>
                <TextInput style={styles.input} value={tripDepartureInput} onChangeText={setTripDepartureInput} />

                <Text style={styles.fieldLabel}>Fare Override (₹, optional)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="Defaults to route base fare"
                  value={tripFareInput}
                  onChangeText={setTripFareInput}
                />

                <Pressable style={styles.primaryBtn} disabled={busy} onPress={() => { void handlePublishTrip(); }}>
                  <Text style={styles.primaryBtnText}>Publish Trip</Text>
                </Pressable>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Scheduled Trips ({trips.length})</Text>
                {trips.length === 0 ? (
                  <Text style={styles.emptyNote}>No trips scheduled yet.</Text>
                ) : (
                  trips.map((tr) => (
                    <View key={tr.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{tr.routeCode}: {tr.originCity} → {tr.destinationCity}</Text>
                        <StatusBadge status={tr.status} />
                      </View>
                      <Text style={styles.metaSmall}>
                        {tr.vehicleRegNo} · Driver: {tr.driverName ?? 'Unassigned'} · ₹{tr.baseFare} · {tr.availableSeats}/{tr.totalSeats} seats open
                      </Text>
                      <Text style={styles.metaSmall}>Departs {new Date(tr.scheduledDepartureAt).toLocaleString()}</Text>
                      {tr.status !== 'CANCELLED' && (
                        <View style={styles.actionRowSmall}>
                          <Pressable style={styles.inlineLinkBtn} onPress={() => { void handleTripStatusChange(tr.id, 'DELAYED'); }}>
                            <Text style={styles.inlineLinkText}>Mark Delayed</Text>
                          </Pressable>
                          <Pressable style={styles.inlineLinkBtn} onPress={() => { void handleTripStatusChange(tr.id, 'CANCELLED'); }}>
                            <Text style={styles.removeLink}>Cancel Trip</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  ))
                )}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Agency Bookings ({bookings.length})</Text>
                {bookings.length === 0 ? (
                  <Text style={styles.emptyNote}>No bookings recorded on your trips yet.</Text>
                ) : (
                  bookings.map((bk) => (
                    <View key={bk.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>PNR {bk.pnr} · {bk.passengerName}</Text>
                        <StatusBadge status={bk.status} />
                      </View>
                      <Text style={styles.metaSmall}>
                        {bk.routeCode} ({bk.originCity} → {bk.destinationCity}) · ₹{bk.totalAmount}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          <Pressable style={styles.logoutBtn} onPress={() => { void handleLogout(); }}>
            <Feather name="log-out" size={16} color="#B91C1C" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 12, fontSize: 14, color: '#475569', fontWeight: '600' },
  scrollContent: { paddingBottom: 36 },
  hero: { padding: 22, paddingBottom: 34 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { fontSize: 11, fontWeight: '800', color: transit.mint, letterSpacing: 1 },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 4 },
  heroSub: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, marginTop: -14, gap: 14 },
  statsStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    flexBasis: '18%',
    flexGrow: 1,
    minWidth: 92,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: transit.line,
  },
  statVal: { fontSize: 18, fontWeight: '800', color: transit.night },
  statLbl: { fontSize: 11, fontWeight: '700', color: '#64748B', marginTop: 2 },
  tabBar: { gap: 8, paddingVertical: 2 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: transit.line,
  },
  tabPillActive: { backgroundColor: transit.night, borderColor: transit.night },
  tabText: { fontSize: 13, fontWeight: '700', color: transit.ink },
  tabTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: transit.line, gap: 8 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: transit.ink, marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: transit.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: transit.ink,
    backgroundColor: '#F8FAFC',
  },
  rowSplit: { flexDirection: 'row', gap: 8 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: transit.ink },
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
  },
  choicePillActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  choiceText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  choiceTextActive: { color: transit.blue },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  primaryBtn: {
    flex: 1,
    backgroundColor: transit.blue,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  secondaryBtnText: { color: transit.ink, fontSize: 13, fontWeight: '700' },
  listRow: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 4 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: transit.ink },
  metaSmall: { fontSize: 12, color: '#64748B' },
  notesText: { fontSize: 12, color: '#9A3412', fontWeight: '600' },
  helperNote: { fontSize: 12, color: '#475569' },
  emptyNote: { fontSize: 13, color: '#64748B', paddingVertical: 8 },
  stopsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  stopBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: transit.line, gap: 6 },
  stopNum: { fontSize: 12, fontWeight: '800', color: transit.night },
  inlineLinkBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  inlineLinkText: { fontSize: 12, fontWeight: '800', color: transit.blue },
  removeLink: { fontSize: 12, fontWeight: '800', color: '#B91C1C' },
  actionRowSmall: { flexDirection: 'row', gap: 14, marginTop: 2 },
  warnBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  feedbackCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  feedbackTitle: { fontSize: 13, fontWeight: '800', color: '#9A3412' },
  feedbackBody: { fontSize: 13, color: '#7C2D12', marginTop: 2 },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C', fontWeight: '600' },
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  successText: { flex: 1, fontSize: 13, color: '#166534', fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 14,
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
});
