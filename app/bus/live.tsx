import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import React, { useRef, useState, useEffect, useMemo } from "react";
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  useWindowDimensions, StatusBar, Share, Modal, Animated,
} from "react-native";
import { WebView } from "../../components/map-view";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LocalizedAlert as Alert, LocalizedText as Text } from "../../utils/i18n";


const BLUE  = "#006B60";
const GREEN = "#0BAA65";
const RED   = "#EF4444";

const JKN_STOPS = [
  { lat: 10.9981, lng: 76.9674, stop: 'Coimbatore Junction' },
  { lat: 10.9960, lng: 76.9665, stop: 'Town Hall' },
  { lat: 10.9940, lng: 76.9655, stop: 'Selvapuram' },
  { lat: 10.9897, lng: 76.9629, stop: 'Ukkadam Bus Terminus' },
  { lat: 10.9743, lng: 76.9541, stop: 'Athupalam Junction' },
  { lat: 10.9570, lng: 76.9360, stop: 'Kuniyamuthur' },
  { lat: 10.9516, lng: 76.9301, stop: 'Kuniyamuthur Bus Stand' },
];

const BUS_ROUTES: Record<string, { lat: number; lng: number; stop: string }[]> = {
  'default': JKN_STOPS,
  '1':  JKN_STOPS,
  '2':  JKN_STOPS,
  '3':  JKN_STOPS,
  '4':  JKN_STOPS,
  '5':  JKN_STOPS,
  '6':  JKN_STOPS,
  '7':  JKN_STOPS,
  '8':  JKN_STOPS,
  '9':  JKN_STOPS,
  '10': JKN_STOPS,
  '11': JKN_STOPS,
  '12': JKN_STOPS,
  '13': JKN_STOPS,
};

const BUS_SVG_HTML = "<svg xmlns='http://www.w3.org/2000/svg' width='60' height='80' viewBox='0 0 60 80'><defs><linearGradient id='bd' x1='0' y1='0' x2='0.3' y2='1'><stop offset='0%' stop-color='%23176B87'/><stop offset='100%' stop-color='%23153E5C'/></linearGradient><linearGradient id='rf' x1='0' y1='0' x2='0.3' y2='1'><stop offset='0%' stop-color='%23258D8B'/><stop offset='100%' stop-color='%23176B87'/></linearGradient><linearGradient id='sd' x1='0' y1='0' x2='1' y2='0'><stop offset='0%' stop-color='%23153E5C'/><stop offset='100%' stop-color='%23153E5C'/></linearGradient><linearGradient id='tp' x1='0' y1='0' x2='1' y2='0'><stop offset='0%' stop-color='%23258D8B'/><stop offset='100%' stop-color='%23176B87'/></linearGradient><filter id='sh'><feDropShadow dx='0' dy='5' stdDeviation='5' flood-color='%23153E5C' flood-opacity='0.8'/></filter></defs><ellipse cx='30' cy='77' rx='18' ry='4' fill='rgba(16,44,48,0.4)'/><polygon points='48,18 54,22 54,68 48,64' fill='url(%23sd)'/><polygon points='6,12 48,12 54,16 12,16' fill='url(%23tp)'/><rect x='6' y='16' width='42' height='48' rx='6' fill='url(%23bd)' filter='url(%23sh)'/><rect x='6' y='16' width='42' height='12' rx='6' fill='url(%23rf)'/><rect x='6' y='22' width='42' height='6' fill='url(%23rf)'/><rect x='8' y='17' width='3' height='46' rx='1.5' fill='rgba(255,255,255,0.1)'/><rect x='9' y='19' width='11' height='7' rx='2' fill='%23D6EBEB' opacity='0.9'/><rect x='24' y='19' width='9' height='7' rx='2' fill='%23D6EBEB' opacity='0.9'/><rect x='36' y='19' width='10' height='7' rx='2' fill='%23D6EBEB' opacity='0.9'/><rect x='10' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/><rect x='25' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/><rect x='37' y='20' width='3' height='2' rx='1' fill='white' opacity='0.55'/><rect x='37' y='30' width='10' height='20' rx='3' fill='rgba(0,0,0,0.28)'/><rect x='38' y='31' width='4' height='18' rx='2' fill='rgba(255,255,255,0.08)'/><rect x='9' y='30' width='24' height='14' rx='4' fill='rgba(0,0,0,0.35)'/><text x='21' y='41' font-family='Arial' font-weight='900' font-size='9' fill='white' text-anchor='middle'>335</text><rect x='6' y='46' width='8' height='4' rx='2' fill='%23FFF176' opacity='0.95'/><rect x='46' y='46' width='8' height='4' rx='2' fill='%23FFF176' opacity='0.95'/><rect x='6' y='56' width='7' height='3' rx='1.5' fill='%23FF6B6B' opacity='0.9'/><rect x='47' y='56' width='7' height='3' rx='1.5' fill='%23FF6B6B' opacity='0.9'/><circle cx='16' cy='66' r='7' fill='%23162032'/><circle cx='16' cy='66' r='5' fill='%23263C52'/><circle cx='16' cy='66' r='2.2' fill='%2390A4AE'/><circle cx='16' cy='66' r='0.9' fill='%23CFD8DC'/><circle cx='44' cy='66' r='7' fill='%23162032'/><circle cx='44' cy='66' r='5' fill='%23263C52'/><circle cx='44' cy='66' r='2.2' fill='%2390A4AE'/><circle cx='44' cy='66' r='0.9' fill='%23CFD8DC'/><polygon points='30,80 24,70 36,70' fill='%23153E5C'/></svg>";

function buildLiveMapHTML(coords: { lat: number; lng: number }[]): string {
  const stopCoords = JSON.stringify(coords.map(c => [c.lat, c.lng]));
  const center = coords[Math.floor(coords.length / 2)];
  // Build OSRM waypoints string: lng,lat;lng,lat;...
  const osrmWaypoints = coords.map(c => `${c.lng},${c.lat}`).join(';');
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/><script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"><\/script><style>*{margin:0;padding:0;box-sizing:border-box}html,body,#map{width:100%;height:100%;background:#0d1117}.leaflet-control-attribution,.leaflet-control-zoom{display:none}.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(0.85) saturate(1.5) contrast(0.9)}@keyframes pulse{0%{transform:scale(0.8);opacity:1}100%{transform:scale(3.2);opacity:0}}@keyframes bob{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-5px) scale(1.05)}}.bw{position:relative;width:60px;height:80px;animation:bob 2.2s ease-in-out infinite;filter:drop-shadow(0 8px 20px rgba(0,107,96,0.95)) drop-shadow(0 2px 6px rgba(0,0,0,0.9))}.pr{position:absolute;top:42%;left:50%;transform:translate(-50%,-50%);width:84px;height:84px;border-radius:50%;border:2px solid rgba(0,107,96,0.9);animation:pulse 1.5s ease-out infinite;pointer-events:none}.pr2{position:absolute;top:42%;left:50%;transform:translate(-50%,-50%);width:56px;height:56px;border-radius:50%;border:2px solid rgba(37,141,139,0.7);animation:pulse 1.5s ease-out infinite 0.5s;pointer-events:none}<\/style><\/head><body><div id="map"><\/div><script>
var stopCoords=${stopCoords};
var map=L.map('map',{zoomControl:false,attributionControl:false}).setView([${center.lat},${center.lng}],14);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,subdomains:'abc'}).addTo(map);
var busIcon=L.divIcon({html:'<div class="bw"><div class="pr"><\/div><div class="pr2"><\/div>' + ${JSON.stringify(BUS_SVG_HTML.replaceAll('%23', '#'))} + '<\/div>',iconSize:[60,80],iconAnchor:[30,80],className:''});
var busMarker=L.marker(stopCoords[0],{icon:busIcon,zIndexOffset:1000}).addTo(map);
stopCoords.forEach(function(c,i){
  if(i===0||i===stopCoords.length-1){
    L.circleMarker(c,{radius:11,fillColor:i===0?'#10B981':'#EF4444',color:'#fff',weight:3,fillOpacity:1}).addTo(map);
  } else {
    L.circleMarker(c,{radius:7,fillColor:'#94A3B8',color:'#0d1117',weight:2,fillOpacity:1}).addTo(map);
  }
});
var roadCoords=null;
var segIdx=0,stepIdx=0;
function startAnimation(){
  setInterval(function(){
    if(!roadCoords||roadCoords.length<2)return;
    stepIdx++;
    if(stepIdx>=roadCoords.length){stepIdx=0;}
    busMarker.setLatLng(roadCoords[stepIdx]);
  },120);
}
fetch('https://router.project-osrm.org/route/v1/driving/${osrmWaypoints}?overview=full&geometries=geojson')
  .then(function(r){return r.json();})
  .then(function(data){
    var pts=data.routes[0].geometry.coordinates;
    roadCoords=pts.map(function(p){return[p[1],p[0]];});
    L.polyline(roadCoords,{color:'rgba(0,107,96,0.15)',weight:28,lineCap:'round'}).addTo(map);
    L.polyline(roadCoords,{color:'rgba(0,107,96,0.22)',weight:18,lineCap:'round'}).addTo(map);
    L.polyline(roadCoords,{color:'#006B60',weight:6,lineCap:'round',lineJoin:'round',dashArray:'14,7'}).addTo(map);
    map.fitBounds(L.polyline(roadCoords).getBounds(),{padding:[40,40]});
    startAnimation();
  })
  .catch(function(){
    roadCoords=stopCoords;
    L.polyline(stopCoords,{color:'#006B60',weight:6,lineCap:'round',lineJoin:'round',dashArray:'14,7'}).addTo(map);
    startAnimation();
  });
<\/script><\/body><\/html>`;
}


export default function LiveTrackingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; number?: string; route?: string; eta?: string; status?: string }>();

  const busId = params.id ?? 'default';
  const busNumber = params.number ?? '18';
  const busRoute = params.route ?? '';
  const busEta = params.eta ?? '5 min';
  const busStatus = params.status ?? 'On Time';

  const routeCoords = BUS_ROUTES[busId] ?? BUS_ROUTES['default'];
  const [from, dest] = busRoute ? busRoute.split(' → ') : [routeCoords[0].stop, routeCoords[routeCoords.length - 1].stop];

  const stops = routeCoords.map((c, i) => ({
    name: c.stop,
    time: '',
    done: i === 0,
    active: i === 1,
    last: i === routeCoords.length - 1,
  }));

  const liveMapHtml = useMemo(() => buildLiveMapHTML(routeCoords), [routeCoords]);

  const webRef = useRef<WebView>(null);
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [pulseOpacity] = useState(() => new Animated.Value(0.8));

  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const horizontalControls = height < 400 || (width < 620 && height < 850);
  const [saved, setSaved] = useState(false);
  const [stopsVisible, setStopsVisible] = useState(false);
  const [mapLocked, setMapLocked] = useState(false);

  // Pulse animation for bus marker
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim,    { toValue: 2.2, duration: 1200, useNativeDriver: true }),
          Animated.timing(pulseAnim,    { toValue: 1,   duration: 1200, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(pulseOpacity, { toValue: 0,   duration: 1200, useNativeDriver: true }),
          Animated.timing(pulseOpacity, { toValue: 0.8, duration: 0,    useNativeDriver: true }),
        ]),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim, pulseOpacity]);

  const focusMap = () => {
    webRef.current?.injectJavaScript(`map.setView([${routeCoords[0].lat},${routeCoords[0].lng}], 14); true;`);
  };

  const toggleLock = () => {
    const next = !mapLocked;
    setMapLocked(next);
    if (next) {
      webRef.current?.injectJavaScript(`map.dragging.disable(); map.touchZoom.disable(); map.scrollWheelZoom.disable(); map.doubleClickZoom.disable(); true;`);
    } else {
      webRef.current?.injectJavaScript(`map.dragging.enable(); map.touchZoom.enable(); map.scrollWheelZoom.enable(); map.doubleClickZoom.enable(); true;`);
    }
  };

  const zoomIn  = () => webRef.current?.injectJavaScript(`map.zoomIn(); true;`);
  const zoomOut = () => webRef.current?.injectJavaScript(`map.zoomOut(); true;`);

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* ── MAP ── */}
      <WebView ref={webRef} style={styles.map} source={{ html: liveMapHtml }} originWhitelist={["*"]} javaScriptEnabled scrollEnabled mixedContentMode="always" cacheEnabled domStorageEnabled />

      {/* ── HEADER ── */}
      <SafeAreaView style={styles.safeArea} pointerEvents="box-none">
        <LinearGradient colors={["rgba(0,107,96,0.95)", "rgba(16,44,48,0.85)", "transparent"]} style={styles.headerGrad}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.headerBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>Live Tracking</Text>
              <View style={styles.headerSubRow}>
                <View style={styles.liveIndicator} />
                <Text style={styles.headerSub}>Route {busNumber}{from && dest ? ` · ${from} → ${dest}` : ''}</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity style={styles.headerBtn} onPress={() => Alert.alert("Map", "Map style toggle coming soon.")}>
                <Ionicons name="moon-outline" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.headerBtn} onPress={() => Alert.alert("Alerts", "You'll be notified 2 stops before arrival.")}>
                <Ionicons name="notifications-outline" size={22} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        {/* ── MAP CONTROLS ── */}
        <View style={[styles.mapControls, { right: insets.right + 16, top: insets.top + 90 }, horizontalControls && { flexDirection: "row", gap: 6, top: insets.top + (width >= 560 ? 58 : 94) }]} pointerEvents="box-none">
          <TouchableOpacity style={styles.mapControlBtn} onPress={focusMap}>
            <Ionicons name="locate" size={22} color={BLUE} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.mapControlBtn} onPress={zoomIn}>
            <Ionicons name="add" size={24} color={BLUE} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.mapControlBtn} onPress={zoomOut}>
            <Ionicons name="remove" size={24} color={BLUE} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.mapControlBtn, mapLocked && styles.mapControlBtnActive]} onPress={toggleLock}>
            <Ionicons name={mapLocked ? "lock-closed" : "lock-open-outline"} size={20} color={mapLocked ? "#fff" : BLUE} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.mapControlBtn} onPress={() => setStopsVisible(true)}>
            <MaterialCommunityIcons name="bus-stop" size={22} color={BLUE} />
          </TouchableOpacity>
        </View>

        {/* ── BOTTOM SHEET ── */}
        <View style={[styles.bottomSheet, { bottom: insets.bottom, right: insets.right, left: insets.left }]}>
          {/* ETA STRIP */}
          <LinearGradient colors={[BLUE, "#103F3D"]} style={styles.etaStrip}>
            <View style={styles.etaLeft}>
              <Text style={styles.etaLabel}>Next Stop</Text>
              <Text style={styles.etaStop}>{stops[1]?.name ?? dest}</Text>
            </View>
            <View style={styles.etaCenter}>
              <Text style={styles.etaTime}>{busEta}</Text>
              <Text style={styles.etaDist}>en route</Text>
            </View>
            <View style={styles.etaRight}>
              <View style={styles.onTimeBadge}>
                <View style={styles.onTimeDot} />
                <Text style={styles.onTimeText}>{busStatus}</Text>
              </View>
            </View>
          </LinearGradient>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetScroll}>
            {/* ROUTE CARD */}
            <View style={styles.routeCard}>
              <LinearGradient colors={["#103F3D", BLUE]} style={styles.routeBadge}>
                <Text style={styles.routeBadgeText}>{busNumber}</Text>
              </LinearGradient>
              <View style={styles.routeInfo}>
                <Text style={styles.routeTitle}>{from} → {dest}</Text>
                <Text style={styles.routeSub}>Via {stops.slice(1, -1).map(s => s.name).join(' · ')}</Text>
              </View>
              <View style={styles.routeMeta}>
                <Text style={styles.routeMetaVal}>3.4 km</Text>
                <Text style={styles.routeMetaLbl}>remaining</Text>
              </View>
            </View>

            {/* OCCUPANCY */}
            <View style={styles.occupancyCard}>
              <View style={styles.occupancyLeft}>
                <Ionicons name="people" size={22} color="#F97316" />
                <View>
                  <Text style={styles.occupancyTitle}>Moderate Crowd</Text>
                  <Text style={styles.occupancySub}>~35 passengers · Best board: front door</Text>
                </View>
              </View>
              <View style={styles.occupancyBar}>
                {[1,2,3,4,5].map(i => (
                  <View key={i} style={[styles.occupancySegment, i <= 3 && { backgroundColor: "#F97316" }]} />
                ))}
              </View>
            </View>

            {/* TIMELINE */}
            <View style={styles.timelineCard}>
              <View style={styles.timelineHeader}>
                <Text style={styles.timelineTitle}>Live Progress</Text>
                <TouchableOpacity style={styles.viewAllBtn} onPress={() => setStopsVisible(true)}>
                  <Text style={styles.viewAllText}>All Stops</Text>
                  <Ionicons name="chevron-forward" size={14} color={BLUE} />
                </TouchableOpacity>
              </View>
              <View style={styles.timeline}>
                <View style={styles.timelineLine} />
                {stops.slice(0, 4).map((s, i) => (
                  <TimelineItem key={i} stop={s} />
                ))}
                {stops.length > 4 && (
                  <View style={styles.timelineMore}>
                    <Text style={styles.timelineMoreText}>+{stops.length - 4} more stops</Text>
                  </View>
                )}
              </View>
            </View>

            {/* ACTIONS */}
            <View style={styles.actionsRow}>
              <ActionBtn icon={saved ? "star" : "star-outline"} label="Save" color={saved ? "#F59E0B" : BLUE}
                onPress={() => { setSaved(v => !v); Alert.alert(saved ? "Removed" : "Saved", saved ? "Route removed." : `Route ${busNumber} saved!`); }} />
              <ActionBtn icon="share-social-outline" label="Share" color={BLUE}
                onPress={() => Share.share({ message: `Track bus ${busNumber} live on Loop!` })} />
              <ActionBtn icon="warning-outline" label="Report" color="#F59E0B"
                onPress={() => Alert.alert("Report Issue", "Report an issue with this bus?")} />
              <ActionBtn icon="shuffle-outline" label="Alternate" color={GREEN}
                onPress={() => router.back()} />
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>

      {/* ── ALL STOPS MODAL ── */}
      <Modal visible={stopsVisible} animationType="slide" transparent onRequestClose={() => setStopsVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setStopsVisible(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>All Stops — Route {busNumber}</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {stops.map((s, i) => (
              <View key={i} style={styles.modalRow}>
                <View style={[styles.modalDot, s.done && styles.modalDotDone, s.active && styles.modalDotActive, s.last && styles.modalDotLast]} />
                <Text style={[styles.modalStopName, s.active && { color: BLUE, fontWeight: "700" }]}>{s.name}</Text>
                <Text style={styles.modalTime}>{s.time}</Text>
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setStopsVisible(false)}>
            <Text style={styles.modalCloseTxt}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

function TimelineItem({ stop }: { stop: { name: string; time: string; done?: boolean; active?: boolean; last?: boolean } }) {
  return (
    <View style={styles.tlItem}>
      <View style={styles.tlPointWrap}>
        {stop.done   && <View style={styles.tlDone}><Ionicons name="checkmark" size={11} color="#fff" /></View>}
        {stop.active && <View style={styles.tlActive}><MaterialCommunityIcons name="bus" size={16} color="#fff" /></View>}
        {!stop.done && !stop.active && <View style={styles.tlEmpty} />}
      </View>
      <View style={styles.tlContent}>
        <Text style={[styles.tlName, stop.active && { color: BLUE, fontWeight: "700" }]}>{stop.name}</Text>
        {stop.active && <Text style={styles.tlSub}>500 m away · ETA 9:48 AM</Text>}
      </View>
      <Text style={styles.tlTime}>{stop.time}</Text>
    </View>
  );
}

function ActionBtn({ icon, label, color, onPress }: { icon: string; label: string; color: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress}>
      <View style={[styles.actionIcon, { backgroundColor: color + "15" }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a1628" },
  map:       { ...StyleSheet.absoluteFill },
  safeArea:  { flex: 1 },

  headerGrad:   { paddingBottom: 8 },
  header:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8, gap: 8 },
  headerBtn:    { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle:  { color: "#fff", fontSize: 18, fontWeight: "700" },
  headerSubRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  liveIndicator:{ width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN },
  headerSub:    { color: "rgba(255,255,255,0.8)", fontSize: 11 },
  headerActions:{ flexDirection: "row", gap: 4 },

  mapControls:  { position: "absolute", gap: 10 },
  mapControlBtn:{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 8 },
  mapControlBtnActive:{ backgroundColor: BLUE },

  bottomSheet:  { maxWidth: 500, position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "55%", elevation: 20, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20 },
  sheetScroll:  { paddingBottom: 24 },

  etaStrip:     { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  etaLeft:      { flex: 1 },
  etaLabel:     { color: "rgba(255,255,255,0.75)", fontSize: 10, fontWeight: "600" },
  etaStop:      { color: "#fff", fontSize: 14, fontWeight: "700", marginTop: 2 },
  etaCenter:    { alignItems: "center", paddingHorizontal: 16 },
  etaTime:      { color: "#fff", fontSize: 26, fontWeight: "900" },
  etaDist:      { color: "rgba(255,255,255,0.75)", fontSize: 10, marginTop: 1 },
  etaRight:     { alignItems: "flex-end" },
  onTimeBadge:  { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  onTimeDot:    { width: 5, height: 5, borderRadius: 3, backgroundColor: GREEN },
  onTimeText:   { color: "#fff", fontSize: 10, fontWeight: "700" },
  etaArrival:   { color: "rgba(255,255,255,0.7)", fontSize: 10, marginTop: 4 },

  routeCard:    { flexDirection: "row", alignItems: "center", marginHorizontal: 16, marginTop: 14, backgroundColor: "#F5F8F9", borderRadius: 18, padding: 14, gap: 12 },
  routeBadge:   { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  routeBadgeText:{ color: "#fff", fontSize: 18, fontWeight: "800" },
  routeInfo:    { flex: 1 },
  routeTitle:   { fontSize: 15, fontWeight: "700", color: "#172B3A" },
  routeSub:     { fontSize: 11, color: "#64748B", marginTop: 3 },
  routeMeta:    { alignItems: "flex-end" },
  routeMetaVal: { fontSize: 16, fontWeight: "800", color: BLUE },
  routeMetaLbl: { fontSize: 10, color: "#94A3B8" },

  occupancyCard:{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: 16, marginTop: 10, backgroundColor: "#FFF7ED", borderRadius: 16, padding: 14 },
  occupancyLeft:{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  occupancyTitle:{ fontSize: 13, fontWeight: "700", color: "#172B3A" },
  occupancySub: { fontSize: 10, color: "#64748B", marginTop: 2 },
  occupancyBar: { flexDirection: "row", gap: 3 },
  occupancySegment:{ width: 10, height: 20, borderRadius: 4, backgroundColor: "#E2E8F0" },

  timelineCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: "#fff", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#F4F7F9" },
  timelineHeader:{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  timelineTitle: { fontSize: 15, fontWeight: "700", color: "#172B3A" },
  viewAllBtn:   { flexDirection: "row", alignItems: "center", gap: 2 },
  viewAllText:  { color: BLUE, fontSize: 12, fontWeight: "600" },
  timeline:     { position: "relative" },
  timelineLine: { position: "absolute", left: 13, top: 14, bottom: 14, width: 2, backgroundColor: "#E2E8F0" },
  tlItem:       { flexDirection: "row", alignItems: "flex-start", minHeight: 52 },
  tlPointWrap:  { width: 28, alignItems: "center", zIndex: 2 },
  tlDone:       { width: 22, height: 22, borderRadius: 11, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  tlActive:     { width: 36, height: 36, borderRadius: 18, backgroundColor: BLUE, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#DCECEF", marginTop: -6 },
  tlEmpty:      { width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff", borderWidth: 2, borderColor: "#CBD5E1", marginTop: 3 },
  tlContent:    { flex: 1, marginLeft: 10 },
  tlName:       { fontSize: 14, color: "#172B3A", fontWeight: "500" },
  tlSub:        { fontSize: 11, color: "#64748B", marginTop: 2 },
  tlTime:       { fontSize: 12, color: "#94A3B8", width: 60, textAlign: "right" },
  timelineMore: { paddingLeft: 38, paddingTop: 4 },
  timelineMoreText:{ fontSize: 12, color: "#94A3B8" },

  actionsRow:   { flexDirection: "row", marginHorizontal: 16, marginTop: 14, backgroundColor: "#F5F8F9", borderRadius: 18, paddingVertical: 14 },
  actionBtn:    { flex: 1, alignItems: "center", gap: 6 },
  actionIcon:   { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  actionLabel:  { fontSize: 11, color: "#5D7081", fontWeight: "600" },

  // Map markers
  stopPin:      { width: 18, height: 18, borderRadius: 9, backgroundColor: "#CBD5E1", borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  stopPinDone:  { backgroundColor: GREEN },
  stopPinActive:{ width: 28, height: 28, borderRadius: 14, backgroundColor: BLUE, borderWidth: 3, borderColor: "#DCECEF" },
  stopPinLast:  { backgroundColor: RED },

  destPin:      { alignItems: "center" },
  destLabel:    { backgroundColor: RED, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: -4 },
  destLabelText:{ color: "#fff", fontSize: 10, fontWeight: "700" },

  busMarkerWrap:{ alignItems: "center" },
  busPulse:     { position: "absolute", width: 40, height: 40, borderRadius: 20, backgroundColor: BLUE, opacity: 0.4 },
  busMarkerGrad:{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff", elevation: 8, shadowColor: BLUE, shadowOpacity: 0.6, shadowRadius: 8 },
  busRouteTag:  { backgroundColor: BLUE, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 3 },
  busRouteTagText:{ color: "#fff", fontSize: 9, fontWeight: "800" },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  modalSheet:   { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36, maxHeight: "70%" },
  modalHandle:  { width: 44, height: 5, borderRadius: 3, backgroundColor: "#D0D5DD", alignSelf: "center", marginBottom: 18 },
  modalTitle:   { fontSize: 18, fontWeight: "700", color: "#172B3A", marginBottom: 16 },
  modalRow:     { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F4F7F9" },
  modalDot:     { width: 14, height: 14, borderRadius: 7, backgroundColor: "#CBD5E1", marginRight: 14 },
  modalDotDone: { backgroundColor: GREEN },
  modalDotActive:{ backgroundColor: BLUE, width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: "#DCECEF" },
  modalDotLast: { backgroundColor: RED },
  modalStopName:{ flex: 1, fontSize: 15, color: "#172B3A", fontWeight: "500" },
  modalTime:    { fontSize: 13, color: "#64748B" },
  modalCloseBtn:{ marginTop: 20, height: 52, borderRadius: 16, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" },
  modalCloseTxt:{ color: "#fff", fontSize: 15, fontWeight: "700" },
});
