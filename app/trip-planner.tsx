import { Masthead, transit } from '@/components/transit';
import React, { useState, useRef } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { FALLBACK_STOPS, autocompleteBusStop, BusStop } from "../utils/places";
import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../utils/i18n";

// Static route plan data keyed by "from|to"
const ROUTE_PLANS: Record<string, any> = {
  "Gandhipuram Bus Stand|Ukkadam Bus Terminus": {
    totalTime: "28 min", totalFare: "₹18", transfers: 0,
    steps: [
      { type: "walk", desc: "Walk to Gandhipuram Bus Stand", duration: "2 min" },
      { type: "bus", route: "1A", from: "Gandhipuram", to: "Ukkadam", duration: "24 min", stops: 10, fare: "₹18", status: "On Time", eta: "3 min" },
      { type: "walk", desc: "Walk to destination", duration: "2 min" },
    ],
  },
  "Gandhipuram Bus Stand|Singanallur Bus Stop": {
    totalTime: "35 min", totalFare: "₹22", transfers: 0,
    steps: [
      { type: "walk", desc: "Walk to Gandhipuram Bus Stand", duration: "2 min" },
      { type: "bus", route: "6D", from: "Gandhipuram", to: "Singanallur", duration: "31 min", stops: 15, fare: "₹22", status: "Delayed", eta: "6 min" },
      { type: "walk", desc: "Walk to destination", duration: "2 min" },
    ],
  },
  "Gandhipuram Bus Stand|Saravanampatti Bus Stop": {
    totalTime: "48 min", totalFare: "₹30", transfers: 1,
    steps: [
      { type: "walk", desc: "Walk to Gandhipuram Bus Stand", duration: "2 min" },
      { type: "bus", route: "11", from: "Gandhipuram", to: "Peelamedu", duration: "20 min", stops: 8, fare: "₹15", status: "On Time", eta: "10 min" },
      { type: "transfer", desc: "Transfer at Peelamedu Bus Stop", duration: "5 min" },
      { type: "bus", route: "S12", from: "Peelamedu", to: "Saravanampatti", duration: "18 min", stops: 6, fare: "₹15", status: "On Time", eta: "5 min" },
      { type: "walk", desc: "Walk to destination", duration: "3 min" },
    ],
  },
  "RS Puram Bus Stop|Hopes College Bus Stop": {
    totalTime: "22 min", totalFare: "₹15", transfers: 0,
    steps: [
      { type: "walk", desc: "Walk to RS Puram Bus Stop", duration: "3 min" },
      { type: "bus", route: "33", from: "RS Puram", to: "Hopes College", duration: "17 min", stops: 12, fare: "₹15", status: "On Time", eta: "5 min" },
      { type: "walk", desc: "Walk to destination", duration: "2 min" },
    ],
  },
  "Peelamedu Bus Stop|Ukkadam Bus Terminus": {
    totalTime: "40 min", totalFare: "₹26", transfers: 0,
    steps: [
      { type: "walk", desc: "Walk to Peelamedu Bus Stop", duration: "3 min" },
      { type: "bus", route: "20C", from: "Peelamedu", to: "Ukkadam", duration: "35 min", stops: 18, fare: "₹26", status: "Delayed", eta: "14 min" },
      { type: "walk", desc: "Walk to destination", duration: "2 min" },
    ],
  },
};

function buildGenericPlan(from: BusStop, to: BusStop) {
  const dist = Math.round(
    Math.sqrt((from.lat - to.lat) ** 2 + (from.lng - to.lng) ** 2) * 111
  );
  const duration = Math.max(10, dist * 3);
  const fare = `₹${Math.max(10, Math.round(dist * 2))}`;
  return {
    totalTime: `${duration} min`, totalFare: fare, transfers: 0,
    steps: [
      { type: "walk", desc: `Walk to ${from.name}`, duration: "3 min" },
      { type: "bus", route: "—", from: from.name, to: to.name, duration: `${duration - 5} min`, stops: Math.max(5, dist), fare, status: "On Time", eta: "~5 min" },
      { type: "walk", desc: "Walk to destination", duration: "2 min" },
    ],
  };
}

const STEP_COLORS: Record<string, string> = { walk: "#10B981", bus: transit.blue, transfer: "#F59E0B" };
const STEP_ICONS: Record<string, any> = { walk: "walk", bus: "bus", transfer: "swap-horizontal" };

export default function TripPlannerScreen({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const [fromStop, setFromStop] = useState<BusStop | null>(null);
  const [fromQuery, setFromQuery] = useState("");
  const [fromSuggestions, setFromSuggestions] = useState<BusStop[]>([]);
  const [showFrom, setShowFrom] = useState(false);

  const [toStop, setToStop] = useState<BusStop | null>(null);
  const [toQuery, setToQuery] = useState("");
  const [toSuggestions, setToSuggestions] = useState<BusStop[]>([]);
  const [showTo, setShowTo] = useState(false);

  const [plan, setPlan] = useState<any | null>(null);
  const [searched, setSearched] = useState(false);

  const fromDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleQuery = (
    q: string,
    setQuery: (s: string) => void,
    setSuggestions: (s: BusStop[]) => void,
    debounceRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>
  ) => {
    setQuery(q);
    const local = FALLBACK_STOPS.filter(s =>
      s.name.toLowerCase().includes(q.toLowerCase())
    );
    setSuggestions(local);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length >= 2) {
      debounceRef.current = setTimeout(async () => {
        const res = await autocompleteBusStop(q, 11.0168, 76.9558);
        setSuggestions(res);
      }, 400);
    }
  };

  const handlePlan = () => {
    if (!fromStop || !toStop) return;
    setSearched(true);
    const key = `${fromStop.name}|${toStop.name}`;
    const found = ROUTE_PLANS[key] ?? buildGenericPlan(fromStop, toStop);
    setPlan(found);
  };

  const swap = () => {
    const tmpStop = fromStop; const tmpQ = fromQuery;
    setFromStop(toStop); setFromQuery(toQuery);
    setToStop(tmpStop); setToQuery(tmpQ);
    setPlan(null); setSearched(false);
  };

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={s.hero}>
        <View style={s.heroHeader}>
          <TouchableOpacity
            style={s.backBtn}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/home")))}
          >
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={s.heroTitle}>Trip Planner</Text>
          <View style={{ width: 44 }} />
        </View>
        <Text style={s.heroSub}>Plan your journey with the best route</Text>
      </Masthead>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Card */}
        <View style={s.card}>
          {/* FROM */}
          <View style={s.inputRow}>
            <View style={s.dotBlue}><View style={s.dotInner} /></View>
            <View style={s.inputWrap}>
              <Text style={s.inputLabel}>From</Text>
              <TextInput
                style={s.input}
                placeholder="Starting stop…"
                placeholderTextColor="#9CA3AF"
                value={fromQuery}
                onChangeText={t => {
                  setFromStop(null); setShowFrom(true); setShowTo(false);
                  handleQuery(t, setFromQuery, setFromSuggestions, fromDebounce);
                }}
                onFocus={() => {
                  setShowFrom(true); setShowTo(false);
                  if (!fromQuery) setFromSuggestions(FALLBACK_STOPS.slice(0, 8));
                }}
              />
            </View>
            {fromQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setFromQuery(""); setFromStop(null); setShowFrom(false); }}>
                <Ionicons name="close-circle" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          {showFrom && (
            <View style={s.dropdown}>
              {(fromQuery ? fromSuggestions : FALLBACK_STOPS.slice(0, 8)).map(stop => (
                <TouchableOpacity key={stop.id} style={s.dropItem} onPress={() => {
                  setFromStop(stop); setFromQuery(stop.name); setShowFrom(false);
                }}>
                  <Ionicons name="radio-button-on" size={15} color={transit.blue} style={{ marginRight: 10 }} />
                  <Text style={s.dropItemText}>{stop.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={s.divider} />

          {/* TO */}
          <View style={s.inputRow}>
            <View style={s.dotRed}><Ionicons name="location" size={18} color="#EF4444" /></View>
            <View style={s.inputWrap}>
              <Text style={s.inputLabel}>To</Text>
              <TextInput
                style={s.input}
                placeholder="Destination stop…"
                placeholderTextColor="#9CA3AF"
                value={toQuery}
                onChangeText={t => {
                  setToStop(null); setShowTo(true); setShowFrom(false);
                  handleQuery(t, setToQuery, setToSuggestions, toDebounce);
                }}
                onFocus={() => {
                  setShowTo(true); setShowFrom(false);
                  if (!toQuery) setToSuggestions(FALLBACK_STOPS.slice(0, 8));
                }}
                returnKeyType="search"
                onSubmitEditing={handlePlan}
              />
            </View>
            {toQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setToQuery(""); setToStop(null); setShowTo(false); }}>
                <Ionicons name="close-circle" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          {showTo && (
            <View style={s.dropdown}>
              {(toQuery ? toSuggestions : FALLBACK_STOPS.slice(0, 8)).map(stop => (
                <TouchableOpacity key={stop.id} style={s.dropItem} onPress={() => {
                  setToStop(stop); setToQuery(stop.name); setShowTo(false);
                }}>
                  <Ionicons name="bus-outline" size={15} color={transit.blue} style={{ marginRight: 10 }} />
                  <Text style={s.dropItemText}>{stop.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <TouchableOpacity style={s.swapBtn} onPress={swap}>
            <Ionicons name="swap-vertical" size={22} color={transit.blue} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.planBtn, (!fromStop || !toStop) && { opacity: 0.5 }]}
            onPress={handlePlan}
            disabled={!fromStop || !toStop}
            activeOpacity={0.85}
          >
            <LinearGradient colors={transit.action} style={s.planBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <MaterialCommunityIcons name="map-marker-path" size={22} color="#fff" />
              <Text style={s.planBtnText}>Plan My Trip</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Results */}
        {searched && plan && (
          <>
            {/* Summary */}
            <View style={s.summaryRow}>
              <View style={s.summaryChip}>
                <Ionicons name="time-outline" size={16} color={transit.blue} />
                <Text style={s.summaryVal}>{plan.totalTime}</Text>
              </View>
              <View style={s.summaryChip}>
                <MaterialCommunityIcons name="cash" size={16} color="#10B981" />
                <Text style={s.summaryVal}>{plan.totalFare}</Text>
              </View>
              <View style={s.summaryChip}>
                <MaterialCommunityIcons name="bus-stop" size={16} color="#F59E0B" />
                <Text style={s.summaryVal}>{plan.transfers} transfer{plan.transfers !== 1 ? "s" : ""}</Text>
              </View>
            </View>

            {/* Itinerary */}
            <View style={s.itinerary}>
              <Text style={s.itineraryTitle}>Itinerary</Text>
              {plan.steps.map((step: any, i: number) => (
                <View key={i} style={s.stepRow}>
                  <View style={s.stepLeft}>
                    <View style={[s.stepIcon, { backgroundColor: STEP_COLORS[step.type] + "18" }]}>
                      <MaterialCommunityIcons
                        name={STEP_ICONS[step.type]}
                        size={20}
                        color={STEP_COLORS[step.type]}
                      />
                    </View>
                    {i < plan.steps.length - 1 && (
                      <View style={[s.stepLine, { backgroundColor: STEP_COLORS[step.type] + "40" }]} />
                    )}
                  </View>

                  <View style={s.stepContent}>
                    {step.type === "bus" ? (
                      <View style={s.busStep}>
                        <LinearGradient colors={transit.action} style={s.routeBadge}>
                          <Text style={s.routeNum}>{step.route}</Text>
                        </LinearGradient>
                        <View style={{ flex: 1 }}>
                          <Text style={s.stepTitle}>{step.from} → {step.to}</Text>
                          <Text style={s.stepSub}>{step.stops} stops · {step.duration} · {step.fare}</Text>
                          <View style={s.etaRow}>
                            <View style={[s.statusDot, { backgroundColor: step.status === "On Time" ? "#10B981" : "#F59E0B" }]} />
                            <Text style={[s.statusText, { color: step.status === "On Time" ? "#10B981" : "#F59E0B" }]}>
                              {step.status}
                            </Text>
                            <Text style={s.etaText}>· Arrives in {step.eta}</Text>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <View style={s.walkStep}>
                        <Text style={s.stepTitle}>{step.desc}</Text>
                        <Text style={s.stepSub}>{step.duration}</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>

            {/* Tips */}
            <View style={s.tipCard}>
              <Text style={s.tipTitle}>💡 Travel Tip</Text>
              <Text style={s.tipText}>
                Carry exact change for faster boarding. Avoid peak hours (8–10 AM, 5–8 PM) for a comfortable ride.
              </Text>
            </View>
          </>
        )}

        {searched && !plan && (
          <View style={s.empty}>
            <MaterialCommunityIcons name="bus-alert" size={56} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No route found</Text>
            <Text style={s.emptySub}>Try different stops or check spelling</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  hero: { paddingBottom: 24 },
  heroHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  backBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  heroTitle: { color: "#fff", flexShrink: 1, fontSize: 24, letterSpacing: -0.8, fontWeight: "800" },
  heroSub: { color: "rgba(255,255,255,0.8)", fontSize: 13, textAlign: "center", marginBottom: 8 },

  scroll: { padding: 16, paddingBottom: 40 },

  card: { backgroundColor: "#fff", borderRadius: 20, padding: 18, elevation: 4, shadowColor: transit.night, shadowOpacity: 0.06, shadowRadius: 12 },
  inputRow: { flexDirection: "row", alignItems: "center", minHeight: 52 },
  dotBlue: { width: 44, height: 44, borderRadius: 16, backgroundColor: transit.ice, alignItems: "center", justifyContent: "center" },
  dotInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: transit.blue, borderWidth: 2, borderColor: "#BDD5D9" },
  dotRed: { width: 44, height: 44, borderRadius: 16, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" },
  inputWrap: { flex: 1, marginLeft: 12 },
  inputLabel: { fontSize: 11, color: transit.muted, fontWeight: "600", marginBottom: 2 },
  input: { fontSize: 14, fontWeight: "500", color: transit.ink, padding: 0 },
  divider: { height: 1, backgroundColor: transit.paper, marginLeft: 50, marginVertical: 4 },
  swapBtn: { position: "absolute", right: 18, top: 60, width: 40, height: 40, borderRadius: 20, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 4, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8 },
  planBtn: { marginTop: 14, borderRadius: 16, overflow: "hidden" },
  planBtnGrad: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  planBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  dropdown: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: "#E2E8F0", marginTop: 4, overflow: "hidden", elevation: 6 },
  dropItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#F5F8F9" },
  dropItemText: { fontSize: 14, fontWeight: "600", color: transit.ink },

  summaryRow: { flexDirection: "row", gap: 10, marginTop: 20, marginBottom: 4 },
  summaryChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "#fff", borderRadius: 14, paddingVertical: 12, elevation: 2, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 6 },
  summaryVal: { fontSize: 13, fontWeight: "700", color: transit.ink },

  itinerary: { backgroundColor: "#fff", borderRadius: 20, padding: 18, marginTop: 16, elevation: 3, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10 },
  itineraryTitle: { fontSize: 16, fontWeight: "800", color: transit.ink, marginBottom: 16 },

  stepRow: { flexDirection: "row", marginBottom: 4 },
  stepLeft: { alignItems: "center", width: 44 },
  stepIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  stepLine: { width: 2, flex: 1, minHeight: 20, marginVertical: 4 },
  stepContent: { flex: 1, paddingLeft: 12, paddingBottom: 16 },

  busStep: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  routeBadge: { width: 52, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  routeNum: { color: "#fff", fontSize: 15, fontWeight: "900" },
  stepTitle: { fontSize: 14, fontWeight: "700", color: transit.ink },
  stepSub: { fontSize: 12, color: "#64748B", marginTop: 3 },
  etaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "700" },
  etaText: { fontSize: 11, color: transit.muted },

  walkStep: { paddingTop: 8 },

  tipCard: { backgroundColor: "#FFFBEB", borderRadius: 16, padding: 14, marginTop: 16, borderLeftWidth: 4, borderLeftColor: "#F59E0B" },
  tipTitle: { fontSize: 13, fontWeight: "700", color: "#92400E", marginBottom: 4 },
  tipText: { fontSize: 12, color: "#78350F", lineHeight: 18 },

  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#2D4352" },
  emptySub: { fontSize: 14, color: transit.muted },
});
