import { TransitSheet, useTransitLayout, Masthead, transit } from '@/components/transit';
import React, { useState, useEffect } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { UpcomingFeatureModal } from "@/components/upcoming-feature-modal";
import { featureAvailability, upcomingFeatureCopy } from "../utils/feature-availability";
import { walletStore, bookingStore, hydrateStores, PaidBooking } from "../utils/walletStore";
import { calculateCancellationRefund } from "../utils/intercity";
import { LocalizedAlert as Alert, LocalizedText as Text, useTranslation } from "../utils/i18n";


const TABS = ["Active", "Upcoming", "Past"];

const BOOKINGS = [
  {
    id: "B001", route: "1A", from: "Gandhipuram", to: "Ukkadam",
    date: "Today", time: "9:20 AM", seat: "A4", fare: "₹18",
    status: "Active", pnr: "RW20240001", stops: 10,
    tab: "Active",
  },
  {
    id: "B002", route: "6D", from: "Singanallur", to: "Gandhipuram",
    date: "Tomorrow", time: "7:00 AM", seat: "B2", fare: "₹22",
    status: "Upcoming", pnr: "RW20240002", stops: 15,
    tab: "Upcoming",
  },
  {
    id: "B003", route: "33", from: "RS Puram", to: "Hopes College",
    date: "15 Jul", time: "8:30 AM", seat: "C1", fare: "₹15",
    status: "Upcoming", pnr: "RW20240003", stops: 12,
    tab: "Upcoming",
  },
  {
    id: "B004", route: "11", from: "Coimbatore Jn", to: "Saravanampatti",
    date: "10 Jul", time: "8:10 AM", seat: "A7", fare: "₹30",
    status: "Used", pnr: "RW20240004", stops: 20,
    tab: "Past",
  },
  {
    id: "B005", route: "20C", from: "Peelamedu", to: "Ukkadam",
    date: "8 Jul", time: "5:30 PM", seat: "D3", fare: "₹26",
    status: "Cancelled", pnr: "RW20240005", stops: 18,
    tab: "Past",
  },
];

export default function BookingsScreen({ onBack }: { onBack?: () => void }) {
  const { columns, compact } = useTransitLayout();
  const { t } = useTranslation();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("Active");
  const [qrBooking, setQrBooking] = useState<any>(null);
  const [payBooking, setPayBooking] = useState<any>(null);
  const [cancelBooking, setCancelBooking] = useState<PaidBooking | null>(null);
  const [paidBookings, setPaidBookings] = useState<PaidBooking[]>(bookingStore.paid);
  const [upiDisabledModal, setUpiDisabledModal] = useState(false);

  useEffect(() => {
    void hydrateStores().then(() => setPaidBookings([...bookingStore.paid]));
    const unsub = bookingStore.subscribe(() => setPaidBookings([...bookingStore.paid]));
    return () => {
      unsub();
    };
  }, []);

  const handleUpiUnavailable = () => {
    if (!featureAvailability.payments.unverifiedUpi) {
      setPayBooking(null);
      setUpiDisabledModal(true);
    }
  };

  const handleDemoWalletPay = (booking: any) => {
    const amt = Number(String(booking.fare).replace(/[^0-9.]/g, "")) || 0;
    if (amt <= 0) return;
    if (walletStore.balance < amt) {
      Alert.alert("Insufficient Balance", "Please top up your wallet.");
      return;
    }
    const now = new Date();
    const paid: PaidBooking = {
      ...booking,
      paidAt: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      txnRef: "TXN" + Date.now().toString().slice(-8),
      tab: booking.tab,
      paymentMethod: "Wallet",
      farePaidNumeric: amt,
    };
    const result = walletStore.payBookingFromWallet(amt, paid);
    if (!result.ok) {
      Alert.alert("Insufficient Balance", "Please top up your wallet.");
      return;
    }
    setPayBooking(null);
    setQrBooking(paid);
  };

  const isPaid = (id: string) => bookingStore.has(id);

  const allBookings = [...paidBookings, ...BOOKINGS.filter(b => !paidBookings.find(p => p.id === b.id))];
  const filtered = allBookings.filter(b => b.tab === activeTab);
  const activeCount = allBookings.filter(b => b.tab === "Active").length;
  const upcomingCount = allBookings.filter(b => b.tab === "Upcoming").length;
  const totalSpent = allBookings
    .filter(b => b.status !== "Cancelled")
    .reduce((sum, b) => sum + (Number(String(b.fare).replace(/[^0-9.]/g, "")) || 0), 0);
  const cancelPreview = cancelBooking
    ? calculateCancellationRefund(
        cancelBooking.departureIso,
        cancelBooking.farePaidNumeric ?? (Number(cancelBooking.fare.replace(/[^0-9.]/g, "")) || 0),
        Boolean(cancelBooking.flexiTicket),
        cancelBooking.status === "Cancelled"
      )
    : null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.hero}>
        <View style={styles.heroHeader}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/choose")))}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.heroTitle}>My Bookings</Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.push("/intercity")}>
            <Ionicons name="add-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {!compact && (<View style={styles.summaryRow}>
          {[
            { label: "Active", value: String(activeCount), icon: "ticket", color: "#4ADE80" },
            { label: "Upcoming", value: String(upcomingCount), icon: "calendar", color: "#FBBF24" },
            { label: "Total Spent", value: `₹${Math.round(totalSpent)}`, icon: "wallet", color: "#A78BFA" },
          ].map(s => (
            <View key={s.label} style={styles.summaryCard}>
              <Ionicons name={s.icon as any} size={20} color={s.color} />
              <Text style={styles.summaryValue}>{s.value}</Text>
              <Text style={styles.summaryLabel}>{s.label}</Text>
            </View>
          ))}
        </View>)}
      </Masthead>

      <View style={styles.tabsWrap}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, activeTab === t && styles.tabActive]}
            onPress={() => setActiveTab(t)}
          >
            <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.list, columns && filtered.length > 0 && { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start" }]}>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="ticket-outline" size={56} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No {activeTab} bookings</Text>
            <Text style={styles.emptySub}>Book a ticket to see it here</Text>
            <TouchableOpacity style={styles.bookNowBtn} onPress={() => router.push("/choose")}>
              <Text style={styles.bookNowText}>Book Now</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(b => (
            <View key={b.id} style={columns && { width: "48.5%" }}>
              <TicketCard
                booking={b}
                paid={isPaid(b.id)}
                onShowQR={() => setQrBooking(b)}
                onPay={() => setPayBooking(b)}
                onViewIntercity={() => router.push({ pathname: "/intercity/ticket/[pnr]", params: { pnr: b.pnr } })}
                onCancel={() => setCancelBooking(b as PaidBooking)}
              />
            </View>
          ))
        )}
      </ScrollView>
      {/* QR Modal */}
      <Modal visible={!!qrBooking} transparent animationType="slide" onRequestClose={() => setQrBooking(null)}>
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>E-Ticket QR</Text>
              <TouchableOpacity onPress={() => setQrBooking(null)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {qrBooking && (
              <>
                <View style={styles.qrWrap}>
                  <QRCode
                    value={JSON.stringify({ pnr: qrBooking.pnr, route: qrBooking.route, from: qrBooking.from, to: qrBooking.to, seat: qrBooking.seat, date: qrBooking.date, time: qrBooking.time, fare: qrBooking.fare })}
                    size={200}
                    color={transit.night}
                    backgroundColor="#fff"
                  />
                </View>
                <Text style={styles.qrPnr}>PNR: {qrBooking.pnr}</Text>
                <Text style={styles.qrRoute}>Route {qrBooking.route} · {qrBooking.from} → {qrBooking.to}</Text>
                <View style={styles.qrDetails}>
                  <Text style={styles.qrDetailText}>📅 {qrBooking.date} at {qrBooking.time}</Text>
                  <Text style={styles.qrDetailText}>💺 Seat {qrBooking.seat} · {qrBooking.fare}</Text>
                </View>
                <Text style={styles.qrHint}>Show this QR to the conductor for verification</Text>
                {qrBooking.txnRef && (
                  <View style={styles.txnRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                    <Text style={styles.txnText}>Paid · Txn: {qrBooking.txnRef} · {qrBooking.paidAt}</Text>
                  </View>
                )}
              </>
            )}
          </TransitSheet>
        </View>
      </Modal>

      {/* PAY Modal */}
      <Modal visible={!!payBooking} transparent animationType="slide" onRequestClose={() => setPayBooking(null)}>
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pay for Ticket</Text>
              <TouchableOpacity onPress={() => setPayBooking(null)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {payBooking && (
              <>
                <LinearGradient colors={transit.action} style={styles.payAmtCard}>
                  <Text style={styles.payAmtLabel}>Amount to Pay</Text>
                  <Text style={styles.payAmtValue}>{payBooking.fare}</Text>
                  <Text style={styles.payAmtRoute}>Route {payBooking.route} · {payBooking.from} → {payBooking.to}</Text>
                  <Text style={styles.payAmtUpi}>{`${t("Available Balance")}: ₹${walletStore.balance}`}</Text>
                </LinearGradient>

                <TouchableOpacity
                  style={[styles.gpayDirectBtn, { borderColor: transit.blue, marginBottom: 10 }]}
                  onPress={() => handleDemoWalletPay(payBooking)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="wallet" size={22} color={transit.blue} />
                  <Text style={[styles.gpayDirectText, { color: transit.blue }]}>{`${t("Pay")} ${payBooking.fare} (${t("Loop Wallet")})`}</Text>
                  <Ionicons name="arrow-forward" size={20} color={transit.blue} />
                </TouchableOpacity>

                <TouchableOpacity style={[styles.gpayDirectBtn, { opacity: 0.65 }]} onPress={handleUpiUnavailable} activeOpacity={0.85}>
                  <View style={styles.gpayLogoRow}>
                    <Text style={[styles.gpayLetter, { color: "#4285F4" }]}>G</Text>
                    <Text style={[styles.gpayLetter, { color: "#EA4335" }]}>P</Text>
                    <Text style={[styles.gpayLetter, { color: "#FBBC05" }]}>a</Text>
                    <Text style={[styles.gpayLetter, { color: "#34A853" }]}>y</Text>
                  </View>
                  <Text style={styles.gpayDirectText}>Pay {payBooking.fare} via Google Pay</Text>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: transit.muted }}>Coming soon</Text>
                </TouchableOpacity>

                <Text style={styles.payNote}>
                  External UPI redirects are disabled in demo mode until backend payment verification is active.
                </Text>
              </>
            )}
          </TransitSheet>
        </View>
      </Modal>

      {/* Cancel Intercity Ticket Modal */}
      <Modal visible={!!cancelBooking} transparent animationType="slide" onRequestClose={() => setCancelBooking(null)}>
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirm Cancellation</Text>
              <TouchableOpacity onPress={() => setCancelBooking(null)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {cancelBooking && cancelPreview && (
              <>
                <Text style={styles.qrRoute}>{cancelBooking.operatorName ?? cancelBooking.route} · {cancelBooking.from} → {cancelBooking.to}</Text>
                <Text style={styles.qrHint}>{cancelPreview.slabLabel}</Text>
                <View style={{ width: "100%", backgroundColor: transit.paper, borderRadius: 14, padding: 14, marginTop: 14, gap: 8 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={styles.detailLabel}>Fare</Text>
                    <Text style={styles.detailValue}>{cancelBooking.fare}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={styles.detailLabel}>Cancellation Fee</Text>
                    <Text style={[styles.detailValue, { color: "#DC2626" }]}>-₹{cancelPreview.cancellationFee}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: transit.line, paddingTop: 8 }}>
                    <Text style={styles.detailValue}>Refund Amount</Text>
                    <Text style={[styles.detailValue, { color: "#059669", fontSize: 16 }]}>₹{cancelPreview.refundAmount}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 10, width: "100%", marginTop: 18 }}>
                  <TouchableOpacity
                    style={[styles.payTicketBtn, { flex: 1 }]}
                    onPress={() => setCancelBooking(null)}
                  >
                    <Text style={styles.payTicketText}>Keep Ticket</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.viewTicketBtn, { backgroundColor: "#DC2626" }]}
                    onPress={() => {
                      const refund = cancelPreview.refundAmount;
                      bookingStore.cancelBooking(cancelBooking.pnr, refund);
                      setCancelBooking(null);
                      Alert.alert(
                        "Ticket Cancelled",
                        refund > 0 ? `₹${refund} credited to Loop Wallet.` : "No refund available"
                      );
                    }}
                  >
                    <Text style={styles.viewTicketText}>Confirm Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </TransitSheet>
        </View>
      </Modal>

      {upiDisabledModal && (
        <UpcomingFeatureModal
          visible
          title={upcomingFeatureCopy.upi.title}
          message={upcomingFeatureCopy.upi.message}
          icon={upcomingFeatureCopy.upi.icon}
          onDismiss={() => setUpiDisabledModal(false)}
        />
      )}
    </SafeAreaView>
  );
}

function TicketCard({
  booking: b,
  paid,
  onShowQR,
  onPay,
  onViewIntercity,
  onCancel,
}: {
  booking: any;
  paid: boolean;
  onShowQR: () => void;
  onPay: () => void;
  onViewIntercity: () => void;
  onCancel: () => void;
}) {
  const isActive = b.status === "Active";
  const isUpcoming = b.status === "Upcoming";
  const isCancelled = b.status === "Cancelled";
  const isIntercity = Boolean(b.isIntercity);

  return (
    <View style={[styles.ticket, isCancelled && styles.ticketCancelled]}>
      {/* Top */}
      <LinearGradient
        colors={isCancelled ? ["#94A3B8", "#64748B"] : transit.action}
        style={styles.ticketTop}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      >
        <View style={styles.ticketTopLeft}>
          <Text style={styles.ticketRoute}>{b.route}</Text>
          <Text style={styles.ticketPnr}>PNR: {b.pnr}</Text>
        </View>
        <View style={styles.ticketTopRight}>
          <View style={[styles.statusBadge, { backgroundColor: isActive ? "#4ADE80" : isCancelled ? "#FCA5A5" : "#FDE68A" }]}>
            <Text style={[styles.statusBadgeText, { color: isActive ? "#065F46" : isCancelled ? "#991B1B" : "#92400E" }]}>
              {b.status}
            </Text>
          </View>
          <Text style={styles.ticketFare}>{b.fare}</Text>
        </View>
      </LinearGradient>

      {/* Notch divider */}
      <View style={styles.notchRow}>
        <View style={styles.notchLeft} />
        <View style={styles.dashedLine} />
        <View style={styles.notchRight} />
      </View>

      {/* Bottom */}
      <View style={styles.ticketBottom}>
        <View style={styles.journeyRow}>
          <View style={styles.journeyStop}>
            <View style={styles.dotGreen} />
            <Text style={styles.stopName}>{b.from}</Text>
          </View>
          <View style={styles.journeyMid}>
            <MaterialCommunityIcons name="bus" size={18} color={transit.blue} />
            <View style={styles.journeyArrow} />
          </View>
          <View style={styles.journeyStop}>
            <Ionicons name="location" size={14} color="#EF4444" />
            <Text style={styles.stopName}>{b.to}</Text>
          </View>
        </View>

        <View style={styles.ticketDetails}>
          <Detail icon="calendar-outline" label="Date" value={b.date} />
          <Detail icon="time-outline" label="Time" value={b.time} />
          <Detail icon="person-outline" label="Seat" value={b.seat} />
          <Detail icon="map-outline" label="Stops" value={`${b.stops}`} />
        </View>

        {isIntercity && !isCancelled && (
          <View style={styles.ticketActions}>
            <TouchableOpacity style={styles.viewTicketBtn} onPress={onViewIntercity}>
              <Ionicons name="qr-code-outline" size={16} color="#fff" />
              <Text style={styles.viewTicketText}>View M-Ticket</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.payTicketBtn, { borderColor: "#FECACA", backgroundColor: "#FEF2F2" }]}
              onPress={onCancel}
            >
              <Ionicons name="close-circle-outline" size={16} color="#DC2626" />
              <Text style={[styles.payTicketText, { color: "#DC2626" }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
        {isIntercity && isCancelled && (
          <TouchableOpacity style={[styles.payTicketBtn, { alignSelf: "stretch" }]} onPress={onViewIntercity}>
            <Text style={styles.payTicketText}>View M-Ticket</Text>
          </TouchableOpacity>
        )}
        {!isIntercity && isActive && (
          <View style={styles.ticketActions}>
            <TouchableOpacity style={styles.viewTicketBtn} onPress={onShowQR}>
              <Ionicons name="qr-code-outline" size={16} color="#fff" />
              <Text style={styles.viewTicketText}>Show QR Ticket</Text>
            </TouchableOpacity>
            {!paid && (
              <TouchableOpacity style={styles.payTicketBtn} onPress={onPay}>
                <Ionicons name="card-outline" size={16} color={transit.blue} />
                <Text style={styles.payTicketText}>Pay</Text>
              </TouchableOpacity>
            )}
            {paid && (
              <View style={styles.paidBadge}>
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text style={styles.paidBadgeText}>Paid</Text>
              </View>
            )}
          </View>
        )}
        {!isIntercity && isUpcoming && !paid && (
          <TouchableOpacity style={styles.payTicketBtnFull} onPress={onPay}>
            <Ionicons name="card-outline" size={16} color="#fff" />
            <Text style={styles.viewTicketText}>Pay Now</Text>
          </TouchableOpacity>
        )}
        {!isIntercity && isUpcoming && paid && (
          <View style={[styles.paidBadge, { alignSelf: "stretch", justifyContent: "center" }]}>
            <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            <Text style={styles.paidBadgeText}>Paid</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Detail({ icon, label, value }: any) {
  return (
    <View style={styles.detail}>
      <Ionicons name={icon} size={13} color={transit.muted} />
      <View>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },

  hero: { paddingBottom: 24 },
  heroHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  heroTitle: { color: "#fff", flexShrink: 1, fontSize: 24, letterSpacing: -0.8, fontWeight: "800" },

  summaryRow: { flexDirection: "row", paddingHorizontal: 16, gap: 12 },
  summaryCard: { flex: 1, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 16, padding: 14, alignItems: "center", gap: 5 },
  summaryValue: { color: "#fff", fontSize: 18, fontWeight: "900" },
  summaryLabel: { color: "rgba(255,255,255,0.75)", fontSize: 10, fontWeight: "600" },

  tabsWrap: { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: transit.paper, paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 20, backgroundColor: transit.paper, alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0" },
  tabActive: { backgroundColor: transit.blue, borderColor: transit.blue },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#fff" },

  list: { padding: 16, gap: 16 },

  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#2D4352" },
  emptySub: { fontSize: 14, color: transit.muted },
  bookNowBtn: { marginTop: 8, backgroundColor: transit.blue, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 },
  bookNowText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  ticket: { backgroundColor: "#fff", borderRadius: 20, overflow: "hidden", elevation: 4, shadowColor: transit.blue, shadowOpacity: 0.1, shadowRadius: 14 },
  ticketCancelled: { opacity: 0.75 },

  ticketTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18 },
  ticketTopLeft: { gap: 4 },
  ticketRoute: { color: "#fff", fontSize: 26, fontWeight: "900", letterSpacing: 0.5 },
  ticketPnr: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontWeight: "600" },
  ticketTopRight: { alignItems: "flex-end", gap: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusBadgeText: { fontSize: 11, fontWeight: "800" },
  ticketFare: { color: "#fff", fontSize: 22, fontWeight: "900" },

  notchRow: { flexDirection: "row", alignItems: "center", marginHorizontal: -1 },
  notchLeft: { width: 20, height: 20, borderRadius: 10, backgroundColor: transit.paper, marginLeft: -10 },
  dashedLine: { flex: 1, height: 1, borderWidth: 1, borderColor: "#E2E8F0", borderStyle: "dashed" },
  notchRight: { width: 20, height: 20, borderRadius: 10, backgroundColor: transit.paper, marginRight: -10 },

  ticketBottom: { padding: 18 },
  journeyRow: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  journeyStop: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#10B981", borderWidth: 2, borderColor: "#A7F3D0" },
  stopName: { fontSize: 14, fontWeight: "700", color: transit.ink, flex: 1 },
  journeyMid: { alignItems: "center", paddingHorizontal: 8 },
  journeyArrow: { width: 30, height: 2, backgroundColor: "#E2E8F0", marginTop: 4 },

  ticketDetails: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginBottom: 16 },
  detail: { flexDirection: "row", alignItems: "center", gap: 6, width: "45%" },
  detailLabel: { fontSize: 10, color: transit.muted, fontWeight: "600" },
  detailValue: { fontSize: 13, color: transit.ink, fontWeight: "700" },

  viewTicketBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: transit.blue, borderRadius: 14, paddingVertical: 13, flex: 1 },
  viewTicketText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  ticketActions: { flexDirection: "row", gap: 10 },
  payTicketBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, borderWidth: 1.5, borderColor: transit.blue, backgroundColor: transit.ice },
  payTicketText: { color: transit.blue, fontSize: 14, fontWeight: "700" },
  payTicketBtnFull: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: transit.blue, borderRadius: 14, paddingVertical: 13 },
  paidBadge: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, backgroundColor: "#ECFDF5", borderWidth: 1.5, borderColor: "#10B981" },
  paidBadgeText: { color: "#10B981", fontSize: 14, fontWeight: "700" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, alignItems: "center" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", marginBottom: 24 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: transit.ink },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },
  qrWrap: { padding: 20, backgroundColor: "#fff", borderRadius: 20, elevation: 6, shadowColor: transit.blue, shadowOpacity: 0.15, shadowRadius: 16, marginBottom: 20 },
  qrPnr: { fontSize: 16, fontWeight: "800", color: transit.night, letterSpacing: 1, marginBottom: 4 },
  qrRoute: { fontSize: 13, color: "#5D7081", fontWeight: "600", marginBottom: 12 },
  qrDetails: { flexDirection: "row", gap: 16, marginBottom: 16 },
  qrDetailText: { fontSize: 13, color: transit.ink, fontWeight: "600" },
  qrHint: { fontSize: 12, color: transit.muted, textAlign: "center" },

  txnRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, backgroundColor: "#ECFDF5", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  txnText: { fontSize: 11, color: "#059669", fontWeight: "600", flex: 1 },

  payAmtCard: { width: "100%", borderRadius: 20, padding: 20, marginBottom: 20, alignItems: "center", gap: 4 },
  payAmtLabel: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontWeight: "600" },
  payAmtValue: { color: "#fff", fontSize: 36, fontWeight: "900" },
  payAmtRoute: { color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "600", marginTop: 4 },
  payAmtUpi: { color: "rgba(255,255,255,0.65)", fontSize: 11, marginTop: 2 },

  gpayDirectBtn: { flexDirection: "row", alignItems: "center", width: "100%", backgroundColor: "#fff", borderRadius: 18, padding: 18, borderWidth: 2, borderColor: "#E5EFF1", gap: 12, elevation: 3, shadowColor: "#1A73E8", shadowOpacity: 0.1, shadowRadius: 8 },
  gpayLogoRow: { flexDirection: "row", gap: 1 },
  gpayLetter: { fontSize: 20, fontWeight: "900" },
  gpayDirectText: { flex: 1, fontSize: 16, fontWeight: "700", color: "#1A73E8" },

  payNote: { marginTop: 16, fontSize: 12, color: transit.muted, textAlign: "center", lineHeight: 18 },
});
