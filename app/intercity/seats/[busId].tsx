import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DeckSeatGrid } from '@/components/intercity/DeckSeatGrid';
import { Masthead, transit, useDesktopWeb } from '@/components/transit';
import {
  MAX_SEATS_PER_BOOKING,
  formatRelativeDateLabel,
  generateSeatLayout,
  getIntercityBusById,
  getTodayIso,
  setCheckoutDraft,
} from '@/utils/intercity';
import type { BusDeckType, IntercityBus, IntercityBusPoint, IntercitySeat } from '@/types/intercity';
import { LocalizedAlert as Alert, LocalizedText as Text } from '@/utils/i18n';

export default function IntercitySeatsScreen() {
  const router = useRouter();
  const desktop = useDesktopWeb();
  const params = useLocalSearchParams<{ busId?: string; from?: string; to?: string; date?: string }>();
  const busId = params.busId ?? '';
  const from = params.from ?? 'Coimbatore';
  const to = params.to ?? 'Chennai';
  const dateIso = params.date ?? getTodayIso();

  const queryKey = `${busId}|${from}|${to}|${dateIso}`;
  const [bus, setBus] = useState<IntercityBus | null>(null);
  const [seats, setSeats] = useState<IntercitySeat[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const loading = loadedKey !== queryKey;

  const [deck, setDeck] = useState<BusDeckType>('lower');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pointTab, setPointTab] = useState<'boarding' | 'dropping'>('boarding');
  const [boardingPoint, setBoardingPoint] = useState<IntercityBusPoint | null>(null);
  const [droppingPoint, setDroppingPoint] = useState<IntercityBusPoint | null>(null);

  useEffect(() => {
    let active = true;
    void getIntercityBusById(busId, from, to, dateIso).then((found) => {
      if (!active) return;
      setBus(found);
      if (found) {
        setSeats(found.seats && found.seats.length > 0 ? found.seats : generateSeatLayout(found));
        setBoardingPoint(found.boardingPoints[0] ?? null);
        setDroppingPoint(found.droppingPoints[0] ?? null);
      }
      setLoadedKey(queryKey);
    });
    return () => {
      active = false;
    };
  }, [busId, from, to, dateIso, queryKey]);

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedIds.includes(s.id)),
    [seats, selectedIds]
  );

  const totalFare = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + s.price, 0),
    [selectedSeats]
  );

  const handleToggleSeat = (seat: IntercitySeat) => {
    if (seat.status === 'booked') return;
    if (selectedIds.includes(seat.id)) {
      setSelectedIds((prev) => prev.filter((id) => id !== seat.id));
      return;
    }
    if (selectedIds.length >= MAX_SEATS_PER_BOOKING) {
      Alert.alert('Select Seats', 'Maximum 6 seats per booking');
      return;
    }
    setSelectedIds((prev) => [...prev, seat.id]);
    if (seat.status === 'ladies') {
      Alert.alert(
        'Ladies Seat Selected',
        'Passenger assigned to a ladies-reserved seat must be Female.'
      );
    }
  };

  const handleProceed = async () => {
    if (!bus) return;
    if (selectedSeats.length === 0) {
      Alert.alert('Select Seats', 'Please select at least one seat.');
      return;
    }
    if (!boardingPoint || !droppingPoint) {
      Alert.alert('Boarding & Dropping', 'Please select a boarding and dropping point.');
      return;
    }
    await setCheckoutDraft({
      bus,
      selectedSeats,
      boardingPoint,
      droppingPoint,
    });
    router.push('/intercity/checkout');
  };

  if (loading || !bus) {
    return (
      <SafeAreaView style={styles.container}>
        <Masthead style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Seats</Text>
        </Masthead>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={transit.blue} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{bus.operatorName}</Text>
          <Text style={styles.headerSub}>
            {bus.fromCity} → {bus.toCity} · {formatRelativeDateLabel(dateIso)} · {bus.departureDisplay}
          </Text>
        </View>
      </Masthead>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, desktop && styles.scrollDesktop]}
      >
        <View style={desktop ? styles.desktopCols : undefined}>
          {/* Left Column: Deck & Seats */}
          <View style={desktop ? styles.deckCol : undefined}>
            {bus.hasUpperDeck && (
              <View style={styles.deckTabs}>
                {(['lower', 'upper'] as BusDeckType[]).map((d) => {
                  const active = deck === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.deckTab, active && styles.deckTabActive]}
                      onPress={() => setDeck(d)}
                    >
                      <MaterialCommunityIcons
                        name={d === 'lower' ? 'bed-single-outline' : 'bunk-bed-outline'}
                        size={18}
                        color={active ? '#fff' : transit.muted}
                      />
                      <Text style={[styles.deckTabText, active && styles.deckTabTextActive]}>
                        {d === 'lower' ? 'Lower Deck' : 'Upper Deck'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <DeckSeatGrid
              deck={deck}
              layout={bus.layout}
              seats={seats}
              selectedIds={selectedIds}
              onToggleSeat={handleToggleSeat}
            />
          </View>

          {/* Right Column: Boarding & Dropping Points */}
          <View style={[styles.pointsCard, desktop && styles.pointsCol]}>
            <Text style={styles.pointsTitle}>Boarding & Dropping</Text>

            <View style={styles.pointTabs}>
              <TouchableOpacity
                style={[styles.pointTab, pointTab === 'boarding' && styles.pointTabActive]}
                onPress={() => setPointTab('boarding')}
              >
                <Text style={[styles.pointTabText, pointTab === 'boarding' && styles.pointTabTextActive]}>
                  Boarding Point
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pointTab, pointTab === 'dropping' && styles.pointTabActive]}
                onPress={() => setPointTab('dropping')}
              >
                <Text style={[styles.pointTabText, pointTab === 'dropping' && styles.pointTabTextActive]}>
                  Dropping Point
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pointsList}>
              {(pointTab === 'boarding' ? bus.boardingPoints : bus.droppingPoints).map((pt) => {
                const selected =
                  pointTab === 'boarding' ? boardingPoint?.id === pt.id : droppingPoint?.id === pt.id;
                return (
                  <TouchableOpacity
                    key={pt.id}
                    style={[styles.pointRow, selected && styles.pointRowSelected]}
                    onPress={() => {
                      if (pointTab === 'boarding') {
                        setBoardingPoint(pt);
                      } else {
                        setDroppingPoint(pt);
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={selected ? transit.blue : '#94A3B8'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pointName}>{pt.name}</Text>
                      <Text style={styles.pointLandmark}>{pt.landmark}</Text>
                    </View>
                    <View style={styles.pointTimeWrap}>
                      <Text style={styles.pointTime}>{pt.time}</Text>
                      {pt.dateLabel ? <Text style={styles.pointDate}>{pt.dateLabel}</Text> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Summary Bar */}
      <View style={styles.stickyBar}>
        <View style={styles.stickyInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stickySeatsLabel}>
              {selectedSeats.length > 0
                ? `${selectedSeats.map((s) => s.label).join(', ')}`
                : 'Select Seats'}
            </Text>
            <Text style={styles.stickyFare}>
              {selectedSeats.length > 0 ? `₹${totalFare}` : 'Maximum 6 seats per booking'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.proceedBtn, selectedSeats.length === 0 && styles.proceedBtnDisabled]}
            onPress={() => void handleProceed()}
            activeOpacity={0.85}
          >
            <Text style={styles.proceedBtnText}>Proceed to Passenger Details</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  scroll: { padding: 16, gap: 16, paddingBottom: 112 },
  scrollDesktop: { maxWidth: 1020, alignSelf: 'center', width: '100%' },
  desktopCols: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  deckCol: { flex: 1.05 },
  pointsCol: { flex: 1, marginTop: 0 },

  deckTabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: transit.line,
    marginBottom: 12,
    gap: 6,
  },
  deckTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  deckTabActive: { backgroundColor: transit.blue },
  deckTabText: { fontSize: 13, fontWeight: '700', color: transit.muted },
  deckTabTextActive: { color: '#fff' },

  pointsCard: {
    marginTop: 16,
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 16,
  },
  pointsTitle: { fontSize: 16, fontWeight: '800', color: transit.ink, marginBottom: 12 },
  pointTabs: {
    flexDirection: 'row',
    backgroundColor: transit.paper,
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  pointTab: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  pointTabActive: { backgroundColor: '#fff', elevation: 2 },
  pointTabText: { fontSize: 12, fontWeight: '700', color: transit.muted },
  pointTabTextActive: { color: transit.blue },
  pointsList: { gap: 8 },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
  },
  pointRowSelected: { borderColor: transit.blue, backgroundColor: transit.ice },
  pointName: { fontSize: 14, fontWeight: '700', color: transit.ink },
  pointLandmark: { fontSize: 11, color: transit.muted, marginTop: 2 },
  pointTimeWrap: { alignItems: 'flex-end' },
  pointTime: { fontSize: 13, fontWeight: '800', color: transit.ink },
  pointDate: { fontSize: 10, color: transit.muted, marginTop: 1 },

  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: transit.line,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 14,
    shadowColor: transit.night,
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  stickyInner: {
    maxWidth: 1020,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stickySeatsLabel: { fontSize: 12, fontWeight: '700', color: transit.muted },
  stickyFare: { fontSize: 18, fontWeight: '900', color: transit.ink, marginTop: 1 },
  proceedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: transit.blue,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    maxWidth: '58%',
  },
  proceedBtnDisabled: { opacity: 0.5 },
  proceedBtnText: { color: '#fff', fontSize: 12, fontWeight: '800', flexShrink: 1 },
});
