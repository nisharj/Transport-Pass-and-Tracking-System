import { TransitSheet, Masthead, transit } from '@/components/transit';
import React, { useEffect, useState } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { UpcomingFeatureModal } from '@/components/upcoming-feature-modal';
import { featureAvailability, upcomingFeatureCopy } from "../utils/feature-availability";
import { hydrateStores, walletStore, type WalletLedgerEntry } from "../utils/walletStore";
import { LocalizedAlert as Alert, LocalizedText as Text, useTranslation } from "../utils/i18n";


const TOPUP_AMOUNTS = ["₹50", "₹100", "₹200", "₹500"];

const SEED_TRANSACTIONS = [
  { id: "1", title: "Bus Fare — Route 1A",    subtitle: "Gandhipuram → Ukkadam",    amount: "-₹18", date: "Today, 9:20 AM",      type: "debit",  icon: "bus" },
  { id: "2", title: "Wallet Top-up",           subtitle: "UPI — Google Pay",          amount: "+₹200", date: "Yesterday, 6:00 PM", type: "credit", icon: "wallet" },
  { id: "3", title: "Bus Fare — Route 6D",    subtitle: "Singanallur → Gandhipuram", amount: "-₹22", date: "Yesterday, 6:45 PM",  type: "debit",  icon: "bus" },
  { id: "4", title: "Cashback Reward",         subtitle: "10th trip bonus",           amount: "+₹10", date: "12 Jul, 8:10 AM",    type: "credit", icon: "gift" },
  { id: "5", title: "Bus Fare — Route 11",    subtitle: "Coimbatore Jn → Saravanampatti", amount: "-₹30", date: "12 Jul, 8:10 AM", type: "debit", icon: "bus" },
  { id: "6", title: "Wallet Top-up",           subtitle: "UPI — PhonePe",             amount: "+₹100", date: "10 Jul, 5:00 PM",   type: "credit", icon: "wallet" },
  { id: "7", title: "Bus Fare — Route 20C",   subtitle: "Peelamedu → Ukkadam",       amount: "-₹26", date: "10 Jul, 5:30 PM",    type: "debit",  icon: "bus" },
  { id: "8", title: "Referral Bonus",          subtitle: "Friend joined Loop",  amount: "+₹25", date: "8 Jul, 2:00 PM",     type: "credit", icon: "people" },
];

export default function WalletScreen({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [selectedAmount, setSelectedAmount] = useState("₹100");
  const [gpayLinked] = useState(true);
  const [pinModal, setPinModal] = useState(false);
  const [pinStep, setPinStep] = useState<"set"|"confirm"|"change_old">("set");
  const [pinEntry, setPinEntry] = useState("");
  const [pinFirst, setPinFirst] = useState("");
  const [hasPin, setHasPin] = useState(walletStore.hasPin());
  const [balance, setBalance] = useState(walletStore.balance);
  const [linkedUpi, setLinkedUpi] = useState(walletStore.linkedUpi);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>(walletStore.transactions);
  const [upiDisabledModal, setUpiDisabledModal] = useState(false);

  useEffect(() => {
    void hydrateStores().then(() => {
      setBalance(walletStore.balance);
      setHasPin(walletStore.hasPin());
      setLinkedUpi(walletStore.linkedUpi);
      setLedger([...walletStore.transactions]);
    });
    const unsub = walletStore.subscribe(() => {
      setBalance(walletStore.balance);
      setHasPin(walletStore.hasPin());
      setLinkedUpi(walletStore.linkedUpi);
      setLedger([...walletStore.transactions]);
    });
    return () => {
      unsub();
    };
  }, []);

  const handlePinKey = (k: string) => {
    if (k === "\u232b") { setPinEntry(p => p.slice(0,-1)); return; }
    const next = (pinEntry + k).slice(0, 4);
    setPinEntry(next);
    if (next.length < 4) return;

    if (pinStep === "change_old") {
      if (!walletStore.verifyPin(next)) {
        Alert.alert("Wrong PIN", "Current PIN is incorrect."); setPinEntry(""); return;
      }
      setPinStep("set"); setPinEntry(""); return;
    }
    if (pinStep === "set") {
      setPinFirst(next); setPinStep("confirm"); setPinEntry(""); return;
    }
    if (pinStep === "confirm") {
      if (next !== pinFirst) {
        Alert.alert("PIN Mismatch", "PINs don't match. Try again.");
        setPinStep("set"); setPinEntry(""); setPinFirst(""); return;
      }
      walletStore.setPin(next);
      setHasPin(true);
      setPinModal(false); setPinEntry(""); setPinFirst(""); setPinStep("set");
      Alert.alert("PIN Set", "Your wallet security PIN has been set successfully.");
    }
  };

  const openGPay = () => {
    if (!featureAvailability.payments.unverifiedUpi) {
      setUpiDisabledModal(true);
    }
  };

  const handleDemoTopUp = () => {
    const amount = parseInt(selectedAmount.replace(/[^0-9]/g, ""), 10) || 100;
    walletStore.credit(amount, {
      title: "Demo Wallet Top-up",
      subtitle: "Controlled test credit",
      icon: "wallet",
    });
    Alert.alert("Wallet Credited", `₹${amount} ${t("added to demo Loop Wallet.")}`);
  };

  const transactions = [
    ...ledger.map((tx) => ({
      id: tx.id,
      title: tx.title,
      subtitle: tx.subtitle,
      amount: `${tx.type === "credit" ? "+" : "-"}₹${tx.amount}`,
      date: tx.date,
      type: tx.type,
      icon: tx.icon,
    })),
    ...SEED_TRANSACTIONS,
  ];

  const credits = transactions.filter(t => t.type === "credit").reduce((s, t) => s + parseInt(t.amount.replace(/[^0-9]/g, ""), 10), 0);
  const debits  = transactions.filter(t => t.type === "debit").reduce((s, t)  => s + parseInt(t.amount.replace(/[^0-9]/g, ""), 10), 0);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* HERO BALANCE CARD */}
        <Masthead style={styles.hero}>
          <View style={styles.heroHeader}>
            <TouchableOpacity style={styles.backBtn} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/choose")))}>
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.heroTitle}>My Wallet</Text>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => Alert.alert("Demo Wallet", "Test balance ₹239 and default PIN 1234 are active for controlled testing.")}
            >
              <Ionicons name="help-circle-outline" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.balanceCard}>
            <View style={styles.balanceGlow} />
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <Text style={styles.balanceAmount}>₹{balance}</Text>
            <Text style={styles.balanceSubtitle}>Loop Pay</Text>

            <View style={styles.balanceStats}>
              <View style={styles.balanceStat}>
                <Ionicons name="arrow-down-circle" size={18} color="#4ADE80" />
                <View>
                  <Text style={styles.balanceStatLabel}>Total Added</Text>
                  <Text style={styles.balanceStatValue}>+₹{credits}</Text>
                </View>
              </View>
              <View style={styles.balanceStatDivider} />
              <View style={styles.balanceStat}>
                <Ionicons name="arrow-up-circle" size={18} color="#FCA5A5" />
                <View>
                  <Text style={styles.balanceStatLabel}>Total Spent</Text>
                  <Text style={styles.balanceStatValue}>-₹{debits}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Quick actions */}
          <View style={styles.quickActions}>
            {[
              { icon: "add-circle-outline", label: "Add Money", onPress: handleDemoTopUp },
              { icon: "send-outline",       label: "Pay Fare",  onPress: () => router.push("/choose") },
              { icon: "time-outline",       label: "History",   onPress: () => router.push("/bookings") },
              { icon: "refresh-outline",    label: "Reset ₹239", onPress: () => { void walletStore.resetDemoFixture(); Alert.alert("Demo Reset", "Wallet balance reset to ₹239 and test bookings cleared."); } },
            ].map(a => (
              <TouchableOpacity key={a.label} style={styles.quickAction} onPress={a.onPress}>
                <View style={styles.quickActionIcon}>
                  <Ionicons name={a.icon as any} size={22} color={transit.blue} />
                </View>
                <Text style={styles.quickActionLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Masthead>

        {/* LINKED ACCOUNTS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Linked Accounts</Text>
          <View style={styles.linkedCard}>
            <View style={styles.linkedRow}>
              <View style={styles.gpayLogo}>
                <Text style={styles.gpayLogoText}>G</Text>
                <Text style={[styles.gpayLogoText, { color: "#EA4335" }]}>P</Text>
                <Text style={[styles.gpayLogoText, { color: "#FBBC05" }]}>a</Text>
                <Text style={[styles.gpayLogoText, { color: "#34A853" }]}>y</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkedName}>Google Pay (Demo)</Text>
                <Text style={styles.linkedSub}>UPI · {linkedUpi}</Text>
              </View>
              <View style={[styles.linkedBadge, !gpayLinked && styles.linkedBadgeActive]}>
                <View style={styles.linkedDot} />
                <Text style={styles.linkedBadgeText}>Coming soon</Text>
              </View>
            </View>
          </View>
        </View>

        {/* TOP UP */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Top-up</Text>
          <View style={styles.amountRow}>
            {TOPUP_AMOUNTS.map(a => (
              <TouchableOpacity
                key={a}
                style={[styles.amountChip, selectedAmount === a && styles.amountChipActive]}
                onPress={() => setSelectedAmount(a)}
              >
                <Text style={[styles.amountChipText, selectedAmount === a && styles.amountChipTextActive]}>{a}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Pay via GPay (disabled in demo mode) */}
          <TouchableOpacity style={[styles.gpayBtn, { opacity: 0.65 }]} onPress={openGPay} activeOpacity={0.85}>
            <View style={styles.gpayBtnLogo}>
              <Text style={[styles.gpayLogoText, { fontSize: 13 }]}>G</Text>
              <Text style={[styles.gpayLogoText, { fontSize: 13, color: "#EA4335" }]}>P</Text>
              <Text style={[styles.gpayLogoText, { fontSize: 13, color: "#FBBC05" }]}>a</Text>
              <Text style={[styles.gpayLogoText, { fontSize: 13, color: "#34A853" }]}>y</Text>
            </View>
            <Text style={styles.gpayBtnText}>Pay {selectedAmount} via Google Pay</Text>
            <Text style={{ fontSize: 11, fontWeight: "700", color: transit.muted }}>Coming soon</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.topupBtn} onPress={handleDemoTopUp} activeOpacity={0.85}>
            <LinearGradient colors={transit.action} style={styles.topupBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Ionicons name="add-circle-outline" size={20} color="#fff" />
              <Text style={styles.topupBtnText}>Add {selectedAmount} to Wallet</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* SECURITY PIN */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <TouchableOpacity style={styles.pinCard} onPress={() => {
            setPinStep(hasPin ? "change_old" : "set");
            setPinEntry(""); setPinFirst(""); setPinModal(true);
          }}>
            <View style={[styles.pinIconWrap, { backgroundColor: hasPin ? "#ECFDF5" : transit.ice }]}>
              <Ionicons name={hasPin ? "lock-closed" : "lock-open-outline"} size={22} color={hasPin ? "#10B981" : transit.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pinCardTitle}>{hasPin ? "Change Wallet PIN" : "Set Wallet PIN"}</Text>
              <Text style={styles.pinCardSub}>{hasPin ? "PIN is active · tap to change" : "Protect payments with a 4-digit PIN"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        {/* OFFERS BANNER */}
        <LinearGradient colors={transit.action} style={styles.offerBanner} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <View style={styles.offerLeft}>
            <Text style={styles.offerTitle}>🎉 Get ₹25 Cashback</Text>
            <Text style={styles.offerSub}>Add ₹200 or more and get instant cashback</Text>
          </View>
          <TouchableOpacity style={styles.offerBtn} onPress={() => Alert.alert("Demo Offer", "Cashback campaigns will activate when verified server payments are connected.")}>
            <Text style={styles.offerBtnText}>Claim</Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* TRANSACTIONS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Transactions</Text>
            <TouchableOpacity onPress={() => router.push("/bookings")}>
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.txList}>
            {transactions.map((tx, i) => (
              <View key={tx.id} style={[styles.txRow, i < transactions.length - 1 && styles.txBorder]}>
                <View style={[styles.txIcon, { backgroundColor: tx.type === "credit" ? "#ECFDF5" : transit.ice }]}>
                  <Ionicons name={tx.icon as any} size={18} color={tx.type === "credit" ? "#10B981" : transit.blue} />
                </View>
                <View style={styles.txInfo}>
                  <Text style={styles.txTitle}>{tx.title}</Text>
                  <Text style={styles.txSub}>{tx.subtitle}</Text>
                  <Text style={styles.txDate}>{tx.date}</Text>
                </View>
                <Text style={[styles.txAmount, { color: tx.type === "credit" ? "#10B981" : "#EF4444" }]}>
                  {tx.amount}
                </Text>
              </View>
            ))}
          </View>
        </View>

      </ScrollView>

      {/* PIN Modal */}
      <Modal visible={pinModal} transparent animationType="slide" onRequestClose={() => setPinModal(false)}>
        <View style={styles.pinOverlay}>
          <TransitSheet style={styles.pinSheet}>
            <View style={styles.pinSheetHeader}>
              <Text style={styles.pinSheetTitle}>
                {pinStep === "change_old" ? "Enter Current PIN" : pinStep === "set" ? "Set New PIN" : "Confirm PIN"}
              </Text>
              <TouchableOpacity onPress={() => setPinModal(false)} style={styles.pinSheetClose}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.pinSheetSub}>
              {pinStep === "change_old" ? "Enter your existing 4-digit PIN" : pinStep === "set" ? "Choose a 4-digit security PIN" : "Re-enter PIN to confirm"}
            </Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  scroll: { paddingBottom: 40 },

  hero: { paddingBottom: 28 },
  heroHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  heroTitle: { color: "#fff", flexShrink: 1, fontSize: 24, letterSpacing: -0.8, fontWeight: "800" },

  balanceCard: { marginHorizontal: 20, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 20, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  balanceGlow: { position: "absolute", width: 200, height: 200, borderRadius: 100, backgroundColor: "rgba(255,255,255,0.06)", top: -60, right: -40 },
  balanceLabel: { color: "rgba(255,255,255,0.75)", fontSize: 13, fontWeight: "600", marginBottom: 6 },
  balanceAmount: { color: "#fff", fontSize: 48, fontWeight: "900", letterSpacing: -1 },
  balanceSubtitle: { color: "rgba(255,255,255,0.6)", fontSize: 12, marginBottom: 20 },
  balanceStats: { flexDirection: "row", alignItems: "center" },
  balanceStat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  balanceStatDivider: { width: 1, height: 32, backgroundColor: "rgba(255,255,255,0.2)", marginHorizontal: 16 },
  balanceStatLabel: { color: "rgba(255,255,255,0.65)", fontSize: 10, fontWeight: "600" },
  balanceStatValue: { color: "#fff", fontSize: 15, fontWeight: "800" },

  quickActions: { flexDirection: "row", paddingHorizontal: 20, gap: 12 },
  quickAction: { flex: 1, alignItems: "center", gap: 8 },
  quickActionIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 4, shadowColor: transit.blue, shadowOpacity: 0.15, shadowRadius: 8 },
  quickActionLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "600", textAlign: "center" },

  section: { marginHorizontal: 20, marginTop: 24 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#142635", marginBottom: 14 },
  seeAll: { fontSize: 13, color: transit.blue, fontWeight: "700" },

  amountRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  amountChip: { flex: 1, paddingVertical: 12, borderRadius: 14, backgroundColor: "#fff", alignItems: "center", borderWidth: 1.5, borderColor: "#E2E8F0", elevation: 2, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 6 },
  amountChipActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  amountChipText: { fontSize: 15, fontWeight: "700", color: "#64748B" },
  amountChipTextActive: { color: transit.blue },
  linkedCard: { backgroundColor: "#fff", borderRadius: 18, padding: 16, elevation: 3, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10 },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  gpayLogo: { flexDirection: "row", width: 48, height: 48, borderRadius: 14, backgroundColor: "#F5F8F9", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E2E8F0" },
  gpayLogoText: { fontSize: 15, fontWeight: "900", color: "#4285F4" },
  linkedName: { fontSize: 15, fontWeight: "700", color: transit.ink },
  linkedSub: { fontSize: 12, color: "#64748B", marginTop: 2 },
  linkedBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: transit.paper, borderWidth: 1, borderColor: "#E2E8F0" },
  linkedBadgeActive: { backgroundColor: "#ECFDF5", borderColor: "#10B981" },
  linkedDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: transit.muted },
  linkedDotActive: { backgroundColor: "#10B981" },
  linkedBadgeText: { fontSize: 12, fontWeight: "700", color: "#64748B" },
  linkedBadgeTextActive: { color: "#10B981" },

  gpayBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1.5, borderColor: "#E5EFF1", elevation: 2, shadowColor: "#1A73E8", shadowOpacity: 0.08, shadowRadius: 8, gap: 10 },
  gpayBtnLogo: { flexDirection: "row", gap: 1 },
  gpayBtnText: { flex: 1, fontSize: 15, fontWeight: "700", color: "#1A73E8" },

  topupBtn: { borderRadius: 16, overflow: "hidden" },
  topupBtnGrad: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  topupBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  offerBanner: { marginHorizontal: 20, marginTop: 20, borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center" },
  offerLeft: { flex: 1 },
  offerTitle: { color: "#fff", fontSize: 15, fontWeight: "800", marginBottom: 4 },
  offerSub: { color: "rgba(255,255,255,0.8)", fontSize: 12, lineHeight: 17 },
  offerBtn: { backgroundColor: "#fff", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  offerBtnText: { color: transit.blue, fontWeight: "800", fontSize: 13 },

  txList: { backgroundColor: "#fff", borderRadius: 20, overflow: "hidden", elevation: 3, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10 },
  txRow: { flexDirection: "row", alignItems: "center", padding: 16, gap: 14 },
  txBorder: { borderBottomWidth: 1, borderBottomColor: "#F5F8F9" },
  txIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  txInfo: { flex: 1 },
  txTitle: { fontSize: 14, fontWeight: "700", color: transit.ink },
  txSub: { fontSize: 12, color: "#64748B", marginTop: 2 },
  txDate: { fontSize: 11, color: transit.muted, marginTop: 3 },
  txAmount: { fontSize: 15, fontWeight: "800" },

  pinCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#fff", borderRadius: 18, padding: 16, elevation: 3, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10 },
  pinIconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pinCardTitle: { fontSize: 15, fontWeight: "700", color: transit.ink },
  pinCardSub: { fontSize: 12, color: "#64748B", marginTop: 2 },

  pinOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  pinSheet: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, alignItems: "center" },
  pinSheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", marginBottom: 6 },
  pinSheetTitle: { fontSize: 18, fontWeight: "800", color: transit.ink },
  pinSheetClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },
  pinSheetSub: { fontSize: 13, color: transit.muted, marginBottom: 28, alignSelf: "flex-start" },
  pinDotRow: { flexDirection: "row", gap: 20, marginBottom: 32 },
  pinDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: "#CBD5E1", backgroundColor: "#fff" },
  pinDotFilled: { backgroundColor: transit.blue, borderColor: transit.blue },
  pinPad: { width: "100%", maxWidth: 320, alignSelf: "center", gap: 10 },
  pinRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  pinKey: { flex: 1, height: 60, borderRadius: 16, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },
  pinKeyText: { fontSize: 24, fontWeight: "700", color: transit.ink },
});
