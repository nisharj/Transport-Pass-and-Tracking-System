import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View, StyleSheet, useWindowDimensions, Pressable,
  Animated, ScrollView, StatusBar,
} from "react-native";
import { WebView } from "../components/map-view";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { buildDigitalTwinHTML } from "../utils/digitalTwinHtml";
import { LocalizedText as Text, useTranslation } from "../utils/i18n";



const BLUE   = "#6CDEB8";
const GREEN  = "#68C59A";
const YELLOW = "#E5B665";
const RED    = "#D97873";
const CYAN   = "#76F2CD";
const BG     = "#102C30";

const LIVE_BUSES = [
  { id: "b1", routeNo: "1A",  lat: 11.0168, lng: 76.9558, status: "On Time",  occupancy: "Low",    color: GREEN  },
  { id: "b2", routeNo: "6D",  lat: 11.0050, lng: 76.9600, status: "Delayed",  occupancy: "High",   color: YELLOW },
  { id: "b3", routeNo: "11",  lat: 11.0274, lng: 77.0278, status: "On Time",  occupancy: "Medium", color: GREEN  },
  { id: "b4", routeNo: "20C", lat: 10.9897, lng: 76.9629, status: "Delayed",  occupancy: "High",   color: RED    },
  { id: "b5", routeNo: "33",  lat: 11.0021, lng: 77.0231, status: "On Time",  occupancy: "Low",    color: GREEN  },
  { id: "b6", routeNo: "15B", lat: 11.0100, lng: 76.9620, status: "On Time",  occupancy: "Medium", color: CYAN   },
];

const STATS = [
  { icon: "bus",           label: "Active Buses", value: "42",    color: CYAN   },
  { icon: "map-marker",    label: "Bus Stops",    value: "128",   color: BLUE   },
  { icon: "account-group", label: "Passengers",   value: "1,240", color: GREEN  },
  { icon: "alert-circle",  label: "Incidents",    value: "3",     color: RED    },
  { icon: "clock-fast",    label: "Avg Delay",    value: "4 min", color: YELLOW },
  { icon: "signal",        label: "Network",      value: "98%",   color: GREEN  },
];

function buildMapHTML(_focusedBus: typeof LIVE_BUSES[0] | null, language: 'en' | 'ta') {
  return buildDigitalTwinHTML(language);
}

export default function DigitalTwinScreen() {
  const { height } = useWindowDimensions();
  const compact = height < 540;
  const router = useRouter();
  const { language } = useTranslation();
  const { highlightRoute } = useLocalSearchParams<{ highlightRoute?: string }>();

  const webViewRef = useRef<WebView>(null);
  const [scanY]  = useState(() => new Animated.Value(0));
  const [glowOp] = useState(() => new Animated.Value(0.4));

  const [selectedBus, setSelectedBus] = useState<typeof LIVE_BUSES[0] | null>(() =>
    highlightRoute ? (LIVE_BUSES.find(b => b.routeNo === highlightRoute) ?? null) : null
  );
  const [time, setTime] = useState<Date | null>(null);
  const [busPositions] = useState(LIVE_BUSES);
  const mapHtml = useMemo(() => buildMapHTML(null, language), [language]);

  useEffect(() => {
    if (highlightRoute) {
      const match = LIVE_BUSES.find(b => b.routeNo === highlightRoute);
      if (match) {
        const timer = setTimeout(() => {
          webViewRef.current?.injectJavaScript(
            "focusBus('" + match.routeNo + "'); true;"
          );
        }, 1200);
        return () => clearTimeout(timer);
      }
    }
  }, [highlightRoute]);

  useEffect(() => {
    const initTimer = setTimeout(() => setTime(new Date()), 0);
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    Animated.loop(
      Animated.timing(scanY, { toValue: height * 0.55, duration: 3000, useNativeDriver: true })
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowOp, { toValue: 1,   duration: 1500, useNativeDriver: true }),
        Animated.timing(glowOp, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
  }, [glowOp, scanY, height]);

  const focusBus = (bus: typeof LIVE_BUSES[0]) => {
    if (selectedBus?.id === bus.id) {
      setSelectedBus(null);
    } else {
      setSelectedBus(bus);
      webViewRef.current?.injectJavaScript(
        "focusBus('" + bus.routeNo + "'); true;"
      );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* ── MAP (WebView Leaflet) ── */}
      <WebView
        ref={webViewRef}
        style={styles.map}
        source={{ html: mapHtml }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
      />

      {/* ── SCAN LINE ── */}
      <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanY }] }]} pointerEvents="none" />

      {/* ── CORNER BRACKETS ── */}
      <View style={styles.bracketTL} pointerEvents="none" />
      <View style={styles.bracketTR} pointerEvents="none" />
      <View style={styles.bracketBL} pointerEvents="none" />
      <View style={styles.bracketBR} pointerEvents="none" />

      {/* ── HEADER ── */}
      <SafeAreaView style={styles.safeArea} pointerEvents="box-none">
        <LinearGradient colors={["rgba(10,36,36,0.95)", "rgba(10,36,36,0.6)", "transparent"]} style={styles.headerGrad}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {router.canGoBack() && (
                <Pressable onPress={() => router.back()} style={styles.backBtn}>
                  <Ionicons name="arrow-back" size={18} color="#fff" />
                </Pressable>
              )}
              <View style={styles.logoWrap}>
                <MaterialCommunityIcons name="bus-multiple" size={20} color={CYAN} />
              </View>
              <View>
                <Text style={styles.headerTitle}>LOOP</Text>
                <Text style={styles.headerSub}>Digital Twin · Live Network</Text>
              </View>
            </View>
            <View style={styles.headerRight}>
              <Animated.View style={[styles.liveBadge, { opacity: glowOp }]}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </Animated.View>
              <View style={styles.clockBox}>
                <Text style={styles.clockText}>{time?.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</Text>
                <Text style={styles.clockDate}>{time?.toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-IN', { day: "2-digit", month: "short", year: "numeric" })}</Text>
              </View>
            </View>
          </View>

          {!compact && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsRow}>
            {STATS.map(s => (
              <View key={s.label} style={styles.statCard}>
                <MaterialCommunityIcons name={s.icon as any} size={18} color={s.color} />
                <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </ScrollView>}
        </LinearGradient>

        {/* ── SELECTED BUS PANEL ── */}
        {selectedBus && (
          <View style={styles.busPanelWrap}>
            <LinearGradient colors={["rgba(10,36,36,0.97)", "rgba(8,30,60,0.97)"]} style={styles.busPanel}>
              <View style={[styles.busPanelAccent, { backgroundColor: selectedBus.color }]} />
              <View style={styles.busPanelLeft}>
                <View style={[styles.busPanelIcon, { backgroundColor: selectedBus.color + "22", borderColor: selectedBus.color }]}>
                  <MaterialCommunityIcons name="bus" size={24} color={selectedBus.color} />
                </View>
                <View>
                  <Text style={styles.busPanelRoute}>Route {selectedBus.routeNo}</Text>
                  <Text style={styles.busPanelCoords}>{selectedBus.lat.toFixed(4)}, {selectedBus.lng.toFixed(4)}</Text>
                </View>
              </View>
              <View style={styles.busPanelRight}>
                <View style={[styles.statusChip, { backgroundColor: selectedBus.color + "22" }]}>
                  <Text style={[styles.statusChipText, { color: selectedBus.color }]}>{selectedBus.status}</Text>
                </View>
                <Text style={styles.occupancyText}>{selectedBus.occupancy} occupancy</Text>
              </View>
              <Pressable onPress={() => setSelectedBus(null)} style={styles.busPanelClose}>
                <Ionicons name="close" size={18} color="#4a6a8a" />
              </Pressable>
            </LinearGradient>
          </View>
        )}

        {/* ── BOTTOM PANEL ── */}
        <LinearGradient colors={["transparent", "rgba(10,36,36,0.7)", "rgba(10,36,36,0.97)"]} style={[styles.bottomGrad, compact && { paddingTop: 4, paddingBottom: 0 }]} pointerEvents="box-none">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.busListRow}>
            {busPositions.map(bus => (
              <Pressable key={bus.id} style={[styles.busCard, selectedBus?.id === bus.id && { borderColor: bus.color }]} onPress={() => focusBus(bus)}>
                {!compact && <View style={[styles.busCardIcon, { backgroundColor: bus.color + "18" }]}>
                  <MaterialCommunityIcons name="bus" size={20} color={bus.color} />
                </View>}
                <Text style={[styles.busCardRoute, { color: bus.color }]}>{bus.routeNo}</Text>
                <View style={[styles.busCardDot, { backgroundColor: bus.color }]} />
                <Text style={styles.busCardStatus}>{bus.status === "On Time" ? "On Time" : "Delayed"}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {!compact && <View style={styles.networkBar}>
            <NetworkStat label="Smooth"      value="58%"     color={GREEN}  />
            <NetworkStat label="Moderate"    value="27%"     color={YELLOW} />
            <NetworkStat label="Heavy"       value="15%"     color={RED}    />
            <View style={styles.networkDivider} />
            <NetworkStat label="Buses Online" value="42/48"  color={CYAN}   />
            <NetworkStat label="Stops Active" value="124/128" color={BLUE}  />
          </View>}
        </LinearGradient>
      </SafeAreaView>
    </View>
  );
}

function NetworkStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.networkStat}>
      <Text style={[styles.networkValue, { color }]}>{value}</Text>
      <Text style={styles.networkLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  map:       { ...StyleSheet.absoluteFill },
  safeArea:  { flex: 1 },

  scanLine: {
    position: "absolute", left: 0, right: 0, height: 2,
    backgroundColor: CYAN, opacity: 0.15,
  },

  bracketTL: { position: "absolute", top: 60,  left: 16,  width: 28, height: 28, borderTopWidth: 2,    borderLeftWidth: 2,   borderColor: CYAN, opacity: 0.6 },
  bracketTR: { position: "absolute", top: 60,  right: 16, width: 28, height: 28, borderTopWidth: 2,    borderRightWidth: 2,  borderColor: CYAN, opacity: 0.6 },
  bracketBL: { position: "absolute", bottom: 0, left: 16, width: 28, height: 28, borderBottomWidth: 2, borderLeftWidth: 2,   borderColor: CYAN, opacity: 0.6 },
  bracketBR: { position: "absolute", bottom: 0, right: 16,width: 28, height: 28, borderBottomWidth: 2, borderRightWidth: 2,  borderColor: CYAN, opacity: 0.6 },

  headerGrad: { paddingTop: 8, paddingBottom: 12 },
  header:     { flexWrap: "wrap", rowGap: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 10 },
  headerLeft: { marginRight: 10, flexDirection: "row", alignItems: "center", gap: 12 },
  backBtn:    { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  logoWrap:   { width: 38, height: 38, borderRadius: 10, backgroundColor: "rgba(0,229,255,0.12)", borderWidth: 1, borderColor: "rgba(0,229,255,0.3)", alignItems: "center", justifyContent: "center" },
  headerTitle:{ color: "#fff", fontSize: 18, fontWeight: "800", letterSpacing: 2 },
  headerSub:  { color: "rgba(0,229,255,0.7)", fontSize: 10, letterSpacing: 1, marginTop: 2 },
  headerRight:{ flexGrow: 1, justifyContent: "space-between", flexDirection: "row", alignItems: "center", gap: 10 },

  liveBadge:  { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(0,230,118,0.12)", borderWidth: 1, borderColor: "rgba(0,230,118,0.4)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  liveDot:    { width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN },
  liveText:   { color: GREEN, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },

  clockBox:   { alignItems: "flex-end" },
  clockText:  { color: "#fff", fontSize: 14, fontWeight: "700" },
  clockDate:  { color: "rgba(142,195,185,0.7)", fontSize: 10, marginTop: 1 },

  statsRow:   { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  statCard:   { backgroundColor: "rgba(10,22,40,0.85)", borderWidth: 1, borderColor: "rgba(0,229,255,0.15)", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, alignItems: "center", gap: 4, minWidth: 80 },
  statValue:  { fontSize: 16, fontWeight: "800" },
  statLabel:  { color: "rgba(142,195,185,0.7)", fontSize: 9, letterSpacing: 0.5 },

  busPanelWrap: { marginHorizontal: 16, marginTop: 10 },
  busPanel:     { borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "rgba(0,229,255,0.15)", overflow: "hidden" },
  busPanelAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, borderRadius: 2 },
  busPanelLeft:   { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  busPanelIcon:   { width: 44, height: 44, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  busPanelRoute:  { color: "#fff", fontSize: 15, fontWeight: "700" },
  busPanelCoords: { color: "rgba(142,195,185,0.6)", fontSize: 10, marginTop: 2 },
  busPanelRight:  { alignItems: "flex-end", gap: 4 },
  statusChip:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusChipText: { fontSize: 11, fontWeight: "700" },
  occupancyText:  { color: "rgba(142,195,185,0.6)", fontSize: 10 },
  busPanelClose:  { marginLeft: 10, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.05)", alignItems: "center", justifyContent: "center" },

  bottomGrad:   { maxWidth: 760, position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 40, paddingBottom: 16 },
  busListRow:   { paddingHorizontal: 16, gap: 10, paddingBottom: 12 },
  busCard:      { backgroundColor: "rgba(10,22,40,0.92)", borderWidth: 1, borderColor: "rgba(0,229,255,0.15)", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, alignItems: "center", gap: 4, minWidth: 80 },
  busCardIcon:  { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  busCardRoute: { fontSize: 14, fontWeight: "800" },
  busCardDot:   { width: 5, height: 5, borderRadius: 3 },
  busCardStatus:{ color: "rgba(142,195,185,0.6)", fontSize: 9 },

  networkBar:     { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: "rgba(10,36,36,0.9)", borderTopWidth: 1, borderTopColor: "rgba(0,229,255,0.1)" },
  networkStat:    { alignItems: "center", gap: 2 },
  networkValue:   { fontSize: 13, fontWeight: "800" },
  networkLabel:   { color: "rgba(142,195,185,0.5)", fontSize: 9 },
  networkDivider: { width: 1, height: 30, backgroundColor: "rgba(0,229,255,0.15)" },
});
