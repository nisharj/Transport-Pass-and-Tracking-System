import { useTransitLayout, Masthead, transit } from '@/components/transit';
import React, { useState } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { LocalizedText as Text } from "../utils/i18n";


const TABS = ["All", "Upcoming", "Completed", "Cancelled"];

const TRIPS = [
  {
    id: "1", route: "1A", from: "Gandhipuram", to: "Ukkadam",
    date: "Today, 9:20 AM", status: "Upcoming", duration: "28 min",
    stops: 10, fare: "₹18", color: transit.blue, statusColor: transit.blue, statusBg: transit.ice,
  },
  {
    id: "2", route: "6D", from: "Singanallur", to: "Gandhipuram",
    date: "Yesterday, 6:45 PM", status: "Completed", duration: "35 min",
    stops: 15, fare: "₹22", color: "#10B981", statusColor: "#10B981", statusBg: "#ECFDF5",
  },
  {
    id: "3", route: "11", from: "Coimbatore Jn", to: "Saravanampatti",
    date: "12 Jul, 8:10 AM", status: "Completed", duration: "42 min",
    stops: 20, fare: "₹30", color: "#10B981", statusColor: "#10B981", statusBg: "#ECFDF5",
  },
  {
    id: "4", route: "20C", from: "Peelamedu", to: "Ukkadam",
    date: "10 Jul, 5:30 PM", status: "Cancelled", duration: "—",
    stops: 18, fare: "₹26", color: "#EF4444", statusColor: "#EF4444", statusBg: "#FEF2F2",
  },
  {
    id: "5", route: "33", from: "RS Puram", to: "Hopes College",
    date: "8 Jul, 7:55 AM", status: "Completed", duration: "22 min",
    stops: 12, fare: "₹15", color: "#10B981", statusColor: "#10B981", statusBg: "#ECFDF5",
  },
];

const STATS = [
  { label: "Total Trips", value: "24", icon: "bus", color: transit.blue, bg: transit.ice },
  { label: "km Travelled", value: "312", icon: "map", color: "#10B981", bg: "#ECFDF5" },
  { label: "Saved Routes", value: "6", icon: "star", color: "#F59E0B", bg: "#FFFBEB" },
  { label: "Total Spent", value: "₹480", icon: "wallet", color: "#7C3AED", bg: "#F5F3FF" },
];

export default function MyTripsScreen({ onBack }: { onBack?: () => void }) {
  const { columns, compact } = useTransitLayout();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("All");

  const filtered = activeTab === "All" ? TRIPS : TRIPS.filter(t => t.status === activeTab);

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
          <Text style={styles.heroTitle}>My Trips</Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.push("/search")}>
            <Ionicons name="search-outline" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {!compact && (<View style={styles.statsRow}>
          {STATS.map(s => (
            <View key={s.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
                <Ionicons name={s.icon as any} size={18} color={s.color} />
              </View>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>)}
      </Masthead>

      {/* Tabs */}
      <View style={styles.tabsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map(t => (
            <TouchableOpacity
              key={t}
              style={[styles.tab, activeTab === t && styles.tabActive]}
              onPress={() => setActiveTab(t)}
            >
              <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.list, columns && filtered.length > 0 && { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start" }]}>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="bus-clock" size={56} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No {activeTab} trips</Text>
            <Text style={styles.emptySub}>Your {activeTab.toLowerCase()} trips will appear here</Text>
          </View>
        ) : (
          filtered.map(trip => (
            <TouchableOpacity key={trip.id} style={[styles.card, columns && { width: "48.5%" }]} activeOpacity={0.85}>
              <View style={styles.cardHeader}>
                <LinearGradient colors={transit.action} style={styles.routeBadge}>
                  <Text style={styles.routeNum}>{trip.route}</Text>
                </LinearGradient>
                <View style={styles.cardMeta}>
                  <Text style={styles.cardDate}>{trip.date}</Text>
                  <View style={[styles.statusPill, { backgroundColor: trip.statusBg }]}>
                    <View style={[styles.statusDot, { backgroundColor: trip.statusColor }]} />
                    <Text style={[styles.statusText, { color: trip.statusColor }]}>{trip.status}</Text>
                  </View>
                </View>
                <Text style={styles.fare}>{trip.fare}</Text>
              </View>

              <View style={styles.routeFlow}>
                <View style={styles.routePoint}>
                  <View style={styles.dotGreen} />
                  <Text style={styles.routeStop}>{trip.from}</Text>
                </View>
                <View style={styles.routeLine}>
                  <View style={styles.routeLineInner} />
                  <MaterialCommunityIcons name="bus" size={16} color={transit.blue} style={styles.busIcon} />
                </View>
                <View style={styles.routePoint}>
                  <Ionicons name="location" size={14} color="#EF4444" />
                  <Text style={styles.routeStop}>{trip.to}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.footerStat}>
                  <Ionicons name="time-outline" size={13} color="#64748B" />
                  <Text style={styles.footerStatText}>{trip.duration}</Text>
                </View>
                <View style={styles.footerStat}>
                  <Ionicons name="map-outline" size={13} color="#64748B" />
                  <Text style={styles.footerStatText}>{trip.stops} stops</Text>
                </View>
                {trip.status === "Upcoming" && (
                  <TouchableOpacity
                    style={styles.trackBtn}
                    onPress={() =>
                      router.push({
                        pathname: "/bus/live",
                        params: { id: trip.id, number: trip.route, route: `${trip.from} → ${trip.to}` },
                      })
                    }
                  >
                    <Ionicons name="navigate" size={13} color="#fff" />
                    <Text style={styles.trackBtnText}>Track</Text>
                  </TouchableOpacity>
                )}
                {trip.status === "Completed" && (
                  <TouchableOpacity
                    style={styles.rebookBtn}
                    onPress={() => router.push({ pathname: "/search", params: { destination: trip.to, from: trip.from } })}
                  >
                    <Text style={styles.rebookText}>Rebook</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },

  hero: { paddingBottom: 24 },
  heroHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  heroTitle: { color: "#fff", flexShrink: 1, fontSize: 24, letterSpacing: -0.8, fontWeight: "800" },

  statsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 10 },
  statCard: { flex: 1, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 16, padding: 12, alignItems: "center", gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  statValue: { color: "#fff", fontSize: 16, fontWeight: "900" },
  statLabel: { color: "rgba(255,255,255,0.75)", fontSize: 9, fontWeight: "600", textAlign: "center" },

  tabsWrap: { backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: transit.paper },
  tabs: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tab: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, backgroundColor: transit.paper, borderWidth: 1, borderColor: "#E2E8F0" },
  tabActive: { backgroundColor: transit.blue, borderColor: transit.blue },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  tabTextActive: { color: "#fff" },

  list: { padding: 16, gap: 14 },

  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#2D4352" },
  emptySub: { fontSize: 14, color: transit.muted, textAlign: "center" },

  card: { backgroundColor: "#fff", borderRadius: 18, padding: 16, elevation: 2, shadowColor: transit.night, shadowOpacity: 0.05, shadowRadius: 10 },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 12 },
  routeBadge: { width: 52, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  routeNum: { color: "#fff", fontSize: 16, fontWeight: "900" },
  cardMeta: { flex: 1, gap: 5 },
  cardDate: { fontSize: 12, color: "#64748B", fontWeight: "500" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, alignSelf: "flex-start" },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "700" },
  fare: { fontSize: 18, fontWeight: "900", color: "#142635" },

  routeFlow: { marginBottom: 14 },
  routePoint: { flexDirection: "row", alignItems: "center", gap: 10 },
  dotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#10B981", borderWidth: 2, borderColor: "#A7F3D0" },
  routeStop: { fontSize: 14, fontWeight: "700", color: transit.ink },
  routeLine: { flexDirection: "row", alignItems: "center", marginLeft: 4, marginVertical: 4 },
  routeLineInner: { width: 2, height: 18, backgroundColor: "#E2E8F0", marginRight: 8 },
  busIcon: { marginLeft: 4 },

  cardFooter: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: transit.paper, paddingTop: 12, gap: 14 },
  footerStat: { flexDirection: "row", alignItems: "center", gap: 4 },
  footerStatText: { fontSize: 12, color: "#64748B" },
  trackBtn: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: transit.blue, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 12 },
  trackBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  rebookBtn: { marginLeft: "auto", borderWidth: 1.5, borderColor: transit.blue, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
  rebookText: { color: transit.blue, fontSize: 12, fontWeight: "700" },
});
