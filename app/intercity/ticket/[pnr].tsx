import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { IntercityTrackingModal } from '@/components/intercity/IntercityTrackingModal';
import { Masthead, TransitSheet, transit, useDesktopWeb } from '@/components/transit';
import { calculateCancellationRefund } from '@/utils/intercity';
import { bookingStore, hydrateStores, type PaidBooking } from '@/utils/walletStore';
import { LocalizedAlert as Alert, LocalizedText as Text } from '@/utils/i18n';

export default function IntercityTicketScreen() {
  const router = useRouter();
  const desktop = useDesktopWeb();
  const { pnr } = useLocalSearchParams<{ pnr?: string }>();

  const [booking, setBooking] = useState<PaidBooking | undefined>(() =>
    pnr ? bookingStore.getByPnr(pnr) : undefined
  );
  const [hydrating, setHydrating] = useState(!booking);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void hydrateStores().then(() => {
      if (!active) return;
      if (pnr) setBooking(bookingStore.getByPnr(pnr));
      setHydrating(false);
    });
    const unsub = bookingStore.subscribe(() => {
      if (pnr) setBooking(bookingStore.getByPnr(pnr));
    });
    return () => {
      active = false;
      unsub();
    };
  }, [pnr]);

  const farePaid = booking?.farePaidNumeric ?? (Number((booking?.fare ?? '0').replace(/[^0-9.]/g, '')) || 0);
  const refundPreview = useMemo(
    () =>
      calculateCancellationRefund(
        booking?.departureIso,
        farePaid,
        Boolean(booking?.flexiTicket),
        booking?.status === 'Cancelled'
      ),
    [booking?.departureIso, booking?.flexiTicket, booking?.status, farePaid]
  );

  if (hydrating && !booking) {
    return (
      <SafeAreaView style={styles.container}>
        <Masthead style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/choose')}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>M-Ticket</Text>
        </Masthead>
        <View style={styles.emptyWrap}>
          <ActivityIndicator size="large" color={transit.blue} />
        </View>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={styles.container}>
        <Masthead style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/choose')}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>M-Ticket</Text>
        </Masthead>
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons name="ticket-outline" size={56} color="#94A3B8" />
          <Text style={styles.emptyTitle}>No bookings found</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace('/bookings')}>
            <Text style={styles.primaryBtnText}>My Bookings</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isCancelled = booking.status === 'Cancelled';

  const handleShare = () => {
    void Share.share({
      message: `Loop M-Ticket\nPNR: ${booking.pnr}\n${booking.operatorName ?? booking.route} (${booking.busRegNo ?? ''})\n${booking.from} → ${booking.to}\nDate: ${booking.date} at ${booking.time}\nSeats: ${booking.seat}`,
    });
  };

  const handleConfirmCancel = () => {
    const ok = bookingStore.cancelBooking(booking.pnr, refundPreview.refundAmount);
    setCancelOpen(false);
    if (ok) {
      Alert.alert(
        'Ticket Cancelled',
        refundPreview.refundAmount > 0
          ? `₹${refundPreview.refundAmount} credited to Loop Wallet.`
          : 'No refund available'
      );
    }
  };

  const qrPayload = JSON.stringify({
    pnr: booking.pnr,
    operator: booking.operatorName ?? booking.route,
    from: booking.from,
    to: booking.to,
    seats: booking.seat,
    date: booking.date,
    time: booking.time,
    reg: booking.busRegNo,
    status: booking.status,
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/bookings')}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>M-Ticket</Text>
          <Text style={styles.headerSub}>PNR: {booking.pnr}</Text>
        </View>
        <TouchableOpacity style={styles.backBtn} onPress={handleShare}>
          <Ionicons name="share-social-outline" size={20} color="#fff" />
        </TouchableOpacity>
      </Masthead>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, desktop && styles.scrollDesktop]}
      >
        {/* Status Banner */}
        <View style={[styles.statusBanner, isCancelled ? styles.statusCancelled : styles.statusConfirmed]}>
          <Ionicons
            name={isCancelled ? 'close-circle' : 'checkmark-circle'}
            size={24}
            color={isCancelled ? '#DC2626' : '#059669'}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusTitle, { color: isCancelled ? '#991B1B' : '#065F46' }]}>
              {isCancelled ? 'Ticket Cancelled' : 'Payment Successful'}
            </Text>
            <Text style={[styles.statusSub, { color: isCancelled ? '#B91C1C' : '#047857' }]}>
              {isCancelled
                ? booking.refundAmount
                  ? `₹${booking.refundAmount} credited to Loop Wallet`
                  : 'No refund available'
                : `Paid ${booking.fare} · ${booking.paymentMethod ?? 'Wallet'} · Txn ${booking.txnRef}`}
            </Text>
          </View>
        </View>

        {/* Main Ticket Card */}
        <View style={styles.ticketCard}>
          <LinearGradient
            colors={isCancelled ? ['#64748B', '#475569'] : transit.action}
            style={styles.ticketTop}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.operatorText}>{booking.operatorName ?? booking.route}</Text>
              <Text style={styles.busTypeText}>{booking.busType ?? 'Intercity Bus'}</Text>
            </View>
            <View style={styles.pnrPill}>
              <Text style={styles.pnrLabel}>PNR</Text>
              <Text style={styles.pnrValue}>{booking.pnr}</Text>
            </View>
          </LinearGradient>

          <View style={styles.ticketBody}>
            <View style={styles.routeFlow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cityText}>{booking.from}</Text>
                <Text style={styles.timeText}>{booking.boardingPoint?.time ?? booking.time}</Text>
                <Text style={styles.dateText}>{booking.date}</Text>
              </View>
              <View style={styles.routeMid}>
                <MaterialCommunityIcons name="bus-side" size={22} color={transit.blue} />
                {booking.duration ? <Text style={styles.durText}>{booking.duration}</Text> : null}
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={styles.cityText}>{booking.to}</Text>
                <Text style={styles.timeText}>{booking.droppingPoint?.time ?? booking.arrivalTime ?? '—'}</Text>
                <Text style={styles.dateText}>{booking.droppingPoint?.dateLabel ?? booking.date}</Text>
              </View>
            </View>

            <View style={styles.metaGrid}>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>Seats</Text>
                <Text style={styles.metaVal}>{booking.seat}</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>Bus Registration</Text>
                <Text style={styles.metaVal}>{booking.busRegNo ?? 'TN 38 N 4512'}</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>Fare</Text>
                <Text style={styles.metaVal}>{booking.fare}</Text>
              </View>
            </View>

            {booking.boardingPoint && (
              <View style={styles.pointBox}>
                <Text style={styles.pointLabel}>Boarding Point</Text>
                <Text style={styles.pointName}>
                  {booking.boardingPoint.name} · {booking.boardingPoint.time}
                </Text>
                <Text style={styles.pointAddress}>{booking.boardingPoint.address}</Text>
              </View>
            )}

            {booking.droppingPoint && (
              <View style={styles.pointBox}>
                <Text style={styles.pointLabel}>Dropping Point</Text>
                <Text style={styles.pointName}>
                  {booking.droppingPoint.name} · {booking.droppingPoint.time}
                </Text>
                <Text style={styles.pointAddress}>{booking.droppingPoint.address}</Text>
              </View>
            )}

            {/* QR */}
            <View style={styles.qrSection}>
              <View style={[styles.qrFrame, isCancelled && { opacity: 0.35 }]}>
                <QRCode value={qrPayload} size={168} color={transit.night} backgroundColor="#fff" />
              </View>
              <Text style={styles.qrHint}>Show this QR to the conductor for verification</Text>
            </View>
          </View>
        </View>

        {/* Passengers */}
        {booking.passengers && booking.passengers.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Passengers List</Text>
            {booking.passengers.map((p, idx) => (
              <View
                key={`${p.seatId}-${idx}`}
                style={[styles.passengerRow, idx < (booking.passengers?.length ?? 0) - 1 && styles.rowBorder]}
              >
                <View style={styles.seatTag}>
                  <Text style={styles.seatTagText}>{p.seatLabel}</Text>
                </View>
                <Text style={styles.passengerName}>{p.fullName}</Text>
                <Text style={styles.passengerMeta}>
                  {p.age} · {p.gender}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.actionsWrap}>
          {!isCancelled && (
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setTrackingOpen(true)}>
              <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Track Live Bus</Text>
            </TouchableOpacity>
          )}

          <View style={styles.actionPair}>
            {booking.conductorPhone && (
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => void Linking.openURL(`tel:${booking.conductorPhone?.replace(/\s+/g, '')}`)}
              >
                <Ionicons name="call-outline" size={18} color={transit.blue} />
                <Text style={styles.secondaryBtnText}>Call Conductor</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleShare}>
              <Ionicons name="share-social-outline" size={18} color={transit.blue} />
              <Text style={styles.secondaryBtnText}>Share Ticket</Text>
            </TouchableOpacity>
          </View>

          {!isCancelled && refundPreview.canCancel && (
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setCancelOpen(true)}>
              <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.cancelBtnText}>Cancel Ticket</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.homeLinkBtn} onPress={() => router.replace('/choose')}>
            <Text style={styles.homeLinkText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Live Highway Tracking Modal */}
      <IntercityTrackingModal
        visible={trackingOpen}
        onClose={() => setTrackingOpen(false)}
        fromCity={booking.from}
        toCity={booking.to}
        operatorName={booking.operatorName ?? booking.route}
        busRegNo={booking.busRegNo ?? 'TN 38 N 4512'}
        arrivalTime={booking.arrivalTime}
        duration={booking.duration}
      />

      {/* Cancel Ticket Refund Modal */}
      <Modal
        visible={cancelOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCancelOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Confirm Cancellation</Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setCancelOpen(false)}>
                <Ionicons name="close" size={20} color={transit.muted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.slabText}>{refundPreview.slabLabel}</Text>
            <View style={styles.refundBox}>
              <View style={styles.refundRow}>
                <Text style={styles.refundLabel}>Fare</Text>
                <Text style={styles.refundVal}>₹{farePaid}</Text>
              </View>
              <View style={styles.refundRow}>
                <Text style={styles.refundLabel}>Cancellation Fee</Text>
                <Text style={[styles.refundVal, { color: '#DC2626' }]}>-₹{refundPreview.cancellationFee}</Text>
              </View>
              <View style={[styles.refundRow, styles.refundTotal]}>
                <Text style={styles.refundTotalLabel}>Refund Amount</Text>
                <Text style={styles.refundTotalVal}>₹{refundPreview.refundAmount}</Text>
              </View>
            </View>
            <Text style={styles.walletHint}>Refund credited to Loop Wallet</Text>
            <View style={styles.sheetBtns}>
              <TouchableOpacity style={styles.keepBtn} onPress={() => setCancelOpen(false)}>
                <Text style={styles.keepText}>Keep Ticket</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmCancelBtn} onPress={handleConfirmCancel}>
                <Text style={styles.confirmCancelText}>Confirm Cancel</Text>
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

  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: transit.ink },

  scroll: { padding: 14, gap: 12, paddingBottom: 40 },
  scrollDesktop: { maxWidth: 720, alignSelf: 'center', width: '100%' },

  statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  statusConfirmed: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  statusCancelled: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  statusTitle: { fontSize: 14, fontWeight: '800' },
  statusSub: { fontSize: 12, marginTop: 2 },

  ticketCard: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: transit.line },
  ticketTop: { flexDirection: 'row', alignItems: 'center', padding: 18, gap: 10 },
  operatorText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  busTypeText: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  pnrPill: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'flex-end' },
  pnrLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  pnrValue: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },

  ticketBody: { padding: 18, gap: 14 },
  routeFlow: { flexDirection: 'row', alignItems: 'center' },
  cityText: { fontSize: 16, fontWeight: '800', color: transit.ink },
  timeText: { fontSize: 14, fontWeight: '700', color: transit.blue, marginTop: 2 },
  dateText: { fontSize: 11, color: transit.muted, marginTop: 1 },
  routeMid: { alignItems: 'center', paddingHorizontal: 12 },
  durText: { fontSize: 10, color: transit.muted, fontWeight: '700', marginTop: 2 },

  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: transit.paper },
  metaItem: { flex: 1, minWidth: 96 },
  metaLabel: { fontSize: 10, fontWeight: '700', color: transit.muted, textTransform: 'uppercase' },
  metaVal: { fontSize: 13, fontWeight: '800', color: transit.ink, marginTop: 3 },

  pointBox: { backgroundColor: transit.paper, borderRadius: 12, padding: 12 },
  pointLabel: { fontSize: 10, fontWeight: '700', color: transit.muted, textTransform: 'uppercase' },
  pointName: { fontSize: 13, fontWeight: '800', color: transit.ink, marginTop: 3 },
  pointAddress: { fontSize: 11, color: transit.muted, marginTop: 2 },

  qrSection: { alignItems: 'center', paddingTop: 6 },
  qrFrame: { padding: 14, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: transit.line },
  qrHint: { fontSize: 11, color: transit.muted, marginTop: 10, textAlign: 'center' },

  card: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: transit.line, padding: 16 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: transit.ink, marginBottom: 10 },
  passengerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: transit.paper },
  seatTag: { backgroundColor: transit.ice, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  seatTagText: { fontSize: 12, fontWeight: '800', color: transit.blue },
  passengerName: { flex: 1, fontSize: 14, fontWeight: '700', color: transit.ink },
  passengerMeta: { fontSize: 12, color: transit.muted, fontWeight: '600' },

  actionsWrap: { gap: 10 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: transit.blue, paddingVertical: 14, borderRadius: 14 },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  actionPair: { flexDirection: 'row', gap: 10 },
  secondaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 1.5, borderColor: transit.line, paddingVertical: 12, borderRadius: 14 },
  secondaryBtnText: { color: transit.blue, fontSize: 13, fontWeight: '800' },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA', paddingVertical: 12, borderRadius: 14 },
  cancelBtnText: { color: '#DC2626', fontSize: 14, fontWeight: '800' },
  homeLinkBtn: { alignItems: 'center', paddingVertical: 10 },
  homeLinkText: { fontSize: 13, fontWeight: '700', color: transit.muted },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(16,44,48,0.52)', justifyContent: 'flex-end' },
  sheet: { padding: 20, paddingBottom: 32 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: transit.ink },
  modalClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: transit.paper, alignItems: 'center', justifyContent: 'center' },
  slabText: { fontSize: 13, color: transit.muted, marginBottom: 14 },
  refundBox: { backgroundColor: transit.paper, borderRadius: 14, padding: 14, gap: 8 },
  refundRow: { flexDirection: 'row', justifyContent: 'space-between' },
  refundLabel: { fontSize: 13, color: transit.muted },
  refundVal: { fontSize: 13, fontWeight: '700', color: transit.ink },
  refundTotal: { borderTopWidth: 1, borderTopColor: transit.line, paddingTop: 8, marginTop: 4 },
  refundTotalLabel: { fontSize: 14, fontWeight: '800', color: transit.ink },
  refundTotalVal: { fontSize: 17, fontWeight: '900', color: '#059669' },
  walletHint: { fontSize: 12, color: transit.blue, fontWeight: '600', marginTop: 10, textAlign: 'center' },
  sheetBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  keepBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, borderWidth: 1.5, borderColor: transit.line, alignItems: 'center' },
  keepText: { fontSize: 13, fontWeight: '800', color: transit.ink },
  confirmCancelBtn: { flex: 1.2, paddingVertical: 13, borderRadius: 12, backgroundColor: '#DC2626', alignItems: 'center' },
  confirmCancelText: { fontSize: 13, fontWeight: '800', color: '#fff' },
});
