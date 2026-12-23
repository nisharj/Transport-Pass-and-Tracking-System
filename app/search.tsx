import { TransitSheet, Masthead, transit } from '@/components/transit';
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, Modal, Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { loadRoutes } from "../utils/routes";
import { findCityByName, isLikelyIntercityDestination } from "../utils/intercity";
import { LocalizedAlert as Alert, LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from "../utils/i18n";
import { walletStore, bookingStore, PaidBooking } from "../utils/walletStore";

function getArrivalTime(minutesFromNow: number, language: 'en' | 'ta') {
  const mins = typeof minutesFromNow === "number" && !isNaN(minutesFromNow) ? minutesFromNow : 0;
  return new Date(Date.now() + mins * 60000).toLocaleTimeString(language === 'ta' ? 'ta-IN' : 'en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getTodayLabel(language: 'en' | 'ta'): string {
  try {
    return new Intl.DateTimeFormat(language === 'ta' ? 'ta-IN' : 'en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return "";
  }
}

const BASE_BUSES = [
  { id: "1", route: "1A", title: "Gandhipuram", destination: "Ukkadam", via: "Town Hall, Race Course", distance: "1.1 km away", stops: 10, occupancy: "Low", etaMins: 3, nextBusMins: 12, fare: 12 },
  { id: "2", route: "6D", title: "Singanallur", destination: "Gandhipuram", via: "Peelamedu, RS Puram", distance: "2.4 km away", stops: 15, occupancy: "High", etaMins: 6, nextBusMins: 20, fare: 18 },
  { id: "3", route: "11", title: "Coimbatore Junction", destination: "Saravanampatti", via: "Gandhipuram, Vadavalli", distance: "3.8 km away", stops: 20, occupancy: "Medium", etaMins: 10, nextBusMins: 25, fare: 22 },
  { id: "4", route: "20C", title: "Peelamedu", destination: "Ukkadam", via: "Avinashi Road, Town Hall", distance: "5.2 km away", stops: 18, occupancy: "High", etaMins: 14, nextBusMins: 30, fare: 20 },
  { id: "6", route: "15B", title: "Vadavalli", destination: "Gandhipuram", via: "Saibaba Colony, RS Puram", distance: "2.9 km away", stops: 14, occupancy: "Medium", etaMins: 8, nextBusMins: 18, fare: 16 },
  { id: "7", route: "40", title: "Kuniyamuthur", destination: "Gandhipuram", via: "Podanur, Town Hall", distance: "7.1 km away", stops: 22, occupancy: "Medium", etaMins: 18, nextBusMins: 35, fare: 25 },
  { id: "8", route: "S12", title: "Sulur", destination: "Gandhipuram", via: "Peelamedu, RS Puram", distance: "9.4 km away", stops: 26, occupancy: "Low", etaMins: 22, nextBusMins: 40, fare: 30 },
  { id: "9",  route: "18",  title: "Coimbatore Junction", destination: "Kuniyamuthur", via: "Ukkadam, Athupalam", distance: "0.3 km away", stops: 7, occupancy: "Medium", etaMins: 5,  nextBusMins: 18, fare: 15, routeStops: ["Coimbatore Junction", "Town Hall", "Selvapuram", "Ukkadam Bus Terminus", "Athupalam Junction", "Kuniyamuthur", "Kuniyamuthur Bus Stand"] },
  { id: "10", route: "18A", title: "Coimbatore Junction", destination: "Kuniyamuthur", via: "Ukkadam, Athupalam", distance: "0.3 km away", stops: 7, occupancy: "Low",    etaMins: 11, nextBusMins: 25, fare: 15, routeStops: ["Coimbatore Junction", "Town Hall", "Selvapuram", "Ukkadam Bus Terminus", "Athupalam Junction", "Kuniyamuthur", "Kuniyamuthur Bus Stand"] },
  { id: "11", route: "21",  title: "Coimbatore Junction", destination: "Kuniyamuthur", via: "Ukkadam, Athupalam", distance: "0.3 km away", stops: 7, occupancy: "High",   etaMins: 19, nextBusMins: 30, fare: 15, routeStops: ["Coimbatore Junction", "Town Hall", "Selvapuram", "Ukkadam Bus Terminus", "Athupalam Junction", "Kuniyamuthur", "Kuniyamuthur Bus Stand"] },
  { id: "12", route: "21C", title: "Coimbatore Junction", destination: "Kuniyamuthur", via: "Ukkadam, Athupalam", distance: "0.3 km away", stops: 7, occupancy: "Low",    etaMins: 27, nextBusMins: 40, fare: 15, routeStops: ["Coimbatore Junction", "Town Hall", "Selvapuram", "Ukkadam Bus Terminus", "Athupalam Junction", "Kuniyamuthur", "Kuniyamuthur Bus Stand"] },
  { id: "13", route: "40",  title: "Coimbatore Junction", destination: "Kuniyamuthur", via: "Ukkadam, Athupalam", distance: "0.3 km away", stops: 7, occupancy: "Medium", etaMins: 35, nextBusMins: 50, fare: 15, routeStops: ["Coimbatore Junction", "Town Hall", "Selvapuram", "Ukkadam Bus Terminus", "Athupalam Junction", "Kuniyamuthur", "Kuniyamuthur Bus Stand"] },
];

function computeBus(b: any, etaMins: number) {
  const m = Math.max(0, etaMins);
  const timeColor = m <= 5 ? "#0BAA65" : m <= 15 ? "#F59E0B" : "#EF4444";
  const status = m <= 5 ? "On Time" : m <= 15 ? "On Time" : "Delayed";
  return { ...b, etaMins: m, time: `${m} min`, eta: `${m} min`, timeColor, status };
}

const DEFAULT_BUSES = BASE_BUSES.map(b => computeBus(b, b.etaMins));

const SORT_OPTIONS = ["Best Match", "Earliest", "Least Stops", "Least Crowded"];

export default function SearchScreen() {
  const router = useRouter();
  const { language } = useTranslation();
  const { destination, from } = useLocalSearchParams<{ destination: string; from: string }>();

  const [allBuses, setAllBuses] = useState(DEFAULT_BUSES as any[]);
  const [loading, setLoading] = useState(true);
  // Live eta counters: id -> current etaMins
  const etaRef     = useRef<Record<string, number>>(Object.fromEntries(BASE_BUSES.map(b => [b.id, b.etaMins])));
  const nextBusRef  = useRef<Record<string, number>>(Object.fromEntries(BASE_BUSES.map(b => [b.id, b.nextBusMins])));

  useEffect(() => {
    const tick = setInterval(() => {
      // decrement eta
      etaRef.current = Object.fromEntries(
        Object.entries(etaRef.current).map(([id, mins]) => {
          const base = BASE_BUSES.find(b => b.id === id);
          return [id, mins <= 0 ? (base?.etaMins ?? 5) : mins - 1];
        })
      );
      // decrement nextBus independently; reset to a fresh interval when it hits 0
      nextBusRef.current = Object.fromEntries(
        Object.entries(nextBusRef.current).map(([id, mins]) => {
          const base = BASE_BUSES.find(b => b.id === id);
          return [id, mins <= 0 ? (base?.nextBusMins ?? 15) : mins - 1];
        })
      );
      setAllBuses(prev =>
        prev.map(b => {
          if (etaRef.current[b.id] === undefined) return b;
          return { ...computeBus(b, etaRef.current[b.id]), nextBusMins: nextBusRef.current[b.id] ?? b.nextBusMins };
        })
      );
    }, 5000);
    return () => clearInterval(tick);
  }, []);
  const [sort, setSort] = useState("Best Match");
  const [destText, setDestText] = useState(destination ?? "");
  const todayLabel = useMemo(() => getTodayLabel(language), [language]);
  const [payBus, setPayBus] = useState<any>(null);
  const [walletBal, setWalletBal] = useState(walletStore.balance);
  const [pinInput, setPinInput] = useState("");
  const [pinStep, setPinStep] = useState(false);
  const [ticketBooking, setTicketBooking] = useState<PaidBooking | null>(null);

  useEffect(() => {
    const unsub = walletStore.subscribe(() => setWalletBal(walletStore.balance));
    return () => {
      unsub();
    };
  }, []);

  const openPayModal = (bus: any) => {
    setPayBus(bus);
    setPinInput("");
    setPinStep(false);
  };

  const handleWalletPay = () => {
    if (!payBus) return;
    if (walletStore.hasPin() && !pinStep) { setPinStep(true); return; }
    if (walletStore.hasPin() && !walletStore.verifyPin(pinInput)) {
      Alert.alert("Wrong PIN", "The security PIN you entered is incorrect.");
      setPinInput("");
      return;
    }
    const amt = Number(payBus.fare) || 10;
    if (walletBal < amt) { Alert.alert("Insufficient Balance", "Please top up your wallet."); return; }
    walletStore.deduct(amt);
    const txnRef = "TXN" + Date.now().toString().slice(-8);
    const pnr = "RW" + Date.now().toString().slice(-8);
    const now = new Date();
    const paid: PaidBooking = {
      id: "S" + Date.now(),
      route: payBus.route,
      from: payBus.title,
      to: payBus.destination,
      date: now.toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-IN', { day: "numeric", month: "short" }),
      time: now.toLocaleTimeString(language === 'ta' ? 'ta-IN' : 'en-IN', { hour: "2-digit", minute: "2-digit" }),
      seat: "—",
      fare: `₹${amt}`,
      status: "Active",
      pnr,
      stops: payBus.stops ?? 0,
      tab: "Active",
      paidAt: now.toLocaleTimeString(language === 'ta' ? 'ta-IN' : 'en-IN', { hour: "2-digit", minute: "2-digit" }),
      txnRef,
    };
    bookingStore.add(paid);
    setPayBus(null);
    setPinStep(false);
    setPinInput("");
    setTicketBooking(paid);
  };

  const handleGPay = async () => {
    if (!payBus) return;
    const amt = (Number(payBus.fare ?? 0) || 0).toFixed(2);
    const pa  = encodeURIComponent(walletStore.linkedUpi);
    const pn  = encodeURIComponent("Loop Fare");
    const tn  = encodeURIComponent(`Route ${payBus.route} - ${payBus.title} to ${payBus.destination}`);
    const tezUrl  = `tez://upi/pay?pa=${pa}&pn=${pn}&am=${amt}&cu=INR&tn=${tn}`;
    const upiUrl  = `upi://pay?pa=${pa}&pn=${pn}&am=${amt}&cu=INR&tn=${tn}&mode=00&purpose=00`;
    const gpayStore = `https://play.google.com/store/apps/details?id=com.google.android.apps.nbu.paisa.user`;
    setPayBus(null);
    try {
      const canTez = await Linking.canOpenURL(tezUrl);
      if (canTez) { Linking.openURL(tezUrl); return; }
      const canUpi = await Linking.canOpenURL(upiUrl);
      if (canUpi) { Linking.openURL(upiUrl); return; }
      // GPay not installed — offer to install
      Alert.alert(
        "Google Pay not found",
        "Install Google Pay to pay via UPI.",
        [
          { text: "Install", onPress: () => Linking.openURL(gpayStore) },
          { text: "Cancel", style: "cancel" },
        ]
      );
    } catch {
      Alert.alert("Payment Failed", "Could not open a UPI app.");
    }
  };

  useEffect(() => {
    let active = true;
    loadRoutes().then((adminRoutes) => {
      if (!active) return;
      if (adminRoutes.length > 0) {
        setAllBuses((current) => {
          const currentIds = new Set(current.map((bus) => String(bus.id)));
          const additions = adminRoutes
            .filter((route) => !currentIds.has(String(route.id)))
            .map((route) => ({ fare: 10, ...route, id: String(route.id) }));
          return additions.length > 0 ? [...current, ...additions] : current;
        });
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = allBuses.filter((b) => {
    const q = destText.toLowerCase().trim();
    if (!q) return true;
    const dest = (b.destination ?? "").toLowerCase();
    const via  = (b.via ?? "").toLowerCase();
    const title = (b.title ?? "").toLowerCase();
    return dest.includes(q) || via.includes(q) || title.includes(q) ||
      q.split(/\s+/).some(w => w.length > 2 && (dest.includes(w) || via.includes(w)));
  });

  const intercityDestCity = useMemo(
    () => (isLikelyIntercityDestination(destText) ? findCityByName(destText) : undefined),
    [destText]
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "Earliest") return parseInt(a.time) - parseInt(b.time);
    if (sort === "Least Stops") return a.stops - b.stops;
    if (sort === "Least Crowded") {
      const order = { Low: 0, Medium: 1, High: 2 };
      return (order[a.occupancy as keyof typeof order] ?? 0) - (order[b.occupancy as keyof typeof order] ?? 0);
    }
    return 0;
  });

  const handlePay = (bus: any) => openPayModal({ ...bus, fare: Number(bus.fare) || 10 });

  const navigateToBus = (bus: any) => {
    router.push({
      pathname: "/bus/[id]",
      params: { id: bus.id, number: bus.route, route: `${bus.title} → ${bus.destination}`, eta: bus.eta, status: bus.status, stops: String(bus.stops), occupancy: bus.occupancy },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      {/* Header */}
      <Masthead style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.routeRow}>
            <View style={styles.fromDot} />
            <Text style={styles.fromText} numberOfLines={1}>{from ?? "Your Location"}</Text>
          </View>
          <View style={styles.routeDividerRow}>
            <View style={styles.routeDividerLine} />
          </View>
          <View style={styles.routeRow}>
            <Ionicons name="location" size={14} color="#FF6B6B" />
            <TextInput
              style={styles.destInput}
              value={destText}
              onChangeText={setDestText}
              placeholder="Enter destination"
              placeholderTextColor="rgba(255,255,255,0.5)"
              returnKeyType="search"
            />
          </View>
        </View>
        <TouchableOpacity style={styles.filterBtn}>
          <Ionicons name="options-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </Masthead>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        stickyHeaderIndices={[0]}
      >
        {/* Sort tabs — sticky */}
        <View style={styles.sortBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortContent}>
            {SORT_OPTIONS.map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.sortPill, sort === s && styles.sortPillActive]}
                onPress={() => setSort(s)}
              >
                <Text style={[styles.sortText, sort === s && styles.sortTextActive]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Results count + today's date */}
        <View style={styles.resultsRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.resultsText}>
              {`${sorted.length} bus${sorted.length !== 1 ? "es" : ""} found`}
              {destText ? ` to "${destText}"` : ""}
            </Text>
            {todayLabel ? <Text style={styles.todayText}>{todayLabel}</Text> : null}
          </View>
          {sorted.length > 0 && (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Live</Text>
            </View>
          )}
        </View>

        {/* Intercity suggestion banner when destination > 50 km */}
        {intercityDestCity && (
          <TouchableOpacity
            style={styles.intercityBanner}
            activeOpacity={0.88}
            onPress={() =>
              router.push({
                pathname: "/intercity/results",
                params: {
                  from: findCityByName(from ?? "")?.name ?? "Coimbatore",
                  to: intercityDestCity.name,
                },
              })
            }
          >
            <LinearGradient colors={transit.action} style={styles.intercityBannerGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <MaterialCommunityIcons name="bus-side" size={24} color={transit.mint} />
              <View style={{ flex: 1 }}>
                <Text style={styles.intercityBannerTitle}>Outside City Limit</Text>
                <Text style={styles.intercityBannerSub}>Book Intercity Buses to {intercityDestCity.name}</Text>
              </View>
              <View style={styles.intercityBannerCta}>
                <Text style={styles.intercityBannerCtaText}>Book Intercity</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Bus list / loading / empty */}
        {sorted.length === 0 && loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={transit.blue} />
            <Text style={styles.loadingText}>Finding best buses for you...</Text>
          </View>
        ) : sorted.length === 0 ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons name="bus-alert" size={64} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No buses found</Text>
            <Text style={styles.emptySub}>Try searching for a different destination{"\n"}or check the spelling</Text>
            <TouchableOpacity style={styles.browseBtn} onPress={() => setDestText("")}>
              <Text style={styles.browseBtnText}>Browse All Buses</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.list}>
            {sorted.map((bus, index) => (
              <TouchableOpacity key={bus.id} style={styles.card} onPress={() => navigateToBus(bus)} activeOpacity={0.85}>
                {index === 0 && sort === "Best Match" && (
                  <View style={styles.bestBadge}>
                    <Ionicons name="star" size={9} color="#fff" />
                    <Text style={styles.bestBadgeText}>Best Match</Text>
                  </View>
                )}
                <View style={styles.cardTop}>
                  <LinearGradient colors={transit.action} style={styles.routeBadge}>
                    <Text style={styles.routeNum}>{bus.route}</Text>
                  </LinearGradient>
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{bus.title}</Text>
                    <Text style={styles.cardDest}>→ {bus.destination}</Text>
                    <Text style={styles.cardVia}>via {bus.via}</Text>
                  </View>
                  <View style={styles.cardRight}>
                    <Text style={[styles.cardEta, { color: bus.timeColor }]}>{bus.time}</Text>
                    <View style={[styles.statusPill, { backgroundColor: bus.timeColor + "18" }]}>
                      <Text style={[styles.statusText, { color: bus.timeColor }]}>{bus.status}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.timingRow}>
                  <View style={styles.timingItem}>
                    <Ionicons name="time-outline" size={13} color={transit.blue} />
                    <Text style={styles.timingLabel}>Arrives at</Text>
                    <Text style={styles.timingValue}>{getArrivalTime(bus.etaMins ?? parseInt(String(bus.time)) ?? 0, language)}</Text>
                  </View>
                  <View style={styles.timingDivider} />
                  <View style={styles.timingItem}>
                    <Ionicons name="refresh-outline" size={13} color="#7C3AED" />
                    <Text style={styles.timingLabel}>Next bus</Text>
                    <Text style={[styles.timingValue, { color: "#7C3AED" }]}>in {bus.nextBusMins ?? "—"} min</Text>
                  </View>
                </View>
                {bus.routeStops && (
                  <View style={styles.stopsRow}>
                    {bus.routeStops.map((stop: string, i: number) => (
                      <React.Fragment key={i}>
                        <View style={styles.stopChip}>
                          <View style={[styles.stopDot, i === 0 && styles.stopDotFirst, i === bus.routeStops.length - 1 && styles.stopDotLast]} />
                          <Text style={styles.stopChipText} numberOfLines={1}>{stop}</Text>
                        </View>
                        {i < bus.routeStops.length - 1 && <Ionicons name="chevron-forward" size={10} color="#CBD5E1" />}
                      </React.Fragment>
                    ))}
                  </View>
                )}
                <View style={styles.cardBottom}>
                  <View style={styles.cardStat}>
                    <Ionicons name="location-outline" size={13} color="#64748B" />
                    <Text style={styles.cardStatText}>{bus.distance}</Text>
                  </View>
                  <View style={styles.cardStat}>
                    <Ionicons name="map-outline" size={13} color="#64748B" />
                    <Text style={styles.cardStatText}>{bus.stops} stops</Text>
                  </View>
                  <View style={styles.cardStat}>
                    <Ionicons name="people-outline" size={13} color="#64748B" />
                    <Text style={styles.cardStatText}>{bus.occupancy}</Text>
                  </View>
                  <TouchableOpacity style={styles.payBtn} onPress={(e) => { e.stopPropagation?.(); handlePay(bus); }} activeOpacity={0.85}>
                    <Ionicons name="wallet-outline" size={13} color="#fff" />
                    <Text style={styles.payBtnText}>Pay ₹{bus.fare ?? "—"}</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Pay Modal */}
      <Modal visible={!!payBus} transparent animationType="slide" onRequestClose={() => { setPayBus(null); setPinStep(false); setPinInput(""); }}>
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pay for Ticket</Text>
              <TouchableOpacity onPress={() => { setPayBus(null); setPinStep(false); setPinInput(""); }} style={styles.modalClose}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {payBus && !pinStep && (
              <>
                {/* Fare card */}
                <LinearGradient colors={transit.action} style={styles.payAmtCard}>
                  <Text style={styles.payAmtLabel}>Ticket Fare</Text>
                  <Text style={styles.payAmtValue}>₹{payBus.fare}</Text>
                  <Text style={styles.payAmtRoute}>Route {payBus.route} · {payBus.title} → {payBus.destination}</Text>
                </LinearGradient>

                {/* Wallet option */}
                <TouchableOpacity
                  style={[styles.payOption, walletBal < (Number(payBus.fare) || 0) && styles.payOptionDisabled]}
                  onPress={handleWalletPay} activeOpacity={0.85}
                >
                  <View style={[styles.payOptionIcon, { backgroundColor: transit.ice }]}>
                    <Ionicons name="wallet" size={22} color={transit.blue} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payOptionTitle}>Loop Wallet</Text>
                    <View style={styles.walletBalRow}>
                      <Text style={styles.payOptionSub}>Balance: </Text>
                      <Text style={[styles.walletBalAmt, { color: walletBal >= (Number(payBus.fare)||0) ? "#10B981" : "#EF4444" }]}>₹{walletBal}</Text>
                      {walletBal >= (Number(payBus.fare)||0) && (
                        <Text style={styles.payOptionSub}> → ₹{walletBal - (Number(payBus.fare)||0)} after</Text>
                      )}
                    </View>
                    {walletStore.hasPin() && <Text style={styles.pinHint}>🔒 PIN protected</Text>}
                  </View>
                  {walletBal >= (Number(payBus.fare)||0)
                    ? <View style={styles.payBadge}><Text style={styles.payBadgeText}>Pay ₹{payBus.fare}</Text></View>
                    : <Text style={styles.payLow}>Low balance</Text>}
                </TouchableOpacity>

                {/* View wallet link */}
                <TouchableOpacity style={styles.viewWalletRow} onPress={() => { setPayBus(null); router.back(); }}>
                  <Ionicons name="wallet-outline" size={15} color={transit.blue} />
                  <Text style={styles.viewWalletText}>View Wallet & Top Up</Text>
                  <Ionicons name="chevron-forward" size={14} color={transit.blue} />
                </TouchableOpacity>

                {/* UPI Pay */}
                <TouchableOpacity style={styles.payOption} onPress={handleGPay} activeOpacity={0.85}>
                  <View style={[styles.payOptionIcon, { backgroundColor: "#F5F8F9" }]}>
                    <Text style={styles.gpayG}>↗</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payOptionTitle}>Pay via UPI</Text>
                    <Text style={styles.payOptionSub}>Google Pay · PhonePe · Paytm · Any UPI app</Text>
                  </View>
                  <View style={styles.payBadge}><Text style={styles.payBadgeText}>₹{payBus.fare}</Text></View>
                </TouchableOpacity>
              </>
            )}

            {/* PIN entry step */}
            {payBus && pinStep && (
              <>
                <View style={styles.pinFareRow}>
                  <Text style={styles.pinFareLabel}>Paying</Text>
                  <Text style={styles.pinFareAmt}>₹{payBus.fare}</Text>
                  <Text style={styles.pinFareLabel}>from Wallet</Text>
                </View>
                <Text style={styles.pinPrompt}>Enter your Wallet PIN</Text>
                <View style={styles.pinRow}>
                  {[0,1,2,3].map(i => (
                    <View key={i} style={[styles.pinDot, pinInput.length > i && styles.pinDotFilled]} />
                  ))}
                </View>
                <View style={styles.pinPad}>
                  {[['1','2','3'],['4','5','6'],['7','8','9'],['','0','⌫']].map((row, ri) => (
                    <View key={ri} style={styles.pinPadRow}>
                      {row.map((k, ki) => (
                        <TouchableOpacity key={ki} style={[styles.pinKey, k === '' && { opacity: 0 }]}
                          onPress={() => {
                            if (k === "⌫") { setPinInput(p => p.slice(0,-1)); return; }
                            if (k === "") return;
                            const next = (pinInput + k).slice(0, 4);
                            setPinInput(next);
                            if (next.length === 4) {
                              if (!walletStore.verifyPin(next)) {
                                Alert.alert("Wrong PIN", "Incorrect PIN. Try again.");
                                setPinInput("");
                              } else {
                                const amt = Number(payBus.fare) || 10;
                                walletStore.deduct(amt);
                                const txnRef = "TXN" + Date.now().toString().slice(-8);
                                const pnr = "RW" + Date.now().toString().slice(-8);
                                const now = new Date();
                                const paid: PaidBooking = {
                                  id: "S" + Date.now(),
                                  route: payBus.route,
                                  from: payBus.title,
                                  to: payBus.destination,
                                  date: now.toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-IN', { day: "numeric", month: "short" }),
                                  time: now.toLocaleTimeString(language === 'ta' ? 'ta-IN' : 'en-IN', { hour: "2-digit", minute: "2-digit" }),
                                  seat: "—",
                                  fare: `₹${amt}`,
                                  status: "Active",
                                  pnr,
                                  stops: payBus.stops ?? 0,
                                  tab: "Active",
                                  paidAt: now.toLocaleTimeString(language === 'ta' ? 'ta-IN' : 'en-IN', { hour: "2-digit", minute: "2-digit" }),
                                  txnRef,
                                };
                                bookingStore.add(paid);
                                setPayBus(null); setPinStep(false); setPinInput("");
                                setTicketBooking(paid);
                              }
                            }
                          }}
                        >
                          <Text style={styles.pinKeyText}>{k}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                </View>
                <TouchableOpacity onPress={() => { setPinStep(false); setPinInput(""); }}>
                  <Text style={styles.pinCancel}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </TransitSheet>
        </View>
      </Modal>
      {/* E-Ticket Modal */}
      <Modal visible={!!ticketBooking} transparent animationType="slide" onRequestClose={() => setTicketBooking(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.ticketSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>E-Ticket</Text>
              <TouchableOpacity onPress={() => setTicketBooking(null)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            {ticketBooking && (
              <>
                {/* Success banner */}
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={28} color="#10B981" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.successTitle}>Payment Successful</Text>
                    <Text style={styles.successSub}>₹{ticketBooking.fare.replace("₹","")} deducted from wallet · Txn: {ticketBooking.txnRef}</Text>
                  </View>
                </View>

                {/* QR */}
                <View style={styles.qrWrap}>
                  <QRCode
                    value={JSON.stringify({ pnr: ticketBooking.pnr, route: ticketBooking.route, from: ticketBooking.from, to: ticketBooking.to, fare: ticketBooking.fare, txnRef: ticketBooking.txnRef })}
                    size={180}
                    color={transit.night}
                    backgroundColor="#fff"
                  />
                </View>

                <Text style={styles.qrPnr}>PNR: {ticketBooking.pnr}</Text>
                <Text style={styles.qrRoute}>Route {ticketBooking.route} · {ticketBooking.from} → {ticketBooking.to}</Text>

                <View style={styles.qrDetailsRow}>
                  <View style={styles.qrDetailItem}>
                    <Ionicons name="calendar-outline" size={14} color="#64748B" />
                    <Text style={styles.qrDetailText}>{ticketBooking.date}</Text>
                  </View>
                  <View style={styles.qrDetailItem}>
                    <Ionicons name="time-outline" size={14} color="#64748B" />
                    <Text style={styles.qrDetailText}>{ticketBooking.time}</Text>
                  </View>
                  <View style={styles.qrDetailItem}>
                    <Ionicons name="wallet-outline" size={14} color="#64748B" />
                    <Text style={styles.qrDetailText}>{ticketBooking.fare}</Text>
                  </View>
                </View>

                <Text style={styles.qrHint}>Show this QR to the conductor for verification</Text>

                <TouchableOpacity style={styles.doneBtn} onPress={() => setTicketBooking(null)}>
                  <Text style={styles.doneBtnText}>Done</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },

  // Header
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  headerCenter: { flex: 1 },
  routeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  fromDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#4ADE80", borderWidth: 2, borderColor: "#fff" },
  fromText: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "500", flex: 1 },
  routeDividerRow: { paddingLeft: 3, paddingVertical: 3 },
  routeDividerLine: { width: 1, height: 10, backgroundColor: "rgba(255,255,255,0.3)", marginLeft: 3 },
  destInput: { color: "#fff", fontSize: 15, fontWeight: "700", flex: 1, padding: 0 },
  filterBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },

  // Sort
  scrollContent: { paddingBottom: 24 },
  sortBar: { backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: transit.paper },
  sortContent: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, alignItems: "center" },
  sortPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: transit.paper, borderWidth: 1, borderColor: "#E2E8F0" },
  sortPillActive: { backgroundColor: transit.blue, borderColor: transit.blue },
  sortText: { fontSize: 11, fontWeight: "600", color: "#64748B" },
  sortTextActive: { color: "#fff" },

  // Results
  resultsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8 },
  resultsText: { fontSize: 13, fontWeight: "600", color: "#5D7081" },
  liveBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#DCFCE7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#16A34A" },
  liveText: { fontSize: 12, fontWeight: "700", color: "#16A34A" },

  // Loading / Empty
  loadingWrap: { paddingTop: 60, alignItems: "center", gap: 16 },
  loadingText: { color: "#64748B", fontSize: 14 },
  emptyWrap: { paddingTop: 60, alignItems: "center", gap: 12, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: "#2D4352" },
  emptySub: { fontSize: 14, color: transit.muted, textAlign: "center", lineHeight: 22 },
  browseBtn: { marginTop: 8, backgroundColor: transit.blue, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14 },
  browseBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  // Bus cards
  list: { paddingHorizontal: 16, paddingTop: 2, gap: 8 },
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 12, elevation: 3, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 10 },
  bestBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F59E0B", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, position: "absolute", top: -1, right: 12, zIndex: 1 },
  bestBadgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  cardTop: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  routeBadge: { width: 48, height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  routeNum: { color: "#fff", fontSize: 15, fontWeight: "800" },
  cardInfo: { flex: 1, marginLeft: 10 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: transit.ink },
  cardDest: { fontSize: 13, color: "#5D7081", marginTop: 1 },
  cardVia: { fontSize: 11, color: transit.muted, marginTop: 1 },
  cardRight: { alignItems: "flex-end", gap: 4 },
  cardEta: { fontSize: 16, fontWeight: "800" },
  statusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: "700" },
  cardBottom: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: transit.paper, paddingTop: 7, gap: 10 },
  cardStat: { flexDirection: "row", alignItems: "center", gap: 4 },
  cardStatText: { fontSize: 13, color: "#64748B" },
  timingRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#F5F8F9", borderRadius: 10, paddingVertical: 7, paddingHorizontal: 10, marginBottom: 8, borderWidth: 1, borderColor: "#E5EFF1" },
  timingItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5 },
  timingDivider: { width: 1, height: 20, backgroundColor: "#E2E8F0", marginHorizontal: 8 },
  timingLabel: { fontSize: 12, color: transit.muted, fontWeight: "600" },
  timingValue: { fontSize: 14, fontWeight: "800", color: transit.blue },
  todayText: { fontSize: 12, color: transit.muted, fontWeight: "500", marginTop: 2 },
  stopsRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 2, backgroundColor: "#F5F8F9", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, marginBottom: 8, borderWidth: 1, borderColor: "#E5EFF1" },
  stopChip: { flexDirection: "row", alignItems: "center", gap: 4 },
  stopDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: transit.muted },
  stopDotFirst: { backgroundColor: "#10B981" },
  stopDotLast: { backgroundColor: "#EF4444" },
  stopChipText: { fontSize: 10, color: "#5D7081", fontWeight: "600", maxWidth: 90 },
  payBtn: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: transit.blue, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  payBtnText: { fontSize: 12, fontWeight: "700", color: "#fff" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: transit.ink },
  modalClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },

  payAmtCard: { borderRadius: 18, padding: 18, marginBottom: 16, alignItems: "center", gap: 4 },
  payAmtLabel: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontWeight: "600" },
  payAmtValue: { color: "#fff", fontSize: 36, fontWeight: "900" },
  payAmtRoute: { color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: "600", marginTop: 2 },

  payOption: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 16, backgroundColor: "#F5F8F9", marginBottom: 10, borderWidth: 1, borderColor: transit.paper },
  payOptionDisabled: { opacity: 0.45 },
  payOptionIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  payOptionTitle: { fontSize: 14, fontWeight: "700", color: transit.ink },
  payOptionSub: { fontSize: 11, color: transit.muted, marginTop: 2 },
  payBadge: { backgroundColor: "#ECFDF5", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  payBadgeText: { fontSize: 10, fontWeight: "700", color: "#10B981" },
  payLow: { fontSize: 11, color: "#EF4444", fontWeight: "600" },
  gpayG: { fontSize: 20, fontWeight: "900", color: "#4285F4" },
  walletBalRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  walletBalAmt: { fontSize: 13, fontWeight: "800" },
  pinHint: { fontSize: 10, color: transit.muted, marginTop: 2 },
  viewWalletRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 4, marginBottom: 6 },
  viewWalletText: { flex: 1, fontSize: 13, fontWeight: "600", color: transit.blue },
  pinFareRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 16, backgroundColor: transit.ice, borderRadius: 14, paddingVertical: 12 },
  pinFareLabel: { fontSize: 13, color: "#64748B", fontWeight: "600" },
  pinFareAmt: { fontSize: 22, fontWeight: "900", color: transit.blue },

  pinPrompt: { fontSize: 16, fontWeight: "700", color: transit.ink, textAlign: "center", marginBottom: 20 },
  pinRow: { flexDirection: "row", justifyContent: "center", gap: 16, marginBottom: 28 },
  pinDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: "#CBD5E1", backgroundColor: "#fff" },
  pinDotFilled: { backgroundColor: transit.blue, borderColor: transit.blue },
  pinPad: { width: "100%", gap: 10, marginBottom: 16 },
  pinPadRow: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  pinKey: { flex: 1, height: 58, borderRadius: 14, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },
  pinKeyText: { fontSize: 22, fontWeight: "700", color: transit.ink },
  pinCancel: { textAlign: "center", color: transit.muted, fontSize: 14, fontWeight: "600", marginTop: 4 },

  ticketSheet: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, alignItems: "center" },
  successBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#ECFDF5", borderRadius: 16, padding: 14, width: "100%", marginBottom: 20, borderWidth: 1, borderColor: "#A7F3D0" },
  successTitle: { fontSize: 14, fontWeight: "800", color: "#065F46" },
  successSub: { fontSize: 11, color: "#059669", marginTop: 2 },
  qrWrap: { padding: 18, backgroundColor: "#fff", borderRadius: 20, elevation: 6, shadowColor: transit.blue, shadowOpacity: 0.15, shadowRadius: 16, marginBottom: 16 },
  qrPnr: { fontSize: 15, fontWeight: "800", color: transit.night, letterSpacing: 1, marginBottom: 4 },
  qrRoute: { fontSize: 13, color: "#5D7081", fontWeight: "600", marginBottom: 14 },
  qrDetailsRow: { flexDirection: "row", gap: 16, marginBottom: 14 },
  qrDetailItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  qrDetailText: { fontSize: 12, color: "#5D7081", fontWeight: "600" },
  qrHint: { fontSize: 11, color: transit.muted, textAlign: "center", marginBottom: 20 },
  doneBtn: { width: "100%", height: 52, borderRadius: 16, backgroundColor: transit.blue, alignItems: "center", justifyContent: "center" },
  doneBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  intercityBanner: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, overflow: "hidden" },
  intercityBannerGrad: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  intercityBannerTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
  intercityBannerSub: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2 },
  intercityBannerCta: { backgroundColor: transit.mint, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  intercityBannerCtaText: { color: transit.night, fontSize: 11, fontWeight: "800" },
});
