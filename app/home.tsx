import { DesktopDashboard } from '@/components/desktop-transit';
import { TransitSheet, Masthead, transit, CityBus, useDesktopWeb } from '@/components/transit';
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  useWindowDimensions, StatusBar, Modal,
  Linking, BackHandler,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { API_BASE } from "../utils/api";
import { loadRoutes } from "../utils/routes";
import { LocalizedAlert as Alert, LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from "../utils/i18n";
import { featureAvailability, upcomingFeatureCopy } from "../utils/feature-availability";
import { UpcomingFeatureModal } from "../components/upcoming-feature-modal";
import { fetchLiveBusesNearby } from "../utils/tracking";
import { isLikelyIntercityDestination, filterCities } from "../utils/intercity";
import { hydrateSession, sessionStore } from "../utils/session";
import {
  fetchNearbyBusStops, autocompleteBusStop, geocodePlace,
  isWithinCity, FALLBACK_STOPS,
  BusStop,
} from "../utils/places";
import MyTripsScreen from "./trips";
import BookingsScreen from "./bookings";
import WalletScreen from "./wallet";
import TripPlannerScreen from "./trip-planner";


const DEFAULT_BUSES = [
  { id: "1", route: "1A", title: "Gandhipuram", destination: "Ukkadam", via: "Town Hall, Race Course", time: "3 min", distance: "1.1 km away", timeColor: "#0BAA65", eta: "3 min", status: "On Time", stops: 10, occupancy: "Low" },
  { id: "2", route: "6D", title: "Singanallur", destination: "Gandhipuram", via: "Peelamedu, RS Puram", time: "6 min", distance: "2.4 km away", timeColor: "#F59E0B", eta: "6 min", status: "Delayed", stops: 15, occupancy: "High" },
  { id: "3", route: "11", title: "Coimbatore Junction", destination: "Saravanampatti", via: "Gandhipuram, Vadavalli", time: "10 min", distance: "3.8 km away", timeColor: "#0BAA65", eta: "10 min", status: "On Time", stops: 20, occupancy: "Medium" },
  { id: "4", route: "20C", title: "Peelamedu", destination: "Ukkadam", via: "Avinashi Road, Town Hall", time: "14 min", distance: "5.2 km away", timeColor: "#EF4444", eta: "14 min", status: "Delayed", stops: 18, occupancy: "High" },
  { id: "6", route: "15B", title: "Vadavalli", destination: "Gandhipuram", via: "Saibaba Colony, RS Puram", time: "8 min", distance: "2.9 km away", timeColor: "#0BAA65", eta: "8 min", status: "On Time", stops: 14, occupancy: "Medium" },
  { id: "7",  route: "40",  title: "Kuniyamuthur",       destination: "Gandhipuram",   via: "Podanur, Town Hall",                    time: "18 min", distance: "7.1 km away", timeColor: "#F59E0B", eta: "18 min", status: "Delayed",  stops: 22, occupancy: "Medium" },
  { id: "8",  route: "S12", title: "Sulur",               destination: "Gandhipuram",   via: "Peelamedu, RS Puram",                   time: "22 min", distance: "9.4 km away", timeColor: "#0BAA65", eta: "22 min", status: "On Time",  stops: 26, occupancy: "Low"    },
  { id: "9",  route: "18",  title: "Coimbatore Junction", destination: "Kuniyamuthur",  via: "Ukkadam, Athupalam", time: "5 min",  distance: "0.3 km away", timeColor: "#0BAA65", eta: "5 min",  status: "On Time",  stops: 4,  occupancy: "Medium" },
  { id: "10", route: "18A", title: "Coimbatore Junction", destination: "Kuniyamuthur",  via: "Ukkadam, Athupalam", time: "11 min", distance: "0.3 km away", timeColor: "#0BAA65", eta: "11 min", status: "On Time",  stops: 4,  occupancy: "Low"    },
  { id: "11", route: "21",  title: "Coimbatore Junction", destination: "Kuniyamuthur",  via: "Ukkadam, Athupalam", time: "19 min", distance: "0.3 km away", timeColor: "#F59E0B", eta: "19 min", status: "Delayed",  stops: 4,  occupancy: "High"   },
  { id: "12", route: "21C", title: "Coimbatore Junction", destination: "Kuniyamuthur",  via: "Ukkadam, Athupalam", time: "27 min", distance: "0.3 km away", timeColor: "#0BAA65", eta: "27 min", status: "On Time",  stops: 4,  occupancy: "Low"    },
  { id: "13", route: "40",  title: "Coimbatore Junction", destination: "Kuniyamuthur",  via: "Ukkadam, Athupalam", time: "35 min", distance: "0.3 km away", timeColor: "#EF4444", eta: "35 min", status: "Delayed",  stops: 4,  occupancy: "Medium" },
];

const TABS = ["Home", "My Trips", "Bookings", "Wallet"];
const TAB_ICONS: Record<string, [string, string]> = {
  "Home":     ["home",   "home-outline"],
  "My Trips": ["time",   "time-outline"],
  "Bookings": ["ticket", "ticket-outline"],
  "Wallet":   ["wallet", "wallet-outline"],

};

const subscribe = () => () => {};

export default function HomeScreen() {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const hydrated = React.useSyncExternalStore(subscribe, () => true, () => false);
  const desktop = useDesktopWeb();
  const wide = hydrated && width >= 760 && height >= 500 && fontScale < 1.4;
  const split = hydrated && (width >= 900 || (width >= 680 && height < 500)) && fontScale <= 1.15;
  const router = useRouter();
  const params = useLocalSearchParams<{ guest?: string }>();
  const [session, setSession] = useState(sessionStore.getSession());
  const isGuest = hydrated && (params.guest === "true" || (params.guest !== "false" && session.isGuest));

  const [location, setLocation] = useState("Fetching location...");
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyStops, setNearbyStops] = useState<BusStop[]>(FALLBACK_STOPS);
  const [fromStop, setFromStop] = useState<BusStop | null>(null);
  const [fromQuery, setFromQuery] = useState("");
  const [fromSuggestions, setFromSuggestions] = useState<BusStop[]>([]);
  const [showFromDropdown, setShowFromDropdown] = useState(false);
  const [toStop, setToStop] = useState<BusStop | null>(null);
  const [toQuery, setToQuery] = useState("");
  const [toSuggestions, setToSuggestions] = useState<BusStop[]>([]);
  const [showToDropdown, setShowToDropdown] = useState(false);
  const [isOutsideCity, setIsOutsideCity] = useState(false);

  const [buses, setBuses] = useState(DEFAULT_BUSES as any[]);
  const [activeTab, setActiveTab] = useState("Home");
  const [sosVisible, setSosVisible] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [reportText, setReportText] = useState("");
  const [selectedIncident, setSelectedIncident] = useState("");
  const [menuVisible, setMenuVisible] = useState(false);
  const [upcomingLanguage, setUpcomingLanguage] = useState<'hindi' | 'telugu' | null>(null);
  const { language, setLanguage, t } = useTranslation();
  const toDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fromDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void hydrateSession().then(setSession);
    return sessionStore.subscribe(() => setSession(sessionStore.getSession()));
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadRoutes().then((adminRoutes) => {
        if (!active || adminRoutes.length === 0) return;
        setBuses((prev) => {
          const seen = new Set(prev.map((b) => String(b.id)));
          const additions = adminRoutes
            .map((r: any) => ({ ...r, id: String(r.id ?? r.busId ?? r.route) }))
            .filter((r) => !seen.has(r.id));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      });
      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") { setLocation("Location unavailable"); return; }
      const coords = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = coords.coords;
      setUserCoords({ lat: latitude, lng: longitude });

      try {
        const [place] = await Location.reverseGeocodeAsync(coords.coords);
        if (place) setLocation(`${place.name ? place.name + ", " : ""}${place.district || place.city || place.region || ""}`);
      } catch {
        setLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      }

      const stops = await fetchNearbyBusStops(latitude, longitude);
      setNearbyStops(stops);
      if (stops.length > 0) {
        setFromStop(stops[0]);
        setFromQuery(stops[0].name);
      }

      // Fetch live buses near user from backend
      const liveBuses = await fetchLiveBusesNearby(latitude, longitude);
      if (liveBuses.length > 0) {
        const mapped = liveBuses.map((b, i) => ({
          id: `live_${b.busId ?? i}_${Date.now()}`,
          route: b.routeNo ?? "—",
          title: b.routeName || b.routeNo || "—",
          destination: b.nextStop || "—",
          via: b.via ?? "",
          time: `${Math.round((Date.now() - b.updatedAt) / 60000)} min ago`,
          distance: b.distance ?? "",
          timeColor: b.status === "On Time" ? "#0BAA65" : b.status === "Delayed" ? "#F59E0B" : "#EF4444",
          eta: b.nextStop || "—",
          status: b.status,
          stops: 0,
          occupancy: b.occupancy ?? "Low",
        }));
        setBuses((prev) => {
          const existingIds = new Set(prev.map((b) => b.id));
          const newBuses = mapped.filter((b) => !existingIds.has(b.id));
          return newBuses.length > 0 ? [...newBuses, ...prev] : prev;
        });
      }
    })().catch(() => setLocation("Location unavailable"));
  }, []);

  // Autocomplete both fields — instant local filter + debounced async
  const handleQueryChange = (
    q: string,
    setQuery: (s: string) => void,
    setSuggestions: (s: BusStop[]) => void,
    debounceRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>
  ) => {
    setQuery(q);
    // Instant local filter — no debounce, no minimum length
    const lat = userCoords?.lat ?? 11.0168;
    const lng = userCoords?.lng ?? 76.9558;
    const local = FALLBACK_STOPS
      .filter(s => s.name.toLowerCase().includes(q.toLowerCase()))
      .map(s => ({ ...s, distance: Math.round(((s.lat - lat) ** 2 + (s.lng - lng) ** 2) * 111000) }))
      .sort((a, b) => a.distance - b.distance);
    const cityMatches: BusStop[] = q.trim().length >= 2
      ? filterCities(q)
          .filter(c => c.id !== 'cbe' && !local.some(s => s.name.toLowerCase() === c.name.toLowerCase()))
          .slice(0, 4)
          .map(c => ({
            id: `city_${c.id}`,
            name: c.name,
            address: c.state,
            lat: c.lat,
            lng: c.lng,
          }))
      : [];
    setSuggestions([...local, ...cityMatches]);
    // Also fire async search for more results
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length >= 2) {
      debounceRef.current = setTimeout(async () => {
        const results = await autocompleteBusStop(q, lat, lng);
        const merged = [...results];
        for (const cm of cityMatches) {
          if (!merged.some(s => s.name.toLowerCase() === cm.name.toLowerCase())) {
            merged.push(cm);
          }
        }
        setSuggestions(merged);
      }, 400);
    }
  };

  const handleSelectFrom = (stop: BusStop) => {
    setFromStop(stop);
    setFromQuery(stop.name);
    setShowFromDropdown(false);
    setFromSuggestions([]);
  };

  // Check if destination is outside city
  const handleSelectTo = async (stop: BusStop) => {
    setToStop(stop);
    setToQuery(stop.name);
    setShowToDropdown(false);
    setToSuggestions([]);

    let lat = stop.lat;
    let lng = stop.lng;
    if (lat === 0 && lng === 0) {
      const coords = await geocodePlace(stop.name);
      if (coords) { lat = coords.lat; lng = coords.lng; }
    }

    const originLat = userCoords?.lat ?? 11.0168;
    const originLng = userCoords?.lng ?? 76.9558;
    const outside =
      (lat !== 0 && !isWithinCity(lat, lng, originLat, originLng)) ||
      isLikelyIntercityDestination(stop.name, originLat, originLng);
    setIsOutsideCity(outside);
  };

  const openChooser = () => {
    router.push(isGuest ? { pathname: "/choose", params: { guest: "true" } } : "/choose");
  };

  const navigateToBus = (bus: any) => {
    router.push({
      pathname: "/bus/[id]",
      params: { id: bus.id, number: bus.route, route: `${bus.title} → ${bus.destination}`, eta: bus.eta, status: bus.status, stops: bus.stops, occupancy: bus.occupancy },
    });
  };

  const handleTabPress = (tab: string) => {
    if (tab === "Profile") return router.push("/login");
    if (desktop) {
      const paths = { "My Trips": "/trips", Bookings: "/bookings", Wallet: "/wallet", "Trip Planner": "/trip-planner" } as const;
      const path = paths[tab as keyof typeof paths];
      if (path) return router.push(path);
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    if (activeTab === "Home") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setActiveTab("Home");
      return true;
    });
    return () => sub.remove();
  }, [activeTab]);

  if (activeTab === "My Trips")     return <MyTripsScreen     onBack={() => setActiveTab("Home")} />;
  if (activeTab === "Bookings")     return <BookingsScreen     onBack={() => setActiveTab("Home")} />;
  if (activeTab === "Wallet")       return <WalletScreen       onBack={() => setActiveTab("Home")} />;
  if (activeTab === "Trip Planner") return <TripPlannerScreen  onBack={() => setActiveTab("Home")} />;

  const handleSearch = () => {
    if (!toStop) {
      const originLat = userCoords?.lat ?? 11.0168;
      const originLng = userCoords?.lng ?? 76.9558;
      if (toQuery.trim() && isLikelyIntercityDestination(toQuery.trim(), originLat, originLng)) {
        setShowToDropdown(false);
        setIsOutsideCity(true);
        return;
      }
      Alert.alert("Select Destination", "Please select a destination stop from the list.");
      return;
    }
    router.push({ pathname: "/search", params: { destination: toStop.name, from: fromStop?.name ?? location } });
  };

  const filteredBuses = toStop
    ? buses.filter(b => {
        const q = toStop.name.toLowerCase();
        const dest = (b.destination ?? "").toLowerCase();
        return dest.includes(q) || q.split(/\s+/).some(w => w.length > 2 && dest.includes(w));
      })
    : buses;

  const planner = (
    <View style={[styles.searchCard, desktop && { padding: 0, marginHorizontal: 0, elevation: 0, shadowOpacity: 0 }, !desktop && split && { flex: 1, marginHorizontal: 0 }, width < 375 && { marginHorizontal: 12, padding: 12 }]}>
            {/* FROM — searchable */}
            <View style={styles.locationRow}>
              <View style={styles.dotBlue}><View style={styles.dotInner} /></View>
              <View style={styles.locTextWrap}>
                <Text style={styles.locLabel}>From</Text>
                <TextInput
                  style={styles.destInput}
                  accessibilityLabel="Starting stop"
                  placeholder="Starting stop"
                  placeholderTextColor="#637778"
                  value={fromQuery}
                  onChangeText={(t) => {
                    setFromStop(null);
                    setShowFromDropdown(true);
                    setShowToDropdown(false);
                    handleQueryChange(t, setFromQuery, setFromSuggestions, fromDebounce);
                  }}
                  onFocus={() => {
                    setShowFromDropdown(true);
                    setShowToDropdown(false);
                    if (fromQuery.length === 0) {
                      setFromSuggestions(nearbyStops);
                    }
                  }}
                  returnKeyType="next"
                />
              </View>
              {fromQuery.length > 0 && (
                <TouchableOpacity onPress={() => { setFromQuery(""); setFromStop(null); setShowFromDropdown(false); }} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={20} color="#637778" />
                </TouchableOpacity>
              )}
            </View>

            {/* FROM dropdown */}
            {showFromDropdown && (
              <View style={styles.dropdown} testID="stop-suggestions">
                {fromQuery.length === 0 && <Text style={styles.dropdownHint}>Nearby stops</Text>}
                {(fromQuery.length === 0 ? nearbyStops : fromSuggestions).map((stop) => (
                  <TouchableOpacity key={stop.id} style={[styles.dropdownItem, fromStop?.id === stop.id && styles.dropdownItemActive]} onPress={() => handleSelectFrom(stop)}>
                    <Ionicons name="radio-button-on" size={16} color={fromStop?.id === stop.id ? "#006B60" : "#CBD5E1"} style={{ marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dropdownItemName, fromStop?.id === stop.id && { color: transit.blue }]}>{stop.name}</Text>
                      {stop.address ? <Text style={styles.dropdownItemSub}>{stop.address}</Text> : null}
                    </View>
                    {stop.distance != null && (
                      <Text style={styles.dropdownItemDist}>{stop.distance < 1000 ? `${stop.distance}m` : `${(stop.distance / 1000).toFixed(1)}km`}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.routeLine} />

            {/* TO — searchable */}
            <View style={styles.locationRow}>
              <View style={styles.dotRed}><Ionicons name="location" size={18} color="#EF4444" /></View>
              <View style={styles.locTextWrap}>
                <Text style={styles.locLabel}>To</Text>
                <TextInput
                  style={styles.destInput}
                  accessibilityLabel="Destination stop"
                  placeholder="Destination stop"
                  placeholderTextColor="#637778"
                  value={toQuery}
                  onChangeText={(t) => {
                    setToStop(null);
                    setIsOutsideCity(false);
                    setShowToDropdown(true);
                    setShowFromDropdown(false);
                    handleQueryChange(t, setToQuery, setToSuggestions, toDebounce);
                  }}
                  onFocus={() => {
                    setShowToDropdown(true);
                    setShowFromDropdown(false);
                    if (toQuery.length === 0) setToSuggestions(nearbyStops);
                  }}
                  returnKeyType="search"
                  onSubmitEditing={handleSearch}
                />
              </View>
              {toQuery.length > 0 && (
                <TouchableOpacity onPress={() => { setToQuery(""); setToStop(null); setIsOutsideCity(false); setShowToDropdown(false); }} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={20} color="#637778" />
                </TouchableOpacity>
              )}
            </View>

            {/* TO dropdown */}
            {showToDropdown && (
              <View style={styles.dropdown} testID="stop-suggestions">
                {toQuery.length === 0 && <Text style={styles.dropdownHint}>Nearby stops</Text>}
                {(toQuery.length === 0 ? nearbyStops : toSuggestions).map((stop) => (
                  <TouchableOpacity key={stop.id} style={styles.dropdownItem} onPress={() => handleSelectTo(stop)}>
                    <Ionicons name="bus-outline" size={16} color={transit.blue} style={{ marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownItemName}>{stop.name}</Text>
                      {stop.address ? <Text style={styles.dropdownItemSub}>{stop.address}</Text> : null}
                    </View>
                    {stop.distance != null && (
                      <Text style={styles.dropdownItemDist}>{stop.distance < 1000 ? `${stop.distance}m` : `${(stop.distance / 1000).toFixed(1)}km`}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity accessibilityLabel="Swap stops" style={[styles.swapBtn, desktop && { top: 35 }]} onPress={() => {
              const tmpStop = fromStop; const tmpQuery = fromQuery;
              setFromStop(toStop); setFromQuery(toQuery);
              setToStop(tmpStop); setToQuery(tmpQuery);
            }}>
              <Ionicons name="swap-vertical" size={22} color={transit.blue} />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.searchBtn, desktop && !toStop && { opacity: 0.65 }]} disabled={desktop && !toStop} onPress={handleSearch} activeOpacity={0.85}>
              <LinearGradient colors={transit.action} style={styles.searchBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="search" size={22} color="#fff" />
                <Text style={styles.searchBtnText}>Find buses</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
  );
  const outsideCityNotice = isOutsideCity ? (
    <View style={[styles.outsideCityCard, desktop && { marginHorizontal: 0 }]}>
      <LinearGradient colors={transit.action} style={styles.setcBanner} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
        <Ionicons name="information-circle" size={24} color="#fff" />
        <View style={{ flex: 1 }}>
          <Text style={styles.setcBannerTitle}>Outside City Limit</Text>
          <Text style={styles.setcBannerSub}>
            Local town buses operate only within Coimbatore. For outstation travel, switch to Bus Booking on Loop Home.
          </Text>
        </View>
      </LinearGradient>
      <View style={styles.outsideCityActions}>
        <TouchableOpacity style={styles.outsideCityHomeBtn} onPress={openChooser} activeOpacity={0.85}>
          <Ionicons name="apps-outline" size={16} color="#fff" />
          <Text style={styles.outsideCityHomeText}>Loop Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.outsideCityClearBtn}
          onPress={() => {
            setToStop(null);
            setToQuery("");
            setIsOutsideCity(false);
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.outsideCityClearText}>Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={[styles.safeArea, !desktop && wide && { flexDirection: "row-reverse" }]}>
      <StatusBar barStyle="light-content" backgroundColor={transit.blue} />

      {desktop ? <DesktopDashboard planner={planner} intercity={outsideCityNotice} buses={filteredBuses}
        destination={toStop?.name} onBus={navigateToBus} onMenu={() => setMenuVisible(true)}
        onSafety={() => setSosVisible(true)} /> : (
      <ScrollView style={{ flex: 1, backgroundColor: transit.paper }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* HERO */}
        <Masthead style={styles.hero}>
          <View style={styles.header}>
            <TouchableOpacity accessibilityLabel="Open menu" style={styles.headerIcon} onPress={() => setMenuVisible(true)}>
              <Ionicons name="menu" size={28} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t("Loop home")}
              style={styles.logoContainer}
              onPress={openChooser}
              activeOpacity={0.8}
            >
              <View style={styles.logoCircle}>
                <MaterialCommunityIcons name="bus" size={22} color="#fff" />
              </View>
              <Text style={[styles.logoText, styles.logoBold]}>Loop</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityLabel="Service alerts" style={styles.headerIcon} onPress={() => Alert.alert("Service alerts", "No active alerts in your area.")}>
              <Ionicons name="notifications-outline" size={26} color="#fff" />

            </TouchableOpacity>
          </View>

          <View style={split && styles.split}>
            <View style={[styles.greetingRow, split && styles.intro]}>
              <View style={split ? { width: "100%" } : { flex: 1 }}>
                <Text style={styles.greeting}>PLAN YOUR RIDE</Text>
                <Text style={[styles.userName, { fontSize: split ? 40 : width < 370 ? 26 : 32 }]}>Where to?</Text>
                <View style={styles.locationPill}>
                  <Ionicons name="location" size={12} color="#fff" />
                  <Text style={styles.locationPillText} numberOfLines={1}>{location}</Text>
                </View>
                <View style={styles.heroBadgeRow}>
                  <TouchableOpacity style={styles.homeChip} onPress={openChooser}>
                    <Ionicons name="arrow-back" size={13} color={transit.mint} />
                    <Text style={styles.homeChipText}>Loop Home</Text>
                  </TouchableOpacity>
                  {isGuest && (
                    <TouchableOpacity style={styles.loginBadge} onPress={() => router.replace("/login")}>
                      <Feather name="log-in" size={14} color={transit.blue} />
                      <Text style={styles.loginBadgeText}>Login</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {hydrated && width >= 310 && height >= 500 && fontScale < 1.4 && (
                <View style={{ width: split ? "88%" : width < 370 ? "35%" : "42%", maxWidth: 270, aspectRatio: 1.57 }}><CityBus /></View>
              )}

            </View>

          {planner}
          </View>
        </Masthead>

        {outsideCityNotice}

        {/* QUICK ACTIONS */}
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick actions</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.qaRow}>
            {[
              { icon: "bus-clock", label: "Live\nTracking", color: transit.blue, bg: transit.ice, onPress: () => router.push("/bus/live") },
              { icon: "map-marker-path", label: "Trip\nPlanner", color: "#10B981", bg: "#ECFDF5", onPress: () => setActiveTab("Trip Planner") },
              { icon: "ticket-confirmation-outline", label: "e-Tickets", color: "#7C3AED", bg: "#F5F3FF", onPress: () => handleTabPress("Bookings") },
              { icon: "wallet-outline", label: "Wallet", color: "#0F766E", bg: "#CCFBF1", onPress: () => handleTabPress("Wallet") },
              { icon: "star-outline", label: "Saved\nRoutes", color: "#F59E0B", bg: "#FFFBEB", onPress: () => handleTabPress("My Trips") },
              { icon: "bell-alert-outline", label: "Alerts", color: "#EF4444", bg: "#FEF2F2", onPress: () => Alert.alert("Service Alerts", "No active alerts in your area.") },
            ].map((q) => (
              <TouchableOpacity key={q.label} style={[styles.qaCard, wide && { flex: 1 }]} onPress={q.onPress} activeOpacity={0.8}>
                <View style={[styles.qaIcon, { backgroundColor: q.bg }]}>
                  <MaterialCommunityIcons name={q.icon as any} size={24} color={q.color} />
                </View>
                <Text style={styles.qaLabel}>{q.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* LIVE BUSES */}
          <View style={styles.liveCard}>
            <View style={styles.liveHeader}>
              <View style={styles.liveDot} />
              <Text style={styles.liveTitle}>
                {toStop ? `Buses to "${toStop.name}"` : "Live buses nearby"}
              </Text>
              <TouchableOpacity style={styles.mapBtn} onPress={() => router.push("/digital-twin")}>
                <Text style={styles.mapBtnText}>Map</Text>
                <Ionicons name="map-outline" size={16} color={transit.blue} />
              </TouchableOpacity>
            </View>

            {filteredBuses.length === 0 ? (
              <View style={styles.noBuses}>
                <MaterialCommunityIcons name="bus-alert" size={40} color="#CBD5E1" />
                <Text style={styles.noBusesText}>No buses found for &ldquo;{toStop?.name}&rdquo;</Text>
              </View>
            ) : (
              filteredBuses.filter(bus => bus && bus.route != null).map((bus, i) => (
                <BusRow key={bus.id ?? i} {...bus} onPress={() => navigateToBus(bus)} />
              ))
            )}

            <TouchableOpacity style={styles.moreBuses} onPress={() => Alert.alert("More Buses", "Loading more buses...")}>
              <Ionicons name="radio-outline" size={18} color={transit.blue} />
              <Text style={styles.moreBusesText}>Show More Buses</Text>
              <Ionicons name="chevron-down" size={18} color={transit.blue} />
            </TouchableOpacity>
          </View>

          {/* WOMEN SAFETY BANNER */}
          <TouchableOpacity style={styles.safetyBanner} onPress={() => setSosVisible(true)} activeOpacity={0.9}>
            <LinearGradient colors={["#FF4D8D", "#C2185B"]} style={styles.safetyGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <View style={styles.safetyIconWrap}>
                <Ionicons name="shield-checkmark" size={32} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.safetyTitle}>Women Safety — SOS</Text>
                <Text style={styles.safetySub}>Tap to call helpline or share location instantly</Text>
              </View>
              <View style={styles.sosChip}><Text style={styles.sosChipText}>SOS</Text></View>
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.tipsCard}>
            <Text style={styles.tipsTitle}>💡 Travel Tip</Text>
            <Text style={styles.tipsTxt}>Bus 21C is less crowded before 8 AM. Plan your trip early to avoid rush hour.</Text>
          </View>
        </>
      </ScrollView>)}

      {/* SIDE DRAWER */}
      <Modal visible={menuVisible} transparent animationType="none" onRequestClose={() => setMenuVisible(false)}>
        <View style={styles.drawerOverlay}>
          <View style={[styles.drawerSheet, { width: Math.min(width * 0.88, 380) }]}>
            <LinearGradient colors={transit.action} style={[styles.drawerHeader, { paddingTop: Math.max(insets.top, 16) + 16 }]}>
              <View style={styles.drawerTopRow}>
                <View style={styles.drawerLogoRow}>
                  <View style={styles.drawerLogoCircle}>
                    <MaterialCommunityIcons name="bus" size={22} color="#fff" />
                  </View>
                  <Text style={styles.drawerLogoText}>Loop</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={t('Close menu')}
                  style={styles.drawerClose}
                  onPress={() => setMenuVisible(false)}
                >
                  <Ionicons name="close" size={22} color="#fff" />
                </TouchableOpacity>
              </View>
            </LinearGradient>
            <ScrollView
              style={styles.drawerContent}
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) }}
              showsVerticalScrollIndicator={false}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('Open profile')}
                style={styles.drawerProfile}
                onPress={() => {
                  setMenuVisible(false);
                  if (session.isAuthenticated) router.push('/profile');
                  else handleTabPress('Profile');
                }}
                activeOpacity={0.78}
              >
                <View style={styles.drawerAvatar}>
                  <Ionicons name="person" size={22} color={transit.blue} />
                </View>
                <View style={styles.drawerProfileDetails}>
                  <Text style={styles.drawerUserName}>{isGuest ? 'Guest traveller' : (session.user?.fullName || 'Traveller')}</Text>
                  <Text style={styles.drawerUserSub}>
                    {isGuest ? 'Sign in to save your trips' : (session.user?.email || session.user?.phone || 'Coimbatore, Tamil Nadu')}
                  </Text>
                </View>
                <View style={styles.drawerProfileAction}>
                  <Text style={styles.drawerProfileActionText}>{isGuest ? 'Sign in' : 'Profile'}</Text>
                  <Ionicons name="chevron-forward" size={14} color={transit.blue} />
                </View>
              </TouchableOpacity>
              <Text style={styles.drawerSectionLabel}>MENU</Text>
              {[
                { icon: "apps-outline", label: "Loop Home", onPress: () => { setMenuVisible(false); openChooser(); } },
                { icon: "home-outline", label: "Local Buses", onPress: () => setMenuVisible(false) },
                { icon: "search-outline", label: "Search Buses", onPress: () => { setMenuVisible(false); router.push("/search"); } },
                { icon: "map-outline", label: "Trip Planner", onPress: () => { setMenuVisible(false); handleTabPress("Trip Planner"); } },
                { icon: "time-outline", label: "My Trips", onPress: () => { setMenuVisible(false); handleTabPress("My Trips"); } },
                { icon: "ticket-outline", label: "Bookings", onPress: () => { setMenuVisible(false); handleTabPress("Bookings"); } },
                { icon: "wallet-outline", label: "Wallet", onPress: () => { setMenuVisible(false); handleTabPress("Wallet"); } },
                { icon: "shield-checkmark-outline", label: "Women Safety — SOS", onPress: () => { setMenuVisible(false); setSosVisible(true); }, highlight: true },
                { icon: "information-circle-outline", label: "About Loop", onPress: () => { setMenuVisible(false); Alert.alert("Loop", "v1.0.0 — Smart Bus Tracking for Coimbatore"); } },
              ].map((item) => (
                <TouchableOpacity key={item.label} style={[styles.drawerItem, item.highlight && styles.drawerItemHighlight]} onPress={item.onPress} activeOpacity={0.75}>
                  <Ionicons name={item.icon as any} size={22} color={item.highlight ? "#E11D48" : "#374151"} />
                  <Text style={[styles.drawerItemText, item.highlight && { color: "#E11D48" }]}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={item.highlight ? "#E11D48" : "#CBD5E1"} />
                </TouchableOpacity>
              ))}
              <View style={styles.drawerLanguageSection}>
                <Text style={styles.drawerSectionLabel}>Choose Language</Text>
                <View style={styles.drawerLanguageOptions}>
                  {([
                    { code: 'en', label: 'English', enabled: featureAvailability.languages.en },
                    { code: 'ta', label: 'தமிழ்', enabled: featureAvailability.languages.ta },
                    { code: 'hi', label: 'हिंदी', enabled: featureAvailability.languages.hi },
                    { code: 'te', label: 'తెలుగు', enabled: featureAvailability.languages.te },
                  ] as const).map((item) => {
                    const selected = language === item.code;
                    return (
                      <TouchableOpacity
                        key={item.code}
                        accessibilityRole="radio"
                        accessibilityLabel={`${item.label} language`}
                        accessibilityState={{ checked: selected }}
                        style={[styles.drawerLanguageOption, selected && styles.drawerLanguageOptionSelected]}
                        onPress={() => {
                          if (item.enabled) setLanguage(item.code);
                          else {
                            setMenuVisible(false);
                            setUpcomingLanguage(item.code === 'hi' ? 'hindi' : 'telugu');
                          }
                        }}
                      >
                        <Text style={[styles.drawerLanguageName, selected && styles.drawerLanguageNameSelected]}>{item.label}</Text>
                        {!item.enabled && <Text style={styles.drawerLanguageSoon}>On the way</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              {isGuest && !session.isAuthenticated ? (
                <TouchableOpacity style={styles.drawerLoginBtn} onPress={() => { setMenuVisible(false); router.replace("/login"); }}>
                  <Feather name="log-in" size={18} color="#fff" />
                  <Text style={styles.drawerLoginText}>Login / Sign Up</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.drawerLogoutBtn}
                  onPress={() => {
                    setMenuVisible(false);
                    void sessionStore.logout().then(() => router.replace("/login"));
                  }}
                >
                  <Feather name="log-out" size={18} color="#EF4444" />
                  <Text style={styles.drawerLogoutText}>Logout</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
          <TouchableOpacity style={styles.drawerBackdrop} onPress={() => setMenuVisible(false)} activeOpacity={1} />
        </View>
      </Modal>

      {upcomingLanguage && (
        <UpcomingFeatureModal
          visible
          title={upcomingFeatureCopy[upcomingLanguage].title}
          message={upcomingFeatureCopy[upcomingLanguage].message}
          icon={upcomingFeatureCopy[upcomingLanguage].icon}
          onDismiss={() => setUpcomingLanguage(null)}
        />
      )}

      {/* SOS MODAL */}
      <Modal visible={sosVisible} transparent animationType="slide" onRequestClose={() => setSosVisible(false)}>
        <View style={[styles.modalOverlay, desktop && { justifyContent: "center" }]}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="shield-checkmark" size={24} color="#E11D48" />
                <Text style={styles.modalTitle}>Women Safety — SOS</Text>
              </View>
              <TouchableOpacity onPress={() => setSosVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Choose an action below. Help is one tap away.</Text>
            {[
              { icon: "call", label: "Call 112 — Emergency", color: "#EF4444", bg: "#FEF2F2", onPress: () => Linking.openURL("tel:112") },
              { icon: "call", label: "Call 1091 — Women Helpline", color: "#EC4899", bg: "#FDF2F8", onPress: () => Linking.openURL("tel:1091") },
              { icon: "location", label: "Share My Location", color: transit.blue, bg: transit.ice, onPress: async () => {
                setSosVisible(false);
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 2500);
                try {
                  const response = await fetch(`${API_BASE}/api/sos`, {
                    method: "POST",
                    signal: controller.signal,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      passengerId: "passenger_" + Date.now(),
                      location: location,
                      lat: userCoords?.lat ?? null,
                      lng: userCoords?.lng ?? null,
                    }),
                  });
                  if (!response.ok) throw new Error("SOS request failed");
                  Alert.alert("Request received", "Loop received your SOS request.");
                } catch {
                  Alert.alert("Could not confirm delivery", "The SOS request may not have reached Loop.");
                } finally {
                  clearTimeout(timer);
                }
              }},
              { icon: "warning", label: "Report an Incident", color: "#F59E0B", bg: "#FFFBEB", onPress: () => { setSosVisible(false); setSelectedIncident(""); setReportText(""); setReportVisible(true); } },
            ].map((item) => (
              <TouchableOpacity key={item.label} style={[styles.modalAction, { backgroundColor: item.bg }]} onPress={item.onPress} activeOpacity={0.8}>
                <View style={[styles.modalActionIcon, { backgroundColor: item.color + "20" }]}>
                  <Ionicons name={item.icon as any} size={22} color={item.color} />
                </View>
                <Text style={[styles.modalActionText, { color: item.color }]}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={18} color={item.color} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setSosVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </TransitSheet>
        </View>
      </Modal>

      {/* REPORT INCIDENT MODAL */}
      <Modal visible={reportVisible} transparent animationType="slide" onRequestClose={() => setReportVisible(false)}>
        <View style={[styles.modalOverlay, desktop && { justifyContent: "center" }]}>
          <TransitSheet style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="warning" size={24} color="#F59E0B" />
                <Text style={styles.modalTitle}>Report an Incident</Text>
              </View>
              <TouchableOpacity onPress={() => setReportVisible(false)} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Select the type of incident or describe it below.</Text>
            <View style={styles.incidentGrid}>
              {[
                { label: "Overspeeding", icon: "speedometer", color: "#EF4444" },
                { label: "Accident", icon: "car-crash", color: "#DC2626" },
                { label: "Rash Driving", icon: "alert-circle", color: "#F97316" },
                { label: "Driver Misbehave", icon: "person-remove", color: "#7C3AED" },
                { label: "Bus Breakdown", icon: "build", color: transit.blue },
                { label: "Overcrowding", icon: "people", color: "#0891B2" },
                { label: "Route Deviation", icon: "git-branch", color: "#059669" },
                { label: "Other", icon: "ellipsis-horizontal", color: "#64748B" },
              ].map((inc) => (
                <TouchableOpacity
                  key={inc.label}
                  style={[styles.incidentChip, selectedIncident === inc.label && { borderColor: inc.color, backgroundColor: inc.color + "12" }]}
                  onPress={() => setSelectedIncident(inc.label)}
                  activeOpacity={0.8}
                >
                  <Ionicons name={inc.icon as any} size={20} color={selectedIncident === inc.label ? inc.color : "#64748B"} />
                  <Text style={[styles.incidentChipText, selectedIncident === inc.label && { color: inc.color, fontWeight: "700" }]}>{inc.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.reportInput}
              placeholder="Describe the incident (bus number, location, details…)"
              placeholderTextColor={transit.muted}
              multiline
              numberOfLines={3}
              value={reportText}
              onChangeText={setReportText}
              textAlignVertical="top"
            />
            <TouchableOpacity
              style={[styles.reportSubmitBtn, !selectedIncident && { opacity: 0.5 }]}
              disabled={!selectedIncident}
              activeOpacity={0.85}
              onPress={() => { setReportVisible(false); Alert.alert("Report Submitted", `Your report "${selectedIncident}" has been sent to Loop authorities.`); }}
            >
              <LinearGradient colors={["#F59E0B", "#D97706"]} style={styles.reportSubmitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Ionicons name="send" size={18} color="#fff" />
                <Text style={styles.reportSubmitText}>Submit Report</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setReportVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </TransitSheet>
        </View>
      </Modal>

      {/* BOTTOM NAV */}
      {!desktop && <View style={wide ? styles.rail : styles.bottomNav}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab;
          const [activeIcon, inactiveIcon] = TAB_ICONS[tab];
          return (
            <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityState={{ selected: isActive }} style={[styles.bottomTab, wide && { flex: 0, minHeight: 64 }, isActive && { backgroundColor: transit.ice }]} onPress={() => handleTabPress(tab)}>
              {isActive && <View style={styles.activeTabIndicator} />}
              <Ionicons name={(isActive ? activeIcon : inactiveIcon) as any} size={24} color={isActive ? transit.blue : transit.muted} />
              <Text style={[styles.bottomLabel, isActive && styles.bottomLabelActive]} numberOfLines={2}>{tab}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Emergency SOS"
          style={[styles.bottomTab, wide && { flex: 0, minHeight: 64 }, { backgroundColor: "#C91842" }]}
          onPress={() => setSosVisible(true)}>
          <Ionicons name="alert-circle" size={24} color="#fff" />
          <Text style={styles.sosFabText}>SOS</Text>
        </TouchableOpacity>
      </View>}
    </SafeAreaView>
  );
}

function BusRow({ route, title, destination, via, time, distance, timeColor, status, onPress }: any) {
  return (
    <TouchableOpacity style={styles.busRow} onPress={onPress} activeOpacity={0.8}>
      <LinearGradient colors={transit.action} style={styles.routeBadge}>
        <Text style={styles.routeText}>{route ?? "—"}</Text>
      </LinearGradient>
      <View style={styles.busDetails}>
        <Text style={styles.busTitle}>{title ?? "—"}</Text>
        <Text style={styles.busDest}>→ {destination ?? "—"}</Text>
        {!!via && <Text style={styles.busVia}>via {via}</Text>}
      </View>
      <View style={styles.etaWrap}>
        <Text style={[styles.eta, { color: timeColor ?? "#0BAA65" }]}>{time ?? "—"}</Text>
        <View style={[styles.statusPill, { backgroundColor: (timeColor ?? "#0BAA65") + "18" }]}>
          <Text style={[styles.statusText, { color: timeColor ?? "#0BAA65" }]}>{status ?? ""}</Text>
        </View>
        <Text style={styles.distance}>{distance ?? ""}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#CBD5E1" style={{ marginLeft: 4 }} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: transit.night },
  scrollContent: { paddingBottom: 32 },

  hero: { paddingBottom: 24, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: "hidden" },
  split: { flexDirection: "row", alignItems: "center", paddingHorizontal: 32, paddingVertical: 8, gap: 24 },
  intro: { width: "38%", flexDirection: "column", paddingHorizontal: 0, paddingBottom: 0, gap: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  logoContainer: { flexDirection: "row", alignItems: "center" },
  logoCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", marginRight: 8 },
  logoText: { color: "#fff", fontSize: 22, fontWeight: "300" },
  logoBold: { color: transit.mint, fontWeight: "800" },
  greetingRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  greeting: { color: "rgba(255,255,255,0.85)", fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  userName: { color: "#fff", fontSize: 32, letterSpacing: -1, fontWeight: "800", marginTop: 3 },
  locationPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.18)", alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, marginTop: 8, maxWidth: "100%" },
  locationPillText: { color: "#fff", fontSize: 11, fontWeight: "600", flexShrink: 1 },
  loginBadge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginTop: 4 },
  loginBadgeText: { color: transit.blue, fontWeight: "700", fontSize: 13 },
  heroBadgeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 4 },
  homeChip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(189,250,120,0.45)", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20, marginTop: 4 },
  homeChipText: { color: "#fff", fontWeight: "700", fontSize: 12 },

  searchCard: { marginHorizontal: 20, marginTop: 0, backgroundColor: "#fff", borderRadius: 20, padding: 18, elevation: 5, shadowColor: transit.night, shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, zIndex: 10 },
  locationRow: { flexDirection: "row", alignItems: "center", minHeight: 56 },
  dotBlue: { width: 40, height: 40, borderRadius: 20, backgroundColor: transit.ice, alignItems: "center", justifyContent: "center" },
  dotInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: transit.blue, borderWidth: 2, borderColor: "#BDD5D9" },
  dotRed: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" },
  locTextWrap: { flex: 1, marginLeft: 14 },
  locLabel: { fontSize: 11, color: transit.muted, fontWeight: "600", marginBottom: 2 },
  locValue: { fontSize: 14, fontWeight: "600", color: transit.ink },
  locSub: { fontSize: 11, color: transit.muted, marginTop: 1 },
  destInput: { fontSize: 16, fontWeight: "500", color: transit.ink, padding: 0, margin: 0 },
  clearBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  routeLine: { height: 1, backgroundColor: transit.paper, marginLeft: 54, marginVertical: 2 },
  swapBtn: { position: "absolute", right: 14, top: 54, width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 4, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8 },
  searchBtn: { marginTop: 14, borderRadius: 16, overflow: "hidden" },
  searchBtnGrad: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  searchBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  dropdown: { marginTop: 6, backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#E2E8F0", overflow: "hidden", elevation: 8, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 12 },
  dropdownHint: { fontSize: 11, fontWeight: "700", color: transit.muted, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  dropdownItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F5F8F9" },
  dropdownItemActive: { backgroundColor: transit.ice },
  dropdownItemName: { fontSize: 14, fontWeight: "600", color: transit.ink },
  dropdownItemSub: { fontSize: 11, color: transit.muted, marginTop: 2 },
  dropdownItemDist: { fontSize: 12, fontWeight: "700", color: transit.blue, marginLeft: 8 },

  fromDropdownWrap: { marginHorizontal: 20, marginTop: 8, backgroundColor: "#fff", borderRadius: 20, elevation: 8, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 12, overflow: "hidden", zIndex: 20 },
  fromDropdownHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: transit.paper },
  fromDropdownTitle: { fontSize: 14, fontWeight: "700", color: transit.ink },

  outsideCityCard: { marginHorizontal: 20, marginTop: 16, backgroundColor: "#fff", borderRadius: 18, padding: 14, borderWidth: 1, borderColor: transit.line, gap: 12 },
  setcBanner: { borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  setcBannerTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
  setcBannerSub: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2, lineHeight: 17 },
  outsideCityActions: { flexDirection: "row", gap: 10 },
  outsideCityHomeBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: transit.blue, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14 },
  outsideCityHomeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  outsideCityClearBtn: { borderRadius: 12, borderWidth: 1, borderColor: transit.line, paddingVertical: 11, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: transit.paper },
  outsideCityClearText: { color: transit.ink, fontSize: 13, fontWeight: "700" },

  sectionHeader: { paddingHorizontal: 24, marginTop: 28, marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: transit.ink },
  qaRow: { flexGrow: 1, paddingHorizontal: 20, gap: 12 },
  qaCard: { backgroundColor: "white", borderWidth: 1, borderColor: transit.line, width: 94, minHeight: 104, paddingVertical: 10, borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 8 },
  qaIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  qaLabel: { fontSize: 12, color: "#374151", fontWeight: "600", textAlign: "center", lineHeight: 16 },

  liveCard: { marginHorizontal: 20, marginTop: 28, backgroundColor: "#fff", borderRadius: 20, padding: 20, elevation: 2, shadowColor: transit.night, shadowOpacity: 0.05, shadowRadius: 10 },
  liveHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#10B981" },
  liveTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: transit.ink },
  mapBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: transit.ice, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  mapBtnText: { color: transit.blue, fontSize: 13, fontWeight: "600" },
  noBuses: { alignItems: "center", paddingVertical: 32, gap: 10 },
  noBusesText: { color: transit.muted, fontSize: 14 },
  busRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: transit.paper },
  routeBadge: { width: 52, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  routeText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  busDetails: { flex: 1, marginLeft: 10 },
  busTitle: { fontSize: 13, fontWeight: "700", color: transit.ink },
  busDest: { fontSize: 12, color: "#5D7081", marginTop: 1 },
  busVia: { fontSize: 10, color: transit.muted, marginTop: 1 },
  etaWrap: { alignItems: "flex-end", gap: 3 },
  eta: { fontSize: 15, fontWeight: "800" },
  statusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: "700" },
  distance: { fontSize: 10, color: transit.muted },
  moreBuses: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16, paddingVertical: 12, backgroundColor: transit.ice, borderRadius: 14 },
  moreBusesText: { color: transit.blue, fontSize: 14, fontWeight: "600" },

  safetyBanner: { marginHorizontal: 20, marginTop: 24, borderRadius: 20, overflow: "hidden" },
  safetyGrad: { flexDirection: "row", alignItems: "center", padding: 18, gap: 14 },
  safetyIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  safetyTitle: { color: "#fff", fontSize: 15, fontWeight: "800", marginBottom: 4 },
  safetySub: { color: "rgba(255,255,255,0.85)", fontSize: 12, lineHeight: 17 },
  sosChip: { backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  sosChipText: { color: "#C2185B", fontWeight: "900", fontSize: 13 },

  tipsCard: { marginHorizontal: 20, marginTop: 16, backgroundColor: "#FFFBEB", borderRadius: 18, padding: 16, borderLeftWidth: 4, borderLeftColor: "#F59E0B" },
  tipsTitle: { fontSize: 14, fontWeight: "700", color: "#92400E", marginBottom: 6 },
  tipsTxt: { fontSize: 13, color: "#78350F", lineHeight: 20 },

  drawerOverlay: { flex: 1, flexDirection: "row" },
  drawerBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  drawerSheet: { flexShrink: 0, backgroundColor: "#fff", elevation: 20, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20 },
  drawerHeader: { paddingHorizontal: 22, paddingBottom: 18 },
  drawerTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  drawerLogoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  drawerLogoCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  drawerLogoText: { color: "#fff", fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  drawerClose: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  drawerContent: { flex: 1, backgroundColor: "#fff" },
  drawerProfile: { flexDirection: "row", alignItems: "center", gap: 11, marginHorizontal: 16, marginTop: 16, marginBottom: 22, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: transit.line, backgroundColor: "#F7FAF7" },
  drawerAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: transit.ice },
  drawerProfileDetails: { flex: 1, minWidth: 0 },
  drawerUserName: { color: transit.ink, fontSize: 15, fontWeight: "700" },
  drawerUserSub: { color: transit.muted, fontSize: 11, lineHeight: 15, marginTop: 3 },
  drawerProfileAction: { flexDirection: "row", alignItems: "center", gap: 2 },
  drawerProfileActionText: { color: transit.blue, fontSize: 11, fontWeight: "700" },
  drawerSectionLabel: { marginHorizontal: 22, marginBottom: 8, color: transit.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1 },
  drawerItem: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: transit.paper },
  drawerItemHighlight: { backgroundColor: "#FFF1F2" },
  drawerItemText: { flex: 1, fontSize: 15, fontWeight: "600", color: "#374151" },
  drawerLanguageSection: { paddingTop: 16 },
  drawerLanguageOptions: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 16, marginBottom: 10 },
  drawerLanguageOption: { flexGrow: 1, flexBasis: "22%", minWidth: 66, minHeight: 52, alignItems: "center", justifyContent: "center", paddingVertical: 6, paddingHorizontal: 4, borderWidth: 1, borderColor: transit.line, borderRadius: 10, backgroundColor: "#fff" },
  drawerLanguageOptionSelected: { borderColor: transit.blue, backgroundColor: transit.ice },
  drawerLanguageName: { color: transit.ink, fontSize: 12, fontWeight: "700", textAlign: "center" },
  drawerLanguageNameSelected: { color: transit.blue },
  drawerLanguageSoon: { color: transit.muted, fontSize: 9, marginTop: 2 },
  drawerLoginBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, margin: 20, backgroundColor: transit.blue, borderRadius: 14, paddingVertical: 14 },
  drawerLoginText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  drawerLogoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, margin: 20, borderWidth: 1, borderColor: "#F3C9C9", backgroundColor: "#FFF8F8", borderRadius: 14, paddingVertical: 14 },
  drawerLogoutText: { color: "#EF4444", fontSize: 15, fontWeight: "700" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: "800", color: transit.ink },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: transit.paper, alignItems: "center", justifyContent: "center" },
  modalSub: { fontSize: 13, color: "#64748B", marginBottom: 20 },
  modalAction: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, marginBottom: 10 },
  modalActionIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  modalActionText: { flex: 1, fontSize: 15, fontWeight: "700" },
  modalCancelBtn: { marginTop: 6, alignItems: "center", paddingVertical: 14 },
  modalCancelText: { fontSize: 15, color: transit.muted, fontWeight: "600" },

  incidentGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  incidentChip: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5, borderColor: "#E2E8F0", backgroundColor: "#F5F8F9", width: "47%" },
  incidentChipText: { fontSize: 12, color: "#64748B", fontWeight: "600", flexShrink: 1 },
  reportInput: { borderWidth: 1.5, borderColor: "#E2E8F0", borderRadius: 14, padding: 14, fontSize: 14, color: transit.ink, minHeight: 80, marginBottom: 14, backgroundColor: "#F5F8F9" },
  reportSubmitBtn: { borderRadius: 16, overflow: "hidden", marginBottom: 4 },
  reportSubmitGrad: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  reportSubmitText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  sosFabText: { color: "#fff", fontSize: 11, fontWeight: "900", marginTop: 2 },

  rail: { width: 96, backgroundColor: "white", padding: 8, gap: 6 },
  bottomNav: { minHeight: 68, backgroundColor: "white", flexDirection: "row", padding: 6 },
  bottomTab: { borderRadius: 16, paddingBottom: 6, flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 8 },
  activeTabIndicator: { position: "absolute", top: 0, width: 24, height: 3, borderRadius: 2, backgroundColor: transit.blue },
  bottomLabel: { fontSize: 10, color: transit.muted, marginTop: 4, fontWeight: "500", textAlign: "center" },
  bottomLabelActive: { color: transit.blue, fontWeight: "700" },
});
