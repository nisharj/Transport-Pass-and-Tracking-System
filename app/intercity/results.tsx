import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Masthead, TransitSheet, transit, useDesktopWeb, useHydrated } from '@/components/transit';
import { isDemoMode } from '@/utils/feature-availability';
import {
  DEFAULT_FILTERS,
  applyIntercityFilters,
  formatRelativeDateLabel,
  generateDemoSampleBuses,
  getTodayIso,
  searchIntercityTrips,
} from '@/utils/intercity';
import type {
  BusAmenity,
  IntercityBus,
  IntercityFilterState,
  IntercitySortOption,
  TimeSlot,
} from '@/types/intercity';
import { LocalizedText as Text } from '@/utils/i18n';

const SORT_OPTIONS: { key: IntercitySortOption; label: string }[] = [
  { key: 'earliest', label: 'Earliest Departure' },
  { key: 'cheapest', label: 'Cheapest' },
  { key: 'rating', label: 'Highest Rated' },
  { key: 'fastest', label: 'Fastest' },
  { key: 'latest', label: 'Latest Departure' },
];

const TIME_SLOTS: { key: TimeSlot; label: string; range: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'morning', label: 'Morning', range: '6am–12pm', icon: 'sunny-outline' },
  { key: 'afternoon', label: 'Afternoon', range: '12pm–6pm', icon: 'partly-sunny-outline' },
  { key: 'evening', label: 'Evening', range: '6pm–11pm', icon: 'moon-outline' },
  { key: 'night', label: 'Night', range: '11pm–6am', icon: 'cloudy-night-outline' },
];

const AMENITY_ICON: Record<BusAmenity, keyof typeof MaterialCommunityIcons.glyphMap> = {
  'Live GPS': 'crosshairs-gps',
  'Charging Point': 'power-plug-outline',
  Blanket: 'bed-outline',
  'Water Bottle': 'water-outline',
  'Wi-Fi': 'wifi',
  'Emergency SOS': 'shield-alert-outline',
};

function countActiveFilters(f: IntercityFilterState): number {
  let count = 0;
  if (f.busTypes.ac) count++;
  if (f.busTypes.nonAc) count++;
  if (f.busTypes.sleeper) count++;
  if (f.busTypes.seater) count++;
  count += f.timeSlots.length;
  if (f.liveTrackingOnly) count++;
  count += f.operators.length;
  return count;
}

export default function IntercityResultsScreen() {
  const router = useRouter();
  const desktop = useDesktopWeb();
  const hydrated = useHydrated();
  const params = useLocalSearchParams<{ from?: string; to?: string; date?: string }>();
  const from = params.from ?? 'Coimbatore';
  const to = params.to ?? 'Chennai';
  const dateIso = params.date ?? getTodayIso();
  const displayFrom = hydrated ? from : 'Coimbatore';
  const displayTo = hydrated ? to : 'Chennai';
  const displaySub = hydrated ? `${formatRelativeDateLabel(dateIso)} · ` : '';

  const queryKey = `${from}|${to}|${dateIso}`;
  const [buses, setBuses] = useState<IntercityBus[]>([]);
  const [searchStatus, setSearchStatus] = useState<'ok' | 'error'>('ok');
  const [searchSource, setSearchSource] = useState<'backend' | 'demo'>('backend');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [loadedKey, setLoadedKey] = useState<string>('');
  const loading = loadedKey !== queryKey;
  const [filters, setFilters] = useState<IntercityFilterState>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState<IntercityFilterState>(DEFAULT_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const loadTrips = useCallback(async () => {
    setLoadedKey('');
    const outcome = await searchIntercityTrips(from, to, dateIso);
    if (outcome.status === 'ok') {
      setBuses(outcome.buses);
      setSearchStatus('ok');
      setSearchSource(outcome.source);
      setErrorMessage('');
    } else {
      setBuses([]);
      setSearchStatus('error');
      setSearchSource('backend');
      setErrorMessage(outcome.message);
    }
    setLoadedKey(queryKey);
  }, [from, to, dateIso, queryKey]);

  useEffect(() => {
    let active = true;
    void searchIntercityTrips(from, to, dateIso).then((outcome) => {
      if (!active) return;
      if (outcome.status === 'ok') {
        setBuses(outcome.buses);
        setSearchStatus('ok');
        setSearchSource(outcome.source);
        setErrorMessage('');
      } else {
        setBuses([]);
        setSearchStatus('error');
        setSearchSource('backend');
        setErrorMessage(outcome.message);
      }
      setLoadedKey(queryKey);
    });
    return () => {
      active = false;
    };
  }, [from, to, dateIso, queryKey]);

  const handleLoadDemoSample = () => {
    if (!isDemoMode) return;
    setBuses(generateDemoSampleBuses(from, to, dateIso));
    setSearchStatus('ok');
    setSearchSource('demo');
    setErrorMessage('');
    setLoadedKey(queryKey);
  };

  const allOperators = useMemo(
    () => Array.from(new Set(buses.map((b) => b.operatorName))),
    [buses]
  );

  const visibleBuses = useMemo(
    () => applyIntercityFilters(buses, filters),
    [buses, filters]
  );

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const openFilterSheet = () => {
    setDraftFilters({
      ...filters,
      busTypes: { ...filters.busTypes },
      timeSlots: [...filters.timeSlots],
      operators: [...filters.operators],
    });
    setFilterOpen(true);
  };

  const toggleTimeSlot = (slot: TimeSlot) => {
    setDraftFilters((prev) => ({
      ...prev,
      timeSlots: prev.timeSlots.includes(slot)
        ? prev.timeSlots.filter((s) => s !== slot)
        : [...prev.timeSlots, slot],
    }));
  };

  const toggleOperator = (name: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      operators: prev.operators.includes(name)
        ? prev.operators.filter((op) => op !== name)
        : [...prev.operators, name],
    }));
  };

  const selectBus = (bus: IntercityBus) => {
    router.push({
      pathname: '/intercity/seats/[busId]',
      params: { busId: bus.id, from: bus.fromCity, to: bus.toCity, date: dateIso },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.routeTitle}>
            {displayFrom} → {displayTo}
          </Text>
          <Text style={styles.routeSub}>
            {displaySub}{visibleBuses.length} services
          </Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={openFilterSheet}>
          <Ionicons name="options-outline" size={22} color="#fff" />
          {activeFilterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </Masthead>

      {/* Quick Sort & Filter Bar */}
      <View style={styles.quickBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
          <TouchableOpacity
            style={[styles.chip, activeFilterCount > 0 && styles.chipActive]}
            onPress={openFilterSheet}
          >
            <Ionicons
              name="filter"
              size={14}
              color={activeFilterCount > 0 ? '#fff' : transit.blue}
            />
            <Text style={[styles.chipText, activeFilterCount > 0 && styles.chipTextActive]}>
              Filter & Sort
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.chip, filters.liveTrackingOnly && styles.chipActive]}
            onPress={() =>
              setFilters((prev) => ({ ...prev, liveTrackingOnly: !prev.liveTrackingOnly }))
            }
          >
            <MaterialCommunityIcons
              name="crosshairs-gps"
              size={14}
              color={filters.liveTrackingOnly ? '#fff' : transit.blue}
            />
            <Text style={[styles.chipText, filters.liveTrackingOnly && styles.chipTextActive]}>
              Live GPS
            </Text>
          </TouchableOpacity>

          {(['cheapest', 'rating', 'fastest'] as IntercitySortOption[]).map((sortKey) => {
            const label = sortKey === 'cheapest' ? 'Cheapest' : sortKey === 'rating' ? 'Highest Rated' : 'Fastest';
            const active = filters.sortBy === sortKey;
            return (
              <TouchableOpacity
                key={sortKey}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilters((prev) => ({ ...prev, sortBy: sortKey }))}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}

          {activeFilterCount > 0 && (
            <TouchableOpacity
              style={styles.clearChip}
              onPress={() => setFilters(DEFAULT_FILTERS)}
            >
              <Text style={styles.clearChipText}>Clear</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, desktop && styles.listDesktop]}
      >
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={transit.blue} />
            <Text style={styles.stateText}>Finding best buses for you...</Text>
          </View>
        ) : searchStatus === 'error' ? (
          <View style={styles.centerState}>
            <Ionicons name="cloud-offline-outline" size={56} color="#DC2626" />
            <Text style={styles.emptyTitle}>Unable to reach Loop bus service</Text>
            <Text style={styles.stateText}>{errorMessage || 'Check your connection and retry.'}</Text>
            <View style={styles.errorActions}>
              <TouchableOpacity style={styles.resetBtn} onPress={() => { void loadTrips(); }}>
                <Text style={styles.resetBtnText}>Retry</Text>
              </TouchableOpacity>
              {isDemoMode && (
                <TouchableOpacity style={styles.demoBtn} onPress={handleLoadDemoSample}>
                  <Text style={styles.demoBtnText}>Load Sample Buses (Demo Mode)</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : buses.length === 0 ? (
          <View style={styles.centerState}>
            <MaterialCommunityIcons name="bus-alert" size={56} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No buses found</Text>
            <Text style={styles.stateText}>No approved buses are scheduled on this route and date.</Text>
          </View>
        ) : visibleBuses.length === 0 ? (
          <View style={styles.centerState}>
            <MaterialCommunityIcons name="bus-alert" size={56} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No buses match your filters</Text>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => setFilters(DEFAULT_FILTERS)}
            >
              <Text style={styles.resetBtnText}>Clear Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {searchSource === 'demo' && (
              <View style={styles.demoBanner}>
                <Ionicons name="flask-outline" size={16} color="#92400E" />
                <Text style={styles.demoBannerText}>Demo Mode — Sample buses shown because the live server is offline.</Text>
              </View>
            )}
            {visibleBuses.map((bus) => (
            <TouchableOpacity
              key={bus.id}
              style={[styles.card, desktop && styles.cardDesktop]}
              activeOpacity={0.88}
              onPress={() => selectBus(bus)}
            >
              <View style={styles.cardTop}>
                <View style={[styles.operatorBadge, { backgroundColor: bus.operatorColor }]}>
                  <Text style={styles.operatorShort}>{bus.operatorShort}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.operatorName}>{bus.operatorName}</Text>
                  <View style={styles.typeRow}>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>{bus.busType}</Text>
                    </View>
                    {bus.liveTracking && (
                      <View style={styles.gpsPill}>
                        <View style={styles.gpsDot} />
                        <Text style={styles.gpsText}>Live GPS</Text>
                      </View>
                    )}
                  </View>
                </View>
                <View style={styles.ratingBox}>
                  <View style={styles.ratingBadge}>
                    <Ionicons name="star" size={11} color="#fff" />
                    <Text style={styles.ratingText}>{bus.rating.toFixed(1)}</Text>
                  </View>
                  <Text style={styles.reviewCount}>({bus.reviewCount})</Text>
                </View>
              </View>

              <View style={styles.timingRow}>
                <View>
                  <Text style={styles.timeValue}>{bus.departureDisplay}</Text>
                  <Text style={styles.cityMeta}>{bus.fromCity}</Text>
                </View>
                <View style={styles.durationWrap}>
                  <Text style={styles.durationText}>{bus.durationDisplay}</Text>
                  <View style={styles.durationLine}>
                    <View style={styles.lineDot} />
                    <View style={styles.lineBar} />
                    <View style={[styles.lineDot, { backgroundColor: '#EF4444' }]} />
                  </View>
                  <Text style={styles.distanceText}>{bus.distanceKm} km</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.timeValue}>{bus.arrivalDisplay}</Text>
                  <Text style={styles.cityMeta}>
                    {bus.arrivesNextDay ? 'Next day' : bus.toCity}
                  </Text>
                </View>
              </View>

              <View style={styles.amenitiesRow}>
                {bus.amenities.map((amenity) => (
                  <View key={amenity} style={styles.amenityChip}>
                    <MaterialCommunityIcons
                      name={AMENITY_ICON[amenity]}
                      size={13}
                      color={amenity === 'Live GPS' ? transit.blue : transit.muted}
                    />
                    <Text style={styles.amenityText}>{amenity}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.seatsLeftWrap}>
                  <MaterialCommunityIcons
                    name="seat-passenger"
                    size={16}
                    color={bus.seatsAvailable <= 8 ? '#DC2626' : '#059669'}
                  />
                  <Text
                    style={[
                      styles.seatsLeftText,
                      { color: bus.seatsAvailable <= 8 ? '#DC2626' : '#059669' },
                    ]}
                  >
                    {bus.seatsAvailable} Seats left
                  </Text>
                </View>
                <View style={styles.fareBox}>
                  <Text style={styles.startingLabel}>Starting from</Text>
                  <Text style={styles.fareValue}>₹{bus.baseFare}</Text>
                </View>
                <View style={styles.selectBtn}>
                  <Text style={styles.selectBtnText}>Select Seats</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
          </>
        )}
      </ScrollView>

      {/* Filter & Sort Sheet */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Filter & Sort</Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={20} color={transit.muted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.filterGroupTitle}>Sort By</Text>
            <View style={styles.wrapRow}>
              {SORT_OPTIONS.map((opt) => {
                const active = draftFilters.sortBy === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.optionPill, active && styles.optionPillActive]}
                    onPress={() => setDraftFilters((prev) => ({ ...prev, sortBy: opt.key }))}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterGroupTitle}>Bus Type</Text>
            <View style={styles.wrapRow}>
              {([
                ['ac', 'AC'],
                ['nonAc', 'Non-AC'],
                ['sleeper', 'Sleeper'],
                ['seater', 'Seater'],
              ] as const).map(([key, label]) => {
                const active = draftFilters.busTypes[key];
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.optionPill, active && styles.optionPillActive]}
                    onPress={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        busTypes: { ...prev.busTypes, [key]: !prev.busTypes[key] },
                      }))
                    }
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.filterGroupTitle}>Departure Time</Text>
            <View style={styles.slotGrid}>
              {TIME_SLOTS.map((slot) => {
                const active = draftFilters.timeSlots.includes(slot.key);
                return (
                  <TouchableOpacity
                    key={slot.key}
                    style={[styles.slotCard, active && styles.slotCardActive]}
                    onPress={() => toggleTimeSlot(slot.key)}
                  >
                    <Ionicons
                      name={slot.icon}
                      size={18}
                      color={active ? transit.blue : transit.muted}
                    />
                    <Text style={[styles.slotLabel, active && { color: transit.blue }]}>
                      {slot.label}
                    </Text>
                    <Text style={styles.slotRange}>{slot.range}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.toggleRow, draftFilters.liveTrackingOnly && styles.toggleRowActive]}
              onPress={() =>
                setDraftFilters((prev) => ({
                  ...prev,
                  liveTrackingOnly: !prev.liveTrackingOnly,
                }))
              }
            >
              <MaterialCommunityIcons name="crosshairs-gps" size={20} color={transit.blue} />
              <Text style={styles.toggleLabel}>Live Tracking Only</Text>
              <Ionicons
                name={draftFilters.liveTrackingOnly ? 'checkbox' : 'square-outline'}
                size={22}
                color={draftFilters.liveTrackingOnly ? transit.blue : transit.muted}
              />
            </TouchableOpacity>

            <Text style={styles.filterGroupTitle}>Operators</Text>
            <View style={styles.wrapRow}>
              {allOperators.map((op) => {
                const active = draftFilters.operators.includes(op);
                return (
                  <TouchableOpacity
                    key={op}
                    style={[styles.optionPill, active && styles.optionPillActive]}
                    onPress={() => toggleOperator(op)}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {op}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={styles.sheetResetBtn}
                onPress={() => setDraftFilters(DEFAULT_FILTERS)}
              >
                <Text style={styles.sheetResetText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.sheetApplyBtn}
                onPress={() => {
                  setFilters(draftFilters);
                  setFilterOpen(false);
                }}
              >
                <Text style={styles.sheetApplyText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </TransitSheet>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: transit.mint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: { fontSize: 10, fontWeight: '900', color: transit.night },
  routeTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  routeSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },

  quickBar: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: transit.line },
  quickRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: transit.blue, borderColor: transit.blue },
  chipText: { fontSize: 12, fontWeight: '700', color: transit.ink },
  chipTextActive: { color: '#fff' },
  clearChip: { paddingHorizontal: 10, paddingVertical: 7 },
  clearChipText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },

  list: { padding: 14, gap: 12, paddingBottom: 40 },
  listDesktop: { maxWidth: 960, alignSelf: 'center', width: '100%' },
  centerState: { alignItems: 'center', justifyContent: 'center', paddingTop: 72, gap: 12, paddingHorizontal: 20 },
  stateText: { color: transit.muted, fontSize: 14, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: transit.ink, textAlign: 'center' },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 4 },
  resetBtn: { backgroundColor: transit.blue, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12 },
  resetBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  demoBtn: { backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  demoBtnText: { color: '#92400E', fontWeight: '700', fontSize: 13 },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  demoBannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#92400E' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 15,
    gap: 12,
  },
  cardDesktop: { padding: 18 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  operatorBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  operatorShort: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
  operatorName: { fontSize: 16, fontWeight: '800', color: transit.ink },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  typePill: { backgroundColor: transit.paper, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typePillText: { fontSize: 11, fontWeight: '700', color: transit.muted },
  gpsPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: transit.ice, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  gpsDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  gpsText: { fontSize: 10, fontWeight: '800', color: transit.blue },
  ratingBox: { alignItems: 'flex-end' },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#059669', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  ratingText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  reviewCount: { fontSize: 10, color: transit.muted, marginTop: 2 },

  timingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  timeValue: { fontSize: 17, fontWeight: '900', color: transit.ink },
  cityMeta: { fontSize: 11, color: transit.muted, marginTop: 2 },
  durationWrap: { flex: 1, alignItems: 'center', paddingHorizontal: 14 },
  durationText: { fontSize: 11, fontWeight: '700', color: transit.muted, marginBottom: 4 },
  durationLine: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  lineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  lineBar: { flex: 1, height: 2, backgroundColor: transit.line, marginHorizontal: 4 },
  distanceText: { fontSize: 10, color: transit.muted, marginTop: 3 },

  amenitiesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: transit.paper,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  amenityText: { fontSize: 10, fontWeight: '600', color: transit.muted },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: transit.paper,
    paddingTop: 11,
    gap: 10,
  },
  seatsLeftWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  seatsLeftText: { fontSize: 12, fontWeight: '800' },
  fareBox: { alignItems: 'flex-end' },
  startingLabel: { fontSize: 10, color: transit.muted },
  fareValue: { fontSize: 19, fontWeight: '900', color: transit.ink },
  selectBtn: { backgroundColor: transit.blue, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  selectBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(16,44,48,0.52)', justifyContent: 'flex-end' },
  sheet: { padding: 20, paddingBottom: 32 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: transit.ink },
  modalClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: transit.paper, alignItems: 'center', justifyContent: 'center' },
  filterGroupTitle: { fontSize: 13, fontWeight: '800', color: transit.ink, marginTop: 14, marginBottom: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
  },
  optionPillActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  optionText: { fontSize: 12, fontWeight: '700', color: transit.muted },
  optionTextActive: { color: transit.blue },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: transit.line,
    borderRadius: 12,
    padding: 10,
    gap: 2,
    backgroundColor: '#fff',
  },
  slotCardActive: { borderColor: transit.blue, backgroundColor: transit.ice },
  slotLabel: { fontSize: 13, fontWeight: '700', color: transit.ink, marginTop: 4 },
  slotRange: { fontSize: 11, color: transit.muted },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: transit.paper,
  },
  toggleRowActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  toggleLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: transit.ink },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  sheetResetBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: transit.line,
    alignItems: 'center',
  },
  sheetResetText: { fontSize: 14, fontWeight: '800', color: transit.muted },
  sheetApplyBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: transit.blue,
    alignItems: 'center',
  },
  sheetApplyText: { fontSize: 14, fontWeight: '800', color: '#fff' },
});
