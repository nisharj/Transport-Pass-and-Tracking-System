import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api';
import { isDemoMode } from './feature-availability';
import type {
  BusAmenity,
  BusCategory,
  BusLayoutType,
  CancellationRefundPreview,
  IntercityBus,
  IntercityBusPoint,
  IntercityCity,
  IntercityFilterState,
  IntercityRecentSearch,
  IntercitySeat,
  PromoCodeDefinition,
  TimeSlot,
} from '@/types/intercity';

const RECENT_SEARCH_KEY = 'loop.intercity.recent';
const CHECKOUT_DRAFT_KEY = 'loop.intercity.draft';

export const MAX_SEATS_PER_BOOKING = 6;
export const INSURANCE_PER_PASSENGER = 15;
export const FLEXI_TICKET_FEE = 49;

export const INTERCITY_CITIES: IntercityCity[] = [
  {
    id: 'cbe',
    name: 'Coimbatore',
    state: 'Tamil Nadu',
    code: 'CBE',
    lat: 11.0168,
    lng: 76.9558,
    popular: true,
    aliases: ['kovai', 'gandhipuram', 'ukkadam', 'peelamedu', 'coimbatore junction'],
    boardingPoints: [
      { id: 'cbe_gpm', name: 'Gandhipuram Omni Bus Stand', landmark: 'Opp. Central Bus Stand Platform 2', address: 'Cross Cut Rd, Gandhipuram, Coimbatore 641012', offsetMins: 0 },
      { id: 'cbe_hpc', name: 'Hopes College', landmark: 'Near Hopes Signal Bus Bay', address: 'Avinashi Rd, Peelamedu, Coimbatore 641004', offsetMins: 18 },
      { id: 'cbe_kmch', name: 'KMCH', landmark: 'Opp. KMCH Hospital Main Gate', address: 'Avinashi Rd, Kalapatti Pirivu, Coimbatore 641014', offsetMins: 28 },
      { id: 'cbe_nlb', name: 'Neelambur Bypass', landmark: 'Toll Plaza Service Lane', address: 'L&T Bypass Rd, Neelambur, Coimbatore 641062', offsetMins: 42 },
      { id: 'cbe_slr', name: 'Sulur', landmark: 'Sulur Bus Stand Arch', address: 'Trichy Rd, Sulur, Coimbatore 641402', offsetMins: 52 },
    ],
  },
  {
    id: 'chn',
    name: 'Chennai',
    state: 'Tamil Nadu',
    code: 'MAA',
    lat: 13.0827,
    lng: 80.2707,
    popular: true,
    aliases: ['madras', 'koyambedu', 'kilambakkam', 'guindy', 'tambaram'],
    boardingPoints: [
      { id: 'chn_klb', name: 'Kilambakkam KCBT', landmark: 'Platform C1, Bay 14', address: 'GST Rd, Vandalur, Chennai 600048', offsetMins: 0 },
      { id: 'chn_tbm', name: 'Tambaram', landmark: 'Near Tambaram Railway Bridge', address: 'GST Rd, West Tambaram, Chennai 600045', offsetMins: 15 },
      { id: 'chn_gdy', name: 'Guindy', landmark: 'Kathipara Flyover Bus Stop', address: 'Anna Salai, Guindy, Chennai 600032', offsetMins: 32 },
      { id: 'chn_kmb', name: 'Koyambedu Omni Bus Stand', landmark: 'Gate 2, South Wing', address: 'Inner Ring Rd, Koyambedu, Chennai 600107', offsetMins: 50 },
    ],
  },
  {
    id: 'blr',
    name: 'Bengaluru',
    state: 'Karnataka',
    code: 'BLR',
    lat: 12.9716,
    lng: 77.5946,
    popular: true,
    aliases: ['bangalore', 'madiwala', 'silk board', 'electronic city', 'majestic'],
    boardingPoints: [
      { id: 'blr_ec', name: 'Electronic City', landmark: 'Infosys Toll Gate Stop', address: 'Hosur Rd, Electronic City, Bengaluru 560100', offsetMins: 0 },
      { id: 'blr_sb', name: 'Silk Board', landmark: 'Near Bus Priority Lane', address: 'Outer Ring Rd, Silk Board, Bengaluru 560068', offsetMins: 22 },
      { id: 'blr_mdw', name: 'Madiwala', landmark: 'Opp. Total Mall', address: 'Hosur Rd, Madiwala, Bengaluru 560068', offsetMins: 32 },
      { id: 'blr_mjt', name: 'Majestic Kalasipalyam', landmark: 'KPN Pickup Point Bay 3', address: 'Kempegowda Bus Station, Bengaluru 560009', offsetMins: 52 },
    ],
  },
  {
    id: 'mdu',
    name: 'Madurai',
    state: 'Tamil Nadu',
    code: 'IXM',
    lat: 9.9252,
    lng: 78.1198,
    popular: true,
    aliases: ['mattuthavani', 'periyar', 'arapalyam'],
    boardingPoints: [
      { id: 'mdu_mtv', name: 'Mattuthavani Omni Bus Stand', landmark: 'Integrated Bus Terminus Gate 4', address: 'Melur Rd, Mattuthavani, Madurai 625007', offsetMins: 0 },
      { id: 'mdu_thg', name: 'Thirumangalam', landmark: 'Bypass Highway Toll Stop', address: 'NH 44, Thirumangalam, Madurai 625706', offsetMins: 28 },
      { id: 'mdu_py', name: 'Periyar Bus Stand', landmark: 'Town Bus Arch', address: 'West Veli St, Madurai 625001', offsetMins: 18 },
    ],
  },
  {
    id: 'try',
    name: 'Trichy',
    state: 'Tamil Nadu',
    code: 'TRZ',
    lat: 10.7905,
    lng: 78.7047,
    popular: true,
    aliases: ['tiruchirappalli', 'chatram', 'central bus stand'],
    boardingPoints: [
      { id: 'try_cbs', name: 'Central Bus Stand', landmark: 'Bay 7, Outer Platform', address: 'Cantonment, Trichy 620001', offsetMins: 0 },
      { id: 'try_tvk', name: 'TVS Tollgate', landmark: 'Near Petrol Bunk', address: 'NH 45, TVS Tollgate, Trichy 620020', offsetMins: 12 },
      { id: 'try_smr', name: 'Samayapuram', landmark: 'Highway Toll Plaza', address: 'Samayapuram, Trichy 621112', offsetMins: 30 },
    ],
  },
  {
    id: 'slm',
    name: 'Salem',
    state: 'Tamil Nadu',
    code: 'SXV',
    lat: 11.6643,
    lng: 78.146,
    popular: true,
    aliases: ['five roads', 'new bus stand'],
    boardingPoints: [
      { id: 'slm_nbs', name: 'Salem New Bus Stand', landmark: 'Platform 1, Bypass Gate', address: 'Omalur Main Rd, Salem 636004', offsetMins: 0 },
      { id: 'slm_kdp', name: 'Kondalampatti', landmark: 'Highway Signal Junction', address: 'NH 544, Kondalampatti, Salem 636010', offsetMins: 18 },
      { id: 'slm_5r', name: 'Five Roads', landmark: 'Opp. Saradha College Rd', address: 'Five Roads Junction, Salem 636004', offsetMins: 10 },
    ],
  },
  {
    id: 'oot',
    name: 'Ooty',
    state: 'Tamil Nadu',
    code: 'OOT',
    lat: 11.4102,
    lng: 76.695,
    popular: true,
    aliases: ['udhagamandalam', 'coonoor', 'mettuplayam'],
    boardingPoints: [
      { id: 'oot_cbs', name: 'Ooty Central Bus Stand', landmark: 'Hill Route Bay 2', address: 'Commercial Rd, Ooty 643001', offsetMins: 0 },
      { id: 'oot_crg', name: 'Charing Cross', landmark: 'Near Fountain Circle', address: 'Garden Rd, Ooty 643001', offsetMins: 10 },
      { id: 'oot_cnr', name: 'Coonoor', landmark: 'Sim Park Turn Bus Stop', address: 'Mount Rd, Coonoor 643101', offsetMins: 38 },
    ],
  },
  {
    id: 'tvl',
    name: 'Tirunelveli',
    state: 'Tamil Nadu',
    code: 'TVL',
    lat: 8.7139,
    lng: 77.7567,
    popular: true,
    aliases: ['nellai', 'vannarpettai'],
    boardingPoints: [
      { id: 'tvl_nbs', name: 'Tirunelveli New Bus Stand', landmark: 'Platform 6, Omni Bay', address: 'Trivandrum Rd, Tirunelveli 627007', offsetMins: 0 },
      { id: 'tvl_vnp', name: 'Vannarpettai', landmark: 'Opp. Nellai Royal Hotel', address: 'Trivandrum Rd, Vannarpettai 627003', offsetMins: 14 },
      { id: 'tvl_kyt', name: 'Kayathar', landmark: 'Bypass Highway Stop', address: 'NH 44, Kayathar 628952', offsetMins: 35 },
    ],
  },
  {
    id: 'cok',
    name: 'Kochi',
    state: 'Kerala',
    code: 'COK',
    lat: 9.9312,
    lng: 76.2673,
    popular: true,
    aliases: ['ernakulam', 'vyttila', 'aluva', 'cochin'],
    boardingPoints: [
      { id: 'cok_vyt', name: 'Vyttila Mobility Hub', landmark: 'Interstate Bay 8', address: 'NH 66, Vyttila, Kochi 682019', offsetMins: 0 },
      { id: 'cok_edp', name: 'Edappally', landmark: 'Near Lulu Mall Signal', address: 'NH 544, Edappally, Kochi 682024', offsetMins: 20 },
      { id: 'cok_alv', name: 'Aluva', landmark: 'Bypass Metro Pillar 45', address: 'NH 544, Aluva, Kochi 683101', offsetMins: 40 },
    ],
  },
  {
    id: 'pny',
    name: 'Pondicherry',
    state: 'Puducherry',
    code: 'PNY',
    lat: 11.9416,
    lng: 79.8083,
    popular: true,
    aliases: ['puducherry', 'pondy'],
    boardingPoints: [
      { id: 'pny_cbs', name: 'Pondicherry New Bus Stand', landmark: 'Maraimalai Adigal Salai', address: 'Orleanpet, Pondicherry 605001', offsetMins: 0 },
      { id: 'pny_ind', name: 'Indira Gandhi Square', landmark: 'Near Signal Roundabout', address: 'Villupuram Main Rd, Pondicherry 605005', offsetMins: 12 },
      { id: 'pny_jip', name: 'JIPMER Gate', landmark: 'Main Entrance Bus Bay', address: 'Dhanvantari Nagar, Pondicherry 605006', offsetMins: 22 },
    ],
  },
  {
    id: 'erd',
    name: 'Erode',
    state: 'Tamil Nadu',
    code: 'ERD',
    lat: 11.341,
    lng: 77.7172,
    aliases: ['perundurai', 'chithode'],
    boardingPoints: [
      { id: 'erd_bs', name: 'Erode Bus Stand', landmark: 'Main Terminus Gate 3', address: 'Brough Rd, Erode 638001', offsetMins: 0 },
      { id: 'erd_pdr', name: 'Perundurai', landmark: 'Highway Toll Stop', address: 'NH 544, Perundurai 638052', offsetMins: 24 },
    ],
  },
  {
    id: 'plc',
    name: 'Pollachi',
    state: 'Tamil Nadu',
    code: 'PLC',
    lat: 10.6609,
    lng: 77.0048,
    boardingPoints: [
      { id: 'plc_bs', name: 'Pollachi Bus Stand', landmark: 'Intercity Platform 4', address: 'Coimbatore Rd, Pollachi 642001', offsetMins: 0 },
    ],
  },
  {
    id: 'pkd',
    name: 'Palakkad',
    state: 'Kerala',
    code: 'PKD',
    lat: 10.7867,
    lng: 76.6548,
    boardingPoints: [
      { id: 'pkd_ksr', name: 'Palakkad KSRTC Stand', landmark: 'National Highway Bay', address: 'GB Rd, Palakkad 678001', offsetMins: 0 },
      { id: 'pkd_chn', name: 'Chandranagar Bypass', landmark: 'Signal Bus Stop', address: 'NH 544, Palakkad 678007', offsetMins: 14 },
    ],
  },
];

export const POPULAR_CORRIDORS: { from: string; to: string; startingFare: number; duration: string }[] = [
  { from: 'Coimbatore', to: 'Chennai', startingFare: 450, duration: '8h 30m' },
  { from: 'Coimbatore', to: 'Bengaluru', startingFare: 499, duration: '6h 45m' },
  { from: 'Coimbatore', to: 'Madurai', startingFare: 280, duration: '4h 30m' },
  { from: 'Coimbatore', to: 'Kochi', startingFare: 320, duration: '4h 15m' },
  { from: 'Coimbatore', to: 'Ooty', startingFare: 150, duration: '3h 00m' },
  { from: 'Coimbatore', to: 'Pondicherry', startingFare: 520, duration: '7h 45m' },
];

export const PROMO_CODES: PromoCodeDefinition[] = [
  { code: 'LOOPFIRST', description: '15% off up to ₹150 on your first intercity trip', type: 'percent', value: 15, maxDiscount: 150, minSubtotal: 200 },
  { code: 'CBE100', description: 'Flat ₹100 off on bookings above ₹400', type: 'flat', value: 100, minSubtotal: 400 },
  { code: 'WEEKEND50', description: 'Flat ₹50 off on any intercity ticket', type: 'flat', value: 50, minSubtotal: 150 },
];

export const DEFAULT_FILTERS: IntercityFilterState = {
  sortBy: 'earliest',
  busTypes: { ac: false, nonAc: false, sleeper: false, seater: false },
  timeSlots: [],
  liveTrackingOnly: false,
  operators: [],
};

type OperatorTemplate = {
  name: string;
  short: string;
  color: string;
  busType: BusCategory;
  isAC: boolean;
  isSleeper: boolean;
  isSeater: boolean;
  layout: BusLayoutType;
  hasUpperDeck: boolean;
  fareFactor: number;
  upperFareDelta: number;
  rating: number;
  reviewCount: number;
  liveTracking: boolean;
  amenities: BusAmenity[];
  regPrefix: string;
  conductorNames: string[];
  departureMins: number;
  durationOffset: number;
};

const OPERATOR_TEMPLATES: OperatorTemplate[] = [
  {
    name: 'SETC Ultra Deluxe',
    short: 'SETC',
    color: '#006B60',
    busType: 'SETC Ultra Deluxe',
    isAC: false,
    isSleeper: false,
    isSeater: true,
    layout: '2+2',
    hasUpperDeck: false,
    fareFactor: 0.92,
    upperFareDelta: 0,
    rating: 4.1,
    reviewCount: 412,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Emergency SOS'],
    regPrefix: 'TN 01 AN',
    conductorNames: ['Senthil Kumar', 'Murugan P', 'Karthik R'],
    departureMins: 6 * 60 + 30,
    durationOffset: 25,
  },
  {
    name: 'TNSTC AC Sleeper',
    short: 'TNSTC',
    color: '#0F766E',
    busType: 'TNSTC AC Sleeper',
    isAC: true,
    isSleeper: true,
    isSeater: false,
    layout: '1+2',
    hasUpperDeck: true,
    fareFactor: 1.48,
    upperFareDelta: -60,
    rating: 4.3,
    reviewCount: 289,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Emergency SOS'],
    regPrefix: 'TN 38 N',
    conductorNames: ['Ramesh B', 'Prakash S', 'Aravind M'],
    departureMins: 21 * 60 + 15,
    durationOffset: 10,
  },
  {
    name: 'KPN Travels',
    short: 'KPN',
    color: '#1D4ED8',
    busType: 'AC Sleeper (2+1)',
    isAC: true,
    isSleeper: true,
    isSeater: false,
    layout: '1+2',
    hasUpperDeck: true,
    fareFactor: 1.65,
    upperFareDelta: -80,
    rating: 4.6,
    reviewCount: 1248,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'],
    regPrefix: 'TN 30 BC',
    conductorNames: ['Velmurugan K', 'Dinesh N', 'Suresh T'],
    departureMins: 22 * 60,
    durationOffset: -10,
  },
  {
    name: 'Parveen Travels',
    short: 'PRV',
    color: '#7C3AED',
    busType: 'Volvo Multi-Axle Semi-Sleeper',
    isAC: true,
    isSleeper: false,
    isSeater: true,
    layout: '2+2',
    hasUpperDeck: false,
    fareFactor: 1.55,
    upperFareDelta: 0,
    rating: 4.7,
    reviewCount: 984,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'],
    regPrefix: 'TN 09 CM',
    conductorNames: ['Bala G', 'Vignesh K', 'Saravanan V'],
    departureMins: 14 * 60 + 30,
    durationOffset: -15,
  },
  {
    name: 'SRM Transports',
    short: 'SRM',
    color: '#B45309',
    busType: 'AC Sleeper (2+1)',
    isAC: true,
    isSleeper: true,
    isSeater: false,
    layout: '1+2',
    hasUpperDeck: true,
    fareFactor: 1.72,
    upperFareDelta: -70,
    rating: 4.5,
    reviewCount: 836,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'],
    regPrefix: 'TN 22 DK',
    conductorNames: ['Manikandan R', 'Gopal S', 'Naveen P'],
    departureMins: 23 * 60 + 10,
    durationOffset: -20,
  },
  {
    name: 'Rathimeena',
    short: 'RTM',
    color: '#BE123C',
    busType: 'Non-AC Seater/Sleeper',
    isAC: false,
    isSleeper: true,
    isSeater: true,
    layout: '1+2',
    hasUpperDeck: true,
    fareFactor: 1.18,
    upperFareDelta: -40,
    rating: 4.2,
    reviewCount: 547,
    liveTracking: false,
    amenities: ['Charging Point', 'Water Bottle', 'Emergency SOS'],
    regPrefix: 'TN 69 AQ',
    conductorNames: ['Selvam A', 'Nataraj M', 'Jegan S'],
    departureMins: 18 * 60 + 45,
    durationOffset: 20,
  },
  {
    name: 'Kallada Travels',
    short: 'KLD',
    color: '#0369A1',
    busType: 'AC Semi-Sleeper (2+2)',
    isAC: true,
    isSleeper: false,
    isSeater: true,
    layout: '2+2',
    hasUpperDeck: false,
    fareFactor: 1.38,
    upperFareDelta: 0,
    rating: 4.4,
    reviewCount: 622,
    liveTracking: true,
    amenities: ['Live GPS', 'Charging Point', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'],
    regPrefix: 'KL 07 CJ',
    conductorNames: ['Joseph K', 'Praveen M', 'Harish N'],
    departureMins: 9 * 60 + 15,
    durationOffset: 5,
  },
  {
    name: 'SETC Express',
    short: 'SETC',
    color: '#047857',
    busType: 'Non-AC Seater/Sleeper',
    isAC: false,
    isSleeper: false,
    isSeater: true,
    layout: '2+2',
    hasUpperDeck: false,
    fareFactor: 0.78,
    upperFareDelta: 0,
    rating: 3.9,
    reviewCount: 318,
    liveTracking: false,
    amenities: ['Emergency SOS'],
    regPrefix: 'TN 38 N',
    conductorNames: ['Anand R', 'Rajesh K', 'Deepak S'],
    departureMins: 12 * 60 + 10,
    durationOffset: 40,
  },
];

// ── Date & Formatting Helpers ──────────────────────────────────────────────

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function parseIsoDate(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  }
  return new Date();
}

export function formatShortDate(iso: string): string {
  const date = parseIsoDate(iso);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' });
}

export function formatDayMonth(iso: string): string {
  const date = parseIsoDate(iso);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatRelativeDateLabel(iso: string): string {
  const today = getTodayIso();
  const tom = new Date();
  tom.setDate(tom.getDate() + 1);
  if (iso === today) return 'Today';
  if (iso === toIsoDate(tom)) return 'Tomorrow';
  return formatShortDate(iso);
}

export function getNextDays(count = 9): { iso: string; label: string; dayNum: string; monthShort: string; weekday: string }[] {
  const out: { iso: string; label: string; dayNum: string; monthShort: string; weekday: string }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = toIsoDate(d);
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
    const monthShort = d.toLocaleDateString('en-IN', { month: 'short' });
    out.push({
      iso,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekday,
      dayNum: String(d.getDate()),
      monthShort,
      weekday,
    });
  }
  return out;
}

export function formatMinutesTo12h(totalMins: number): string {
  const normalized = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatMinutesTo24h(totalMins: number): string {
  const normalized = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function getTimeSlot(departureMinutes: number): TimeSlot {
  const hour = Math.floor((departureMinutes % 1440) / 60);
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}

// ── Geography & City Helpers ───────────────────────────────────────────────

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findCityByName(query: string): IntercityCity | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return INTERCITY_CITIES.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.code.toLowerCase() === q ||
      q.includes(c.name.toLowerCase()) ||
      c.aliases?.some((a) => q.includes(a))
  );
}

export function filterCities(query: string): IntercityCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return INTERCITY_CITIES;
  return INTERCITY_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.aliases?.some((a) => a.includes(q))
  );
}

export function isLikelyIntercityDestination(destination: string, fromLat = 11.0168, fromLng = 76.9558): boolean {
  const city = findCityByName(destination);
  if (!city) return false;
  return haversineKm(fromLat, fromLng, city.lat, city.lng) > 50;
}

// ── Deterministic Hash for Stable Mock Schedules & Seat Maps ───────────────

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function buildBusPoints(
  city: IntercityCity,
  baseMinutes: number,
  dateIso: string,
  direction: 'boarding' | 'dropping'
): IntercityBusPoint[] {
  const baseDate = parseIsoDate(dateIso);
  return city.boardingPoints.map((pt) => {
    const mins = direction === 'boarding' ? baseMinutes + pt.offsetMins : baseMinutes - Math.max(0, 40 - pt.offsetMins);
    const dayShift = Math.floor(mins / 1440);
    const d = new Date(baseDate);
    d.setDate(d.getDate() + dayShift);
    return {
      id: pt.id,
      name: pt.name,
      landmark: pt.landmark,
      address: pt.address,
      time: formatMinutesTo12h(mins),
      dateLabel: formatDayMonth(toIsoDate(d)),
    };
  });
}

function buildDepartureIso(dateIso: string, departureMins: number): string {
  const base = parseIsoDate(dateIso);
  const y = base.getFullYear();
  const m = base.getMonth();
  const d = base.getDate();
  const h = Math.floor(departureMins / 60);
  const min = departureMins % 60;
  return new Date(y, m, d, h, min, 0, 0).toISOString();
}

function estimateRoadDistanceKm(from: IntercityCity, to: IntercityCity): number {
  const straight = haversineKm(from.lat, from.lng, to.lat, to.lng);
  return Math.max(60, Math.round(straight * 1.24));
}

function estimateDurationMins(distanceKm: number, from: IntercityCity, to: IntercityCity): number {
  // Hill route (Ooty) moves slower
  const avgKmph = from.id === 'oot' || to.id === 'oot' ? 32 : 58;
  return Math.max(90, Math.round((distanceKm / avgKmph) * 60));
}

function buildMockBuses(fromName: string, toName: string, dateIso: string): IntercityBus[] {
  const fromCity = findCityByName(fromName) ?? INTERCITY_CITIES[0];
  const toCity =
    findCityByName(toName) ??
    INTERCITY_CITIES.find((c) => c.id !== fromCity.id) ??
    INTERCITY_CITIES[1];

  const distanceKm = estimateRoadDistanceKm(fromCity, toCity);
  const baseDuration = estimateDurationMins(distanceKm, fromCity, toCity);
  const baseFareSeed = Math.max(150, Math.round((distanceKm * 1.15) / 10) * 10);

  return OPERATOR_TEMPLATES.map((tpl, idx) => {
    const seed = hashString(`${fromCity.id}-${toCity.id}-${idx}`);
    const busId = `ic_${fromCity.id}_${toCity.id}_${idx}`;
    const durationMins = Math.max(90, baseDuration + tpl.durationOffset + ((seed % 15) - 7));
    const departureMinutes = (tpl.departureMins + (seed % 3) * 15) % 1440;
    const arrivalTotal = departureMinutes + durationMins;
    const arrivesNextDay = arrivalTotal >= 1440;
    const baseFare = Math.max(140, Math.round((baseFareSeed * tpl.fareFactor) / 10) * 10);
    const totalSeats = tpl.hasUpperDeck ? 30 : 36;
    const busRegNo = `${tpl.regPrefix} ${String(1200 + (seed % 8500)).slice(0, 4)}`;
    const conductorName = tpl.conductorNames[seed % tpl.conductorNames.length];
    const conductorPhone = `+91 ${94400 + (seed % 500)}${String(10000 + (seed % 89999)).slice(0, 5)}`;

    const mockBus: IntercityBus = {
      id: busId,
      operatorName: tpl.name,
      operatorShort: tpl.short,
      operatorColor: tpl.color,
      busType: tpl.busType,
      isAC: tpl.isAC,
      isSleeper: tpl.isSleeper,
      isSeater: tpl.isSeater,
      layout: tpl.layout,
      hasUpperDeck: tpl.hasUpperDeck,
      fromCity: fromCity.name,
      toCity: toCity.name,
      departureTime: formatMinutesTo24h(departureMinutes),
      arrivalTime: formatMinutesTo24h(arrivalTotal),
      departureDisplay: formatMinutesTo12h(departureMinutes),
      arrivalDisplay: formatMinutesTo12h(arrivalTotal),
      departureMinutes,
      durationMins,
      durationDisplay: formatDuration(durationMins),
      arrivesNextDay,
      baseFare,
      upperFareDelta: tpl.upperFareDelta,
      rating: Number((Math.min(4.9, Math.max(3.6, tpl.rating + (((seed % 5) - 2) * 0.1)))).toFixed(1)),
      reviewCount: tpl.reviewCount + (seed % 140),
      totalSeats,
      seatsAvailable: totalSeats,
      liveTracking: tpl.liveTracking,
      amenities: tpl.amenities,
      busRegNo,
      conductorName,
      conductorPhone,
      distanceKm,
      travelDateIso: dateIso,
      departureIso: buildDepartureIso(dateIso, departureMinutes),
      boardingPoints: buildBusPoints(fromCity, departureMinutes, dateIso, 'boarding'),
      droppingPoints: buildBusPoints(toCity, arrivalTotal, dateIso, 'dropping'),
    };

    const seats = generateSeatLayout(mockBus);
    mockBus.totalSeats = seats.length;
    mockBus.seatsAvailable = seats.filter((s) => s.status !== 'booked').length;
    return mockBus;
  });
}

// ── Public API Functions (Approved backend trips + explicit Demo Mode) ───

export type IntercitySearchOutcome =
  | { status: 'ok'; source: 'backend' | 'demo'; buses: IntercityBus[] }
  | { status: 'error'; message: string; buses: IntercityBus[] };

type PublicTripApiSeat = {
  id: string;
  label: string;
  deck: 'lower' | 'upper';
  row: number;
  col: number;
  kind: 'sleeper' | 'seater';
  price: number;
  status: 'available' | 'booked' | 'ladies';
  isWindow: boolean;
};

type PublicTripApiResponse = {
  id: string;
  operatorName: string;
  operatorShort: string;
  operatorColor: string;
  busType: string;
  isAC: boolean;
  isSleeper: boolean;
  isSeater: boolean;
  layout: BusLayoutType;
  hasUpperDeck: boolean;
  fromCity: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  departureDisplay: string;
  arrivalDisplay: string;
  departureMinutes: number;
  durationMins: number;
  durationDisplay: string;
  arrivesNextDay: boolean;
  baseFare: number;
  upperFareDelta: number;
  rating: number;
  reviewCount: number;
  totalSeats: number;
  seatsAvailable: number;
  liveTracking: boolean;
  amenities: string[];
  busRegNo: string;
  distanceKm: number;
  travelDateIso: string;
  departureIso: string;
  tripStatus?: string;
  boardingPoints: IntercityBusPoint[];
  droppingPoints: IntercityBusPoint[];
  seats?: PublicTripApiSeat[];
};

function mapPublicTripToBus(item: PublicTripApiResponse): IntercityBus {
  const validAmenities: BusAmenity[] = (item.amenities ?? []).filter((a): a is BusAmenity =>
    ['Live GPS', 'Charging Point', 'Blanket', 'Water Bottle', 'Wi-Fi', 'Emergency SOS'].includes(a)
  );
  return {
    id: String(item.id),
    operatorName: item.operatorName,
    operatorShort: item.operatorShort,
    operatorColor: item.operatorColor || '#006B60',
    busType: (item.busType as BusCategory) || 'AC Semi-Sleeper (2+2)',
    isAC: Boolean(item.isAC),
    isSleeper: Boolean(item.isSleeper),
    isSeater: Boolean(item.isSeater),
    layout: item.layout === '1+2' ? '1+2' : '2+2',
    hasUpperDeck: Boolean(item.hasUpperDeck),
    fromCity: item.fromCity,
    toCity: item.toCity,
    departureTime: item.departureTime,
    arrivalTime: item.arrivalTime,
    departureDisplay: item.departureDisplay,
    arrivalDisplay: item.arrivalDisplay,
    departureMinutes: Number(item.departureMinutes) || 0,
    durationMins: Number(item.durationMins) || 60,
    durationDisplay: item.durationDisplay,
    arrivesNextDay: Boolean(item.arrivesNextDay),
    baseFare: Number(item.baseFare) || 0,
    upperFareDelta: Number(item.upperFareDelta) || 0,
    rating: Number(item.rating) || 4.5,
    reviewCount: Number(item.reviewCount) || 0,
    totalSeats: Number(item.totalSeats) || 0,
    seatsAvailable: Number(item.seatsAvailable) || 0,
    liveTracking: Boolean(item.liveTracking),
    amenities: validAmenities.length > 0 ? validAmenities : ['Emergency SOS'],
    busRegNo: item.busRegNo,
    conductorName: 'Agency Support',
    conductorPhone: '',
    distanceKm: Number(item.distanceKm) || 0,
    travelDateIso: item.travelDateIso,
    departureIso: item.departureIso,
    tripStatus: item.tripStatus,
    source: 'backend',
    boardingPoints: item.boardingPoints ?? [],
    droppingPoints: item.droppingPoints ?? [],
    seats: (item.seats ?? []).map((s) => ({
      id: String(s.id),
      label: s.label,
      deck: s.deck === 'upper' ? 'upper' : 'lower',
      row: Number(s.row),
      col: Number(s.col),
      kind: s.kind === 'sleeper' ? 'sleeper' : 'seater',
      price: Number(s.price),
      status: s.status === 'booked' ? 'booked' : s.status === 'ladies' ? 'ladies' : 'available',
      isWindow: Boolean(s.isWindow),
    })),
  };
}

export function generateDemoSampleBuses(from: string, to: string, dateIso: string): IntercityBus[] {
  return buildMockBuses(from, to, dateIso).map((bus) => ({ ...bus, source: 'demo' as const }));
}

export async function searchIntercityTrips(
  from: string,
  to: string,
  dateIso: string
): Promise<IntercitySearchOutcome> {
  const res = await apiRequest<PublicTripApiResponse[]>(
    `/api/v1/trips/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(dateIso)}`,
    { skipAuth: true }
  );

  if (res.ok) {
    return {
      status: 'ok',
      source: 'backend',
      buses: Array.isArray(res.data) ? res.data.map(mapPublicTripToBus) : [],
    };
  }

  return {
    status: 'error',
    message: res.message || 'Unable to load buses right now.',
    buses: [],
  };
}

export async function searchIntercityBuses(
  from: string,
  to: string,
  dateIso: string
): Promise<IntercityBus[]> {
  const outcome = await searchIntercityTrips(from, to, dateIso);
  if (outcome.status === 'ok') {
    return outcome.buses;
  }
  if (isDemoMode) {
    return generateDemoSampleBuses(from, to, dateIso);
  }
  return [];
}

export async function getIntercityBusById(
  busId: string,
  from: string,
  to: string,
  dateIso: string
): Promise<IntercityBus | null> {
  const res = await apiRequest<PublicTripApiResponse>(
    `/api/v1/trips/${encodeURIComponent(busId)}`,
    { skipAuth: true }
  );
  if (res.ok && res.data && res.data.id) {
    return mapPublicTripToBus(res.data);
  }
  if (isDemoMode && busId.startsWith('ic_')) {
    const buses = generateDemoSampleBuses(from, to, dateIso);
    return buses.find((b) => b.id === busId) ?? buses[0] ?? null;
  }
  return null;
}

// ── Filtering & Sorting ────────────────────────────────────────────────────

export function applyIntercityFilters(
  buses: IntercityBus[],
  filters: IntercityFilterState
): IntercityBus[] {
  const typeActive =
    filters.busTypes.ac ||
    filters.busTypes.nonAc ||
    filters.busTypes.sleeper ||
    filters.busTypes.seater;

  const filtered = buses.filter((bus) => {
    if (filters.liveTrackingOnly && !bus.liveTracking) return false;
    if (filters.operators.length > 0 && !filters.operators.includes(bus.operatorName)) return false;
    if (filters.timeSlots.length > 0 && !filters.timeSlots.includes(getTimeSlot(bus.departureMinutes))) return false;
    if (typeActive) {
      const acMatch =
        (!filters.busTypes.ac && !filters.busTypes.nonAc) ||
        (filters.busTypes.ac && bus.isAC) ||
        (filters.busTypes.nonAc && !bus.isAC);
      const seatMatch =
        (!filters.busTypes.sleeper && !filters.busTypes.seater) ||
        (filters.busTypes.sleeper && bus.isSleeper) ||
        (filters.busTypes.seater && bus.isSeater);
      if (!acMatch || !seatMatch) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (filters.sortBy) {
    case 'cheapest':
      sorted.sort((a, b) => a.baseFare - b.baseFare);
      break;
    case 'earliest':
      sorted.sort((a, b) => a.departureMinutes - b.departureMinutes);
      break;
    case 'latest':
      sorted.sort((a, b) => b.departureMinutes - a.departureMinutes);
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'fastest':
      sorted.sort((a, b) => a.durationMins - b.durationMins);
      break;
  }
  return sorted;
}

// ── Seat Matrix Generator ──────────────────────────────────────────────────

export function generateSeatLayout(bus: IntercityBus): IntercitySeat[] {
  const seats: IntercitySeat[] = [];
  const seed = hashString(bus.id + bus.travelDateIso);

  const decks: ('lower' | 'upper')[] = bus.hasUpperDeck ? ['lower', 'upper'] : ['lower'];

  for (const deck of decks) {
    const prefix = deck === 'lower' ? 'L' : 'U';
    if (bus.layout === '1+2') {
      // 5 rows × 3 columns (col 0 = single left window, aisle, col 1 & col 2 = double right)
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c;
          const label = `${prefix}${idx + 1}`;
          const seatSeed = hashString(`${bus.id}-${deck}-${idx}-${seed}`);
          const isBooked = seatSeed % 5 === 0 || (deck === 'lower' && idx === 1);
          const isLadies = !isBooked && (seatSeed % 7 === 0 || (deck === 'lower' && (idx === 3 || idx === 6)));
          const isWindow = c === 0 || c === 2;
          const kind = deck === 'upper' || bus.isSleeper ? 'sleeper' : 'seater';
          const price = Math.max(
            120,
            bus.baseFare + (deck === 'upper' ? bus.upperFareDelta : 0) + (isWindow && kind === 'seater' ? 20 : 0)
          );
          seats.push({
            id: `${bus.id}_${label}`,
            label,
            deck,
            row: r,
            col: c,
            kind,
            price,
            status: isBooked ? 'booked' : isLadies ? 'ladies' : 'available',
            isWindow,
          });
        }
      }
    } else {
      // 2+2 seater: 9 rows × 4 columns (0,1 = left, aisle, 2,3 = right)
      const rows = 9;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 4; c++) {
          const idx = r * 4 + c;
          const label = `${r + 1}${['A', 'B', 'C', 'D'][c]}`;
          const seatSeed = hashString(`${bus.id}-${deck}-${idx}-${seed}`);
          const isBooked = seatSeed % 4 === 0;
          const isLadies = !isBooked && (seatSeed % 9 === 0 || (r === 1 && c <= 1));
          const isWindow = c === 0 || c === 3;
          const price = bus.baseFare + (isWindow ? 20 : 0);
          seats.push({
            id: `${bus.id}_${label}`,
            label,
            deck,
            row: r,
            col: c,
            kind: 'seater',
            price,
            status: isBooked ? 'booked' : isLadies ? 'ladies' : 'available',
            isWindow,
          });
        }
      }
    }
  }

  return seats;
}

// ── Promo Validator ────────────────────────────────────────────────────────

export function calculatePromoDiscount(
  rawCode: string,
  subtotal: number
): { valid: boolean; discount: number; message: string; promo?: PromoCodeDefinition } {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { valid: false, discount: 0, message: 'Enter a promo code.' };
  const promo = PROMO_CODES.find((p) => p.code === code);
  if (!promo) return { valid: false, discount: 0, message: 'Invalid promo code. Try LOOPFIRST or CBE100.' };
  if (promo.minSubtotal && subtotal < promo.minSubtotal) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum fare of ₹${promo.minSubtotal} required for ${promo.code}.`,
    };
  }
  const discount =
    promo.type === 'percent'
      ? Math.min(promo.maxDiscount ?? subtotal, Math.round((subtotal * promo.value) / 100))
      : Math.min(subtotal, promo.value);
  return {
    valid: true,
    discount,
    message: `${promo.code} applied — you save ₹${discount}!`,
    promo,
  };
}

// ── Cancellation Refund Slab Calculator ────────────────────────────────────

export function calculateCancellationRefund(
  departureIso: string | undefined,
  farePaid: number,
  hasFlexiTicket = false,
  alreadyCancelled = false
): CancellationRefundPreview {
  if (alreadyCancelled) {
    return {
      hoursUntilDeparture: 0,
      refundPercent: 0,
      refundAmount: 0,
      cancellationFee: 0,
      slabLabel: 'Already cancelled',
      canCancel: false,
    };
  }
  const depMs = departureIso ? Date.parse(departureIso) : Date.now() + 36 * 3600 * 1000;
  const hours = Number.isNaN(depMs) ? 36 : (depMs - Date.now()) / (1000 * 60 * 60);

  if (hours <= 0) {
    return {
      hoursUntilDeparture: 0,
      refundPercent: 0,
      refundAmount: 0,
      cancellationFee: farePaid,
      slabLabel: 'Bus already departed',
      canCancel: false,
    };
  }

  let refundPercent = 0;
  let slabLabel = '< 12 hrs before departure (No refund)';
  if (hours > 24) {
    refundPercent = hasFlexiTicket ? 100 : 90;
    slabLabel = hasFlexiTicket
      ? '> 24 hrs (Flexi-Ticket: 100% refund)'
      : '> 24 hrs before departure (90% refund)';
  } else if (hours >= 12) {
    refundPercent = hasFlexiTicket ? 80 : 50;
    slabLabel = hasFlexiTicket
      ? '12–24 hrs (Flexi-Ticket: 80% refund)'
      : '12–24 hrs before departure (50% refund)';
  } else if (hasFlexiTicket) {
    refundPercent = 30;
    slabLabel = '< 12 hrs (Flexi-Ticket: 30% refund)';
  }

  const refundAmount = Math.round((farePaid * refundPercent) / 100);
  return {
    hoursUntilDeparture: Math.max(0, Math.round(hours * 10) / 10),
    refundPercent,
    refundAmount,
    cancellationFee: Math.max(0, farePaid - refundAmount),
    slabLabel,
    canCancel: true,
  };
}

// ── PNR Generator ──────────────────────────────────────────────────────────

export function generateIntercityPnr(): string {
  const digits = Math.floor(100000 + Math.random() * 899999);
  return `LP${digits}`;
}

// ── Recent Searches (AsyncStorage persisted) ───────────────────────────────

export async function loadRecentIntercitySearches(): Promise<IntercityRecentSearch[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as IntercityRecentSearch[]).slice(0, 6) : [];
  } catch {
    return [];
  }
}

export async function saveRecentIntercitySearch(from: string, to: string, dateIso: string): Promise<IntercityRecentSearch[]> {
  const existing = await loadRecentIntercitySearches();
  const nextItem: IntercityRecentSearch = {
    id: `${from}-${to}-${Date.now()}`,
    from,
    to,
    dateIso,
    searchedAt: Date.now(),
  };
  const deduped = [
    nextItem,
    ...existing.filter((item) => !(item.from.toLowerCase() === from.toLowerCase() && item.to.toLowerCase() === to.toLowerCase())),
  ].slice(0, 6);
  try {
    await AsyncStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(deduped));
  } catch {
    // ignore storage errors
  }
  return deduped;
}

// ── Checkout Draft (survives web refresh / navigation) ─────────────────────

export interface IntercityCheckoutDraft {
  bus: IntercityBus;
  selectedSeats: IntercitySeat[];
  boardingPoint: IntercityBusPoint;
  droppingPoint: IntercityBusPoint;
}

let inMemoryCheckoutDraft: IntercityCheckoutDraft | null = null;

export async function setCheckoutDraft(draft: IntercityCheckoutDraft): Promise<void> {
  inMemoryCheckoutDraft = draft;
  try {
    await AsyncStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export async function getCheckoutDraft(): Promise<IntercityCheckoutDraft | null> {
  if (inMemoryCheckoutDraft) return inMemoryCheckoutDraft;
  try {
    const raw = await AsyncStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IntercityCheckoutDraft;
    inMemoryCheckoutDraft = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearCheckoutDraft(): Promise<void> {
  inMemoryCheckoutDraft = null;
  try {
    await AsyncStorage.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // ignore
  }
}

// ── Highway Live Tracking Map HTML (Leaflet + OSRM) ────────────────────────

export function buildIntercityRouteMapHTML(
  fromCityName: string,
  toCityName: string,
  operatorName: string,
  busRegNo: string
): string {
  const fromCity = findCityByName(fromCityName) ?? INTERCITY_CITIES[0];
  const toCity = findCityByName(toCityName) ?? INTERCITY_CITIES[1];
  const midLat = (fromCity.lat + toCity.lat) / 2;
  const midLng = (fromCity.lng + toCity.lng) / 2;
  const waypoints = `${fromCity.lng},${fromCity.lat};${toCity.lng},${toCity.lat}`;
  const fallback = JSON.stringify([
    [fromCity.lat, fromCity.lng],
    [midLat, midLng],
    [toCity.lat, toCity.lng],
  ]);

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body,#map{width:100%;height:100%;background:#102C30}
.leaflet-control-attribution,.leaflet-control-zoom{display:none}
.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(0.84) saturate(1.15) contrast(0.92)}
.city-label{background:#102C30;color:#fff;border:1px solid #BDFA78;padding:3px 8px;border-radius:8px;font:700 11px/1.2 -apple-system,sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.45)}
.bus-pin{width:40px;height:40px;border-radius:20px;background:#006B60;border:3px solid #BDFA78;color:#fff;display:flex;align-items:center;justify-content:center;font:800 11px/1 sans-serif;box-shadow:0 0 0 8px rgba(189,250,120,0.2),0 6px 18px rgba(0,0,0,0.5)}
</style>
</head>
<body>
<div id="map"></div>
<script>
var startPt=[${fromCity.lat},${fromCity.lng}];
var endPt=[${toCity.lat},${toCity.lng}];
var map=L.map('map',{zoomControl:false,attributionControl:false}).setView([${midLat},${midLng}],7);
window.map=map;
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,subdomains:'abc'}).addTo(map);
L.circleMarker(startPt,{radius:8,fillColor:'#10B981',color:'#fff',weight:3,fillOpacity:1}).addTo(map);
L.marker(startPt,{icon:L.divIcon({html:'<div class="city-label">${fromCity.name}</div>',className:'',iconAnchor:[36,28]}),interactive:false}).addTo(map);
L.circleMarker(endPt,{radius:8,fillColor:'#EF4444',color:'#fff',weight:3,fillOpacity:1}).addTo(map);
L.marker(endPt,{icon:L.divIcon({html:'<div class="city-label">${toCity.name}</div>',className:'',iconAnchor:[36,28]}),interactive:false}).addTo(map);
var busMarker=L.marker(startPt,{icon:L.divIcon({html:'<div class="bus-pin">BUS</div>',className:'',iconSize:[40,40],iconAnchor:[20,20]}),zIndexOffset:1000}).addTo(map)
  .bindPopup('<b>${operatorName.replace(/'/g, '')}</b><br>${busRegNo}');
function animate(pts){
  if(!pts||pts.length<2)return;
  var travelled=Math.floor(pts.length*0.28);
  L.polyline(pts.slice(0,travelled+1),{color:'#BDFA78',weight:5,lineCap:'round'}).addTo(map);
  L.polyline(pts.slice(travelled),{color:'#00A896',weight:4,dashArray:'8,8',lineCap:'round'}).addTo(map);
  var i=travelled;
  busMarker.setLatLng(pts[i]);
  setInterval(function(){
    i=(i+1)%pts.length;
    busMarker.setLatLng(pts[i]);
  },180);
  map.fitBounds(L.polyline(pts).getBounds(),{padding:[48,48]});
}
fetch('https://router.project-osrm.org/route/v1/driving/${waypoints}?overview=full&geometries=geojson')
  .then(function(r){return r.json();})
  .then(function(d){
    var coords=d.routes[0].geometry.coordinates.map(function(p){return[p[1],p[0]];});
    animate(coords);
  })
  .catch(function(){
    animate(${fallback});
  });
</script>
</body>
</html>`;
}
