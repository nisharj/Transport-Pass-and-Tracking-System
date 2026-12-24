import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TransitSheet } from '@/components/transit';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, useWindowDimensions, Animated, PanResponder, ScrollView, Modal } from 'react-native';
import { WebView } from '../../components/map-view';
import { Ionicons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { buildMapHTML } from '../../utils/busMapHtml';
import { hydrateStores, walletStore, type PaidBooking } from '../../utils/walletStore';
import { LocalizedAlert as Alert, LocalizedText as Text } from '../../utils/i18n';

const JKN_STOPS = [
  { lat: 10.9981, lng: 76.9674, stop: 'Coimbatore Junction' },
  { lat: 10.9897, lng: 76.9629, stop: 'Ukkadam Bus Terminus' },
  { lat: 10.9743, lng: 76.9541, stop: 'Athupalam' },
  { lat: 10.9516, lng: 76.9301, stop: 'Kuniyamuthur Bus Stand' },
];

const BUS_ROUTES: Record<string, { lat: number; lng: number; stop: string }[]> = {
  '1': [
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
    { lat: 11.0107, lng: 76.9629, stop: 'Town Hall' },
    { lat: 11.0048, lng: 76.9652, stop: 'Race Course' },
    { lat: 10.9981, lng: 76.9674, stop: 'Coimbatore Junction' },
    { lat: 10.9862, lng: 76.9722, stop: 'Ukkadam' },
  ],
  '2': [
    { lat: 11.0072, lng: 77.0372, stop: 'Singanallur' },
    { lat: 11.0247, lng: 77.0270, stop: 'Peelamedu' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
    { lat: 11.0107, lng: 76.9629, stop: 'Town Hall' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
  ],
  '3': [
    { lat: 10.9981, lng: 76.9674, stop: 'Coimbatore Junction' },
    { lat: 11.0107, lng: 76.9629, stop: 'Town Hall' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
    { lat: 11.0411, lng: 76.9628, stop: 'Vadavalli' },
    { lat: 11.0678, lng: 77.0037, stop: 'Saravanampatti' },
  ],
  '4': [
    { lat: 11.0247, lng: 77.0270, stop: 'Peelamedu' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
    { lat: 11.0060, lng: 76.9532, stop: 'RS Puram' },
    { lat: 11.0107, lng: 76.9629, stop: 'Town Hall' },
    { lat: 10.9862, lng: 76.9722, stop: 'Ukkadam' },
  ],
  '5': [
    { lat: 11.0060, lng: 76.9532, stop: 'RS Puram' },
    { lat: 11.0048, lng: 76.9652, stop: 'Race Course' },
    { lat: 11.0139, lng: 76.9412, stop: 'Papanaickenpalayam' },
    { lat: 11.0231, lng: 76.9358, stop: 'Hopes College' },
  ],
  '6': [
    { lat: 11.0411, lng: 76.9628, stop: 'Vadavalli' },
    { lat: 11.0243, lng: 76.9476, stop: 'Saibaba Colony' },
    { lat: 11.0060, lng: 76.9532, stop: 'RS Puram' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
  ],
  '7': [
    { lat: 10.9516, lng: 76.9301, stop: 'Kuniyamuthur' },
    { lat: 10.9657, lng: 76.9493, stop: 'Podanur' },
    { lat: 10.9981, lng: 76.9674, stop: 'Coimbatore Junction' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
  ],
  '8': [
    { lat: 11.0247, lng: 77.1273, stop: 'Sulur' },
    { lat: 11.0247, lng: 77.0270, stop: 'Peelamedu' },
    { lat: 11.0168, lng: 76.9558, stop: 'Gandhipuram Bus Stand' },
  ],
  '9':  JKN_STOPS,
  '10': JKN_STOPS,
  '11': JKN_STOPS,
  '12': JKN_STOPS,
  '13': JKN_STOPS,
};

const OCCUPANCY_COLOR: Record<string, string> = { Low: '#10B981', Medium: '#F59E0B', High: '#EF4444' };
const OCCUPANCY_PCT: Record<string, number> = { Low: 30, Medium: 65, High: 90 };

function buildBusWalletBooking(params: {
  busId?: string;
  number?: string;
  from: string;
  dest: string;
  fare: number;
  stopsCount: number;
}): PaidBooking {
  const ts = Date.now();
  const now = new Date(ts);
  const stamp = ts.toString().slice(-8);
  return {
    id: `BUS_${params.busId ?? '1'}_${ts}`,
    route: params.number ?? '—',
    from: params.from,
    to: params.dest,
    date: now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    seat: '—',
    fare: `\u20B9${params.fare}`,
    status: 'Active',
    pnr: `RW${stamp}`,
    stops: params.stopsCount,
    tab: 'Active',
    paidAt: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    txnRef: `TXN${stamp}`,
    farePaidNumeric: params.fare,
    paymentMethod: 'Wallet',
  };
}

function createSheetPanResponder(
  height: number,
  expanded: boolean,
  sheetY: Animated.Value,
  setExpanded: (v: boolean) => void
) {
  const SHEET_COLLAPSED = height * 0.55;
  const SHEET_EXPANDED = height * 0.88;
  let lastY = expanded ? height - SHEET_EXPANDED : SHEET_COLLAPSED;
  return PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5,
    onPanResponderMove: (_, g) => {
      sheetY.setValue(Math.min(SHEET_COLLAPSED, Math.max(height - SHEET_EXPANDED, lastY + g.dy)));
    },
    onPanResponderRelease: (_, g) => {
      const target = g.dy < -40 ? height - SHEET_EXPANDED : SHEET_COLLAPSED;
      lastY = target;
      setExpanded(target !== SHEET_COLLAPSED);
      Animated.spring(sheetY, { toValue: target, useNativeDriver: false, damping: 18 }).start();
    },
  });
}

export default function BusDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { id, number, route, eta, status, stops, occupancy } = params as Record<string, string>;

  const routeCoords = BUS_ROUTES[id] ?? BUS_ROUTES['1'];
  const [busIndex, setBusIndex] = useState(0);
  const webRef = useRef<WebView>(null);

  const [from, dest] = route?.split(' \u2192 ') ?? ['Source', 'Destination'];

  const activeCoords = useMemo(() => {
    const findClosestIdx = (name: string) => {
      const q = name.toLowerCase();
      return routeCoords.findIndex(c => c.stop.toLowerCase().includes(q) || q.includes(c.stop.toLowerCase()));
    };
    const fromIdx = findClosestIdx(from);
    const destIdx = findClosestIdx(dest);
    const startIdx = fromIdx >= 0 ? fromIdx : 0;
    const endIdx = destIdx >= 0 ? destIdx : routeCoords.length - 1;
    const directedCoords = startIdx <= endIdx
      ? routeCoords.slice(startIdx, endIdx + 1)
      : routeCoords.slice(endIdx, startIdx + 1).reverse();
    return directedCoords.length >= 2 ? directedCoords : routeCoords;
  }, [routeCoords, from, dest]);

  useEffect(() => {
    const interval = setInterval(() => {
      setBusIndex((prev) => {
        const next = (prev + 1) % activeCoords.length;
        // Just sync the progress bar — map drives itself now
        return next;
      });
    }, 120 * 40); // ~4.8s per stop, matching dense 40-step interpolation
    return () => clearInterval(interval);
  }, [activeCoords.length]);

  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const SHEET_COLLAPSED = height * 0.55;
  const [sheetY] = useState(() => new Animated.Value(SHEET_COLLAPSED));
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    Animated.spring(sheetY, { toValue: expanded ? height * 0.12 : SHEET_COLLAPSED, useNativeDriver: false, damping: 18 }).start();
  }, [sheetY, SHEET_COLLAPSED, expanded, height]);

  const panResponder = useMemo(
    () => createSheetPanResponder(height, expanded, sheetY, setExpanded),
    [height, expanded, sheetY]
  );

  const [pinModal, setPinModal] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [paid, setPaid] = useState(false);
  const RUPEE = '\u20B9';
  const FARE = 10;

  useEffect(() => {
    void hydrateStores();
  }, []);

  const handlePinKey = (k: string) => {
    if (k === '⌫') { setPinEntry(p => p.slice(0, -1)); return; }
    const next = (pinEntry + k).slice(0, 4);
    setPinEntry(next);
    if (next.length < 4) return;
    if (!walletStore.verifyPin(next)) {
      Alert.alert('Wrong PIN', 'Incorrect PIN. Try again.'); setPinEntry(''); return;
    }
    const booking = buildBusWalletBooking({
      busId: id,
      number,
      from,
      dest,
      fare: FARE,
      stopsCount: Number(stops) || activeCoords.length,
    });
    const result = walletStore.payBookingFromWallet(FARE, booking);
    if (!result.ok) {
      Alert.alert(
        result.reason === 'insufficient_balance' ? 'Insufficient Balance' : 'Payment Failed',
        result.reason === 'insufficient_balance' ? 'Please top up your wallet.' : 'Could not record booking.'
      );
      setPinEntry('');
      setPinModal(false);
      return;
    }
    setPaid(true);
    setPinEntry('');
    setPinModal(false);
    Alert.alert('Payment Successful', `${RUPEE}${FARE} paid from wallet! PNR: ${booking.pnr}`);
  };

  const isDelayed = status === 'Delayed';

  const progress = (busIndex / (activeCoords.length - 1)) * 100;
  const mapHTML = useMemo(
    () => buildMapHTML(activeCoords, activeCoords[Math.floor(activeCoords.length / 2)], number ?? '?'),
    [activeCoords, number]
  );

  return (
    <View style={styles.container}>
      <WebView ref={webRef} style={styles.map} source={{ html: mapHTML }} scrollEnabled={false} javaScriptEnabled originWhitelist={['*']} />

      <TouchableOpacity style={[styles.backBtn, { top: insets.top + 12, left: insets.left + 16 }]} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
        <Feather name="arrow-left" size={20} color="#fff" />
      </TouchableOpacity>

      <View style={[styles.liveBadge, { top: insets.top + 16, left: insets.left + 70 }]}>
        <View style={styles.liveDotSmall} />
        <Text style={styles.liveBadgeText}>LIVE</Text>
      </View>


      <Animated.View style={[styles.sheet, { top: sheetY, left: Math.max(insets.left, width - 510), right: insets.right, paddingBottom: insets.bottom }]}>
        <View {...panResponder.panHandlers} style={styles.dragArea}>
          <View style={styles.dragHandle} />
          <View style={styles.sheetTopRow}>
            <View style={styles.routeNumberBadge}>
              <Text style={styles.routeNumberText}>{number}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.routeNameText} numberOfLines={1}>{route}</Text>
              <View style={[styles.statusPill, { backgroundColor: isDelayed ? '#FEE2E2' : '#DCFCE7' }]}>
                <View style={[styles.statusDot, { backgroundColor: isDelayed ? '#DC2626' : '#16A34A' }]} />
                <Text style={[styles.statusText, { color: isDelayed ? '#DC2626' : '#16A34A' }]}>{status}</Text>
              </View>
            </View>
            <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={22} color="#94A3B8" />
          </View>
        </View>

        <ScrollView>
          <View style={styles.statsRow}>
            {[
              { icon: 'time-outline', label: 'ETA', value: eta, color: '#006B60' },
              { icon: 'map-outline', label: 'Stops', value: stops, color: '#7C3AED' },
              { icon: 'people-outline', label: 'Crowd', value: occupancy, color: OCCUPANCY_COLOR[occupancy] ?? '#F59E0B' },
              ...(isDelayed ? [{ icon: 'alert-circle-outline', label: 'Delay', value: '7m', color: '#EF4444' }] : []),
            ].map((s, i, arr) => (
              <React.Fragment key={s.label}>
                <View style={styles.statItem}>
                  <View style={[styles.statIconWrap, { backgroundColor: s.color + '18' }]}>
                    <Ionicons name={s.icon as any} size={16} color={s.color} />
                  </View>
                  <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
                {i < arr.length - 1 && <View style={styles.statDivider} />}
              </React.Fragment>
            ))}
          </View>

          <View style={styles.progressWrap}>
            <Text style={styles.progressFrom} numberOfLines={1}>{from}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: (progress + '%') as any }]} />
              <View style={[styles.progressThumb, { left: (progress + '%') as any }]} />
            </View>
            <Text style={styles.progressTo} numberOfLines={1}>{dest}</Text>
          </View>

          {expanded && (
            <View style={styles.expandedScroll}>
              <LinearGradient colors={['#103F3D', '#006B60']} style={styles.journeyCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <View style={styles.journeyRow}>
                  <View style={styles.journeyStop}>
                    <View style={styles.journeyDotGreen} />
                    <Text style={styles.journeyStopLabel}>FROM</Text>
                    <Text style={styles.journeyStopName}>{from}</Text>
                  </View>
                  <View style={styles.journeyArrowWrap}>
                    <View style={styles.journeyLine} />
                    <View style={styles.journeyEtaChip}>
                      <Ionicons name="time-outline" size={12} color="#006B60" />
                      <Text style={styles.journeyEtaText}>{eta}</Text>
                    </View>
                    <View style={styles.journeyLine} />
                  </View>
                  <View style={styles.journeyStop}>
                    <View style={styles.journeyDotRed} />
                    <Text style={styles.journeyStopLabel}>TO</Text>
                    <Text style={styles.journeyStopName}>{dest}</Text>
                  </View>
                </View>
              </LinearGradient>

              <View style={styles.occupancyCard}>
                <View style={styles.occupancyHeader}>
                  <Ionicons name="people" size={18} color={OCCUPANCY_COLOR[occupancy] ?? '#F59E0B'} />
                  <Text style={styles.occupancyTitle}>Bus Occupancy</Text>
                  <Text style={[styles.occupancyPct, { color: OCCUPANCY_COLOR[occupancy] ?? '#F59E0B' }]}>{OCCUPANCY_PCT[occupancy] ?? 65}%</Text>
                </View>
                <View style={styles.occupancyTrack}>
                  <View style={[styles.occupancyFill, { width: ((OCCUPANCY_PCT[occupancy] ?? 65) + '%') as any, backgroundColor: OCCUPANCY_COLOR[occupancy] ?? '#F59E0B' }]} />
                </View>
                <Text style={styles.occupancyHint}>
                  {occupancy === 'Low' ? '🟢 Plenty of seats available' : occupancy === 'Medium' ? '🟡 Moderate — some seats left' : '🔴 Very crowded — standing only'}
                </Text>
              </View>

              {isDelayed && (
                <View style={styles.delayCard}>
                  <Ionicons name="alert-circle" size={20} color="#DC2626" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.delayTitle}>Delayed by 7 minutes</Text>
                    <Text style={styles.delayReason}>Heavy traffic near signal</Text>
                  </View>
                </View>
              )}

              <Text style={styles.timelineTitle}>Route Stops</Text>
              {activeCoords.map((pt, i) => {
                const isPassed = i <= busIndex;
                const isCurrent = i === busIndex;
                return (
                  <View key={i} style={styles.timelineRow}>
                    <View style={styles.timelineLeft}>
                      <View style={[styles.timelineDot, isPassed && styles.timelineDotPassed, isCurrent && styles.timelineDotCurrent]}>
                        {isCurrent && <View style={styles.timelineDotInner} />}
                      </View>
                      {i < activeCoords.length - 1 && <View style={[styles.timelineConnector, isPassed && styles.timelineConnectorPassed]} />}
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={[styles.timelineStop, isCurrent && { color: '#006B60', fontWeight: '800' }]}>{pt.stop}</Text>
                      {isCurrent && <Text style={styles.timelineCurrent}>Bus is here</Text>}
                      {isPassed && !isCurrent && <Text style={styles.timelinePassed}>Passed</Text>}
                    </View>
                  </View>
                );
              })}
              <View style={{ height: 40 }} />
            </View>
          )}

          {!expanded && (
            <View style={styles.liveRow}>
              <View style={styles.liveDotGreen} />
              <Text style={styles.liveText}>Live tracking — updating every 2s</Text>
              <Text style={styles.swipeHint}>Swipe up</Text>
            </View>
          )}

          <View style={styles.payRow}>
            {paid ? (
              <View style={styles.paidBadge}>
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                <Text style={styles.paidBadgeText}>Paid {RUPEE}10</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.payBtn} onPress={() => { setPinEntry(''); setPinModal(true); }}>
                <Ionicons name="wallet-outline" size={18} color="#fff" />
                <Text style={styles.payBtnText}>Pay {RUPEE}10 via Wallet</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </Animated.View>

      <Modal visible={pinModal} transparent animationType="slide" onRequestClose={() => setPinModal(false)}>
        <View style={styles.pinOverlay}>
          <TransitSheet style={styles.pinSheet}>
            <View style={styles.pinSheetHeader}>
              <Text style={styles.pinSheetTitle}>Enter Wallet PIN</Text>
              <TouchableOpacity onPress={() => setPinModal(false)} style={styles.pinSheetClose}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.pinSheetSub}>Pay {RUPEE}10 from Loop Wallet</Text>
            <View style={styles.pinAmtBadge}>
              <Text style={styles.pinAmtText}>{RUPEE}10.00</Text>
            </View>
            <View style={styles.pinDotRow}>
              {[0,1,2,3].map(i => (
                <View key={i} style={[styles.pinDot, pinEntry.length > i && styles.pinDotFilled]} />
              ))}
            </View>
            <View style={styles.pinPad}>
              {[['1','2','3'],['4','5','6'],['7','8','9'],['','0','⌫']].map((row, ri) => (
                <View key={ri} style={styles.pinRow}>
                  {row.map((k, ki) => (
                    <TouchableOpacity key={ki} style={[styles.pinKey, k === '' && { opacity: 0 }]}
                      onPress={() => k !== '' && handlePinKey(k)}>
                      <Text style={styles.pinKeyText}>{k}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </TransitSheet>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#142635' },
  map: { ...StyleSheet.absoluteFill },
  backBtn: { position: 'absolute', top: 52, left: 16, zIndex: 20, backgroundColor: 'rgba(15,23,42,0.85)', borderRadius: 22, padding: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  liveBadge: { position: 'absolute', top: 54, left: 70, zIndex: 20, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(15,23,42,0.85)', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(16,185,129,0.25)' },
  liveDotSmall: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#10B981' },
  liveBadgeText: { fontSize: 12, fontWeight: '800', color: '#10B981', letterSpacing: 1.5 },
  twinBtnText: { color: '#66C3C1', fontSize: 12, fontWeight: '700' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FAFCFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, elevation: 24, shadowColor: '#103F3D', shadowOpacity: 0.22, shadowRadius: 28 },
  dragArea: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  dragHandle: { width: 36, height: 4, borderRadius: 4, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 10 },
  sheetTopRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  routeNumberBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: '#006B60' },
  routeNumberText: { fontSize: 18, fontWeight: '900', color: '#fff' },
  routeNameText: { fontSize: 13, fontWeight: '700', color: '#142635', marginBottom: 5 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, backgroundColor: '#fff', borderRadius: 16, padding: 10, marginBottom: 10, elevation: 3, borderWidth: 1, borderColor: 'rgba(23,107,135,0.06)' },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 12, fontWeight: '900' },
  statLabel: { fontSize: 9, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' },
  statDivider: { width: 1, height: 36, backgroundColor: '#EEF2F7' },
  progressWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, gap: 8, marginBottom: 8, backgroundColor: '#fff', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#F4F7F9' },
  progressFrom: { fontSize: 10, fontWeight: '800', color: '#10B981', maxWidth: 65 },
  progressTrack: { flex: 1, height: 7, backgroundColor: '#E5EFF1', borderRadius: 4, overflow: 'visible' },
  progressFill: { height: 7, backgroundColor: '#10B981', borderRadius: 4 },
  progressThumb: { position: 'absolute', top: -5, width: 17, height: 17, borderRadius: 9, backgroundColor: '#006B60', borderWidth: 2.5, borderColor: '#fff', elevation: 5, marginLeft: -8 },
  progressTo: { fontSize: 10, fontWeight: '800', color: '#EF4444', maxWidth: 65, textAlign: 'right' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, marginBottom: 8, backgroundColor: '#F0FDF4', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(16,185,129,0.18)' },
  liveDotGreen: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#10B981' },
  liveText: { flex: 1, fontSize: 11, color: '#059669', fontWeight: '600' },
  swipeHint: { fontSize: 11, color: '#006B60', fontWeight: '700' },
  expandedScroll: { paddingHorizontal: 16 },
  journeyCard: { borderRadius: 22, padding: 22, marginBottom: 14, overflow: 'hidden' },
  journeyRow: { flexDirection: 'row', alignItems: 'center' },
  journeyStop: { flex: 1, alignItems: 'center', gap: 7 },
  journeyDotGreen: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#10B981', borderWidth: 2.5, borderColor: '#fff' },
  journeyDotRed: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#EF4444', borderWidth: 2.5, borderColor: '#fff' },
  journeyStopLabel: { fontSize: 10, color: 'rgba(255,255,255,0.65)', fontWeight: '800', letterSpacing: 1.5 },
  journeyStopName: { fontSize: 15, color: '#fff', fontWeight: '900', textAlign: 'center' },
  journeyArrowWrap: { flex: 1, alignItems: 'center', gap: 6 },
  journeyLine: { height: 1.5, width: '100%', backgroundColor: 'rgba(255,255,255,0.25)' },
  journeyEtaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  journeyEtaText: { fontSize: 13, fontWeight: '900', color: '#006B60' },
  occupancyCard: { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: '#F4F7F9' },
  occupancyHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  occupancyTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#172B3A' },
  occupancyPct: { fontSize: 18, fontWeight: '900' },
  occupancyTrack: { height: 10, backgroundColor: '#F4F7F9', borderRadius: 6, overflow: 'hidden', marginBottom: 10 },
  occupancyFill: { height: 10, borderRadius: 6 },
  occupancyHint: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  delayCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFF5F5', borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1.5, borderColor: '#FECACA' },
  delayTitle: { fontSize: 14, fontWeight: '800', color: '#DC2626' },
  delayReason: { fontSize: 12, color: '#EF4444', marginTop: 3 },
  timelineTitle: { fontSize: 16, fontWeight: '800', color: '#142635', marginBottom: 16 },
  timelineRow: { flexDirection: 'row', gap: 14, minHeight: 54 },
  timelineLeft: { alignItems: 'center', width: 22 },
  timelineDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#F4F7F9', borderWidth: 2, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  timelineDotPassed: { backgroundColor: '#10B981', borderColor: '#10B981' },
  timelineDotCurrent: { backgroundColor: '#006B60', borderColor: '#BFDBFE', borderWidth: 3, width: 22, height: 22, borderRadius: 11 },
  timelineDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  timelineConnector: { flex: 1, width: 2, backgroundColor: '#E2E8F0', marginVertical: 2 },
  timelineConnectorPassed: { backgroundColor: '#10B981' },
  timelineContent: { flex: 1, paddingBottom: 18 },
  timelineStop: { fontSize: 14, fontWeight: '600', color: '#374151' },
  timelineCurrent: { fontSize: 11, color: '#006B60', fontWeight: '700', marginTop: 3 },
  timelinePassed: { fontSize: 11, color: '#10B981', fontWeight: '600', marginTop: 3 },

  payRow: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#006B60', borderRadius: 16, paddingVertical: 14 },
  payBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  paidBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#ECFDF5', borderRadius: 16, paddingVertical: 14, borderWidth: 1.5, borderColor: '#10B981' },
  paidBadgeText: { color: '#10B981', fontSize: 16, fontWeight: '700' },

  pinOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  pinSheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, alignItems: 'center' },
  pinSheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 6 },
  pinSheetTitle: { fontSize: 18, fontWeight: '800', color: '#172B3A' },
  pinSheetClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F4F7F9', alignItems: 'center', justifyContent: 'center' },
  pinSheetSub: { fontSize: 13, color: '#94A3B8', marginBottom: 12, alignSelf: 'flex-start' },
  pinAmtBadge: { backgroundColor: '#EAF3F4', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 10, marginBottom: 24 },
  pinAmtText: { fontSize: 28, fontWeight: '900', color: '#006B60' },
  pinDotRow: { flexDirection: 'row', gap: 12, marginBottom: 28 },
  pinDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#CBD5E1', backgroundColor: '#fff' },
  pinDotFilled: { backgroundColor: '#006B60', borderColor: '#006B60' },
  pinPad: { width: '100%', maxWidth: 320, gap: 10 },
  pinRow: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  pinKey: { width: 80, height: 60, borderRadius: 16, backgroundColor: '#F4F7F9', alignItems: 'center', justifyContent: 'center' },
  pinKeyText: { fontSize: 24, fontWeight: '700', color: '#172B3A' },
});
