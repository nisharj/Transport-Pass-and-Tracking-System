export type IntercityGender = 'Male' | 'Female' | 'Other';

export type BusDeckType = 'lower' | 'upper';

export type BusLayoutType = '1+2' | '2+2';

export type BusCategory =
  | 'AC Sleeper (2+1)'
  | 'Volvo Multi-Axle Semi-Sleeper'
  | 'Non-AC Seater/Sleeper'
  | 'AC Semi-Sleeper (2+2)'
  | 'SETC Ultra Deluxe'
  | 'TNSTC AC Sleeper';

export type BusAmenity =
  | 'Live GPS'
  | 'Charging Point'
  | 'Blanket'
  | 'Water Bottle'
  | 'Wi-Fi'
  | 'Emergency SOS';

export type SeatStatus = 'available' | 'booked' | 'ladies' | 'selected';

export type SeatKind = 'sleeper' | 'seater';

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'night';

export type IntercitySortOption =
  | 'cheapest'
  | 'earliest'
  | 'latest'
  | 'rating'
  | 'fastest';

export interface IntercityCity {
  id: string;
  name: string;
  state: string;
  code: string;
  lat: number;
  lng: number;
  popular?: boolean;
  aliases?: string[];
  boardingPoints: RouteStopPoint[];
}

export interface RouteStopPoint {
  id: string;
  name: string;
  landmark: string;
  address: string;
  offsetMins: number;
}

export interface IntercityBusPoint {
  id: string;
  name: string;
  landmark: string;
  address: string;
  time: string;
  dateLabel?: string;
}

export interface IntercitySeat {
  id: string;
  label: string;
  deck: BusDeckType;
  row: number;
  col: number; // 0..2 for 1+2, 0..3 for 2+2
  kind: SeatKind;
  price: number;
  status: Exclude<SeatStatus, 'selected'>;
  isWindow: boolean;
}

export interface IntercityBus {
  id: string;
  operatorName: string;
  operatorShort: string;
  operatorColor: string;
  busType: BusCategory;
  isAC: boolean;
  isSleeper: boolean;
  isSeater: boolean;
  layout: BusLayoutType;
  hasUpperDeck: boolean;
  fromCity: string;
  toCity: string;
  departureTime: string; // HH:mm (24h)
  arrivalTime: string; // HH:mm (24h)
  departureDisplay: string; // e.g., 10:15 PM
  arrivalDisplay: string; // e.g., 06:30 AM
  departureMinutes: number; // minutes from midnight for sorting/filtering
  durationMins: number;
  durationDisplay: string; // e.g., 8h 15m
  arrivesNextDay: boolean;
  baseFare: number;
  upperFareDelta: number;
  rating: number;
  reviewCount: number;
  totalSeats: number;
  seatsAvailable: number;
  liveTracking: boolean;
  amenities: BusAmenity[];
  busRegNo: string;
  conductorName: string;
  conductorPhone: string;
  distanceKm: number;
  travelDateIso: string; // YYYY-MM-DD
  departureIso: string; // full ISO timestamp
  tripStatus?: string;
  source?: 'backend' | 'demo';
  boardingPoints: IntercityBusPoint[];
  droppingPoints: IntercityBusPoint[];
  seats?: IntercitySeat[];
}

export interface IntercityFilterState {
  sortBy: IntercitySortOption;
  busTypes: {
    ac: boolean;
    nonAc: boolean;
    sleeper: boolean;
    seater: boolean;
  };
  timeSlots: TimeSlot[];
  liveTrackingOnly: boolean;
  operators: string[];
}

export interface IntercityPassenger {
  seatId: string;
  seatLabel: string;
  deck: BusDeckType;
  seatPrice: number;
  ladiesOnly: boolean;
  fullName: string;
  age: string;
  gender: IntercityGender;
}

export interface IntercityRecentSearch {
  id: string;
  from: string;
  to: string;
  dateIso: string;
  searchedAt: number;
}

export interface PromoCodeDefinition {
  code: string;
  description: string;
  type: 'percent' | 'flat';
  value: number;
  maxDiscount?: number;
  minSubtotal?: number;
}

export interface CancellationRefundPreview {
  hoursUntilDeparture: number;
  refundPercent: number;
  refundAmount: number;
  cancellationFee: number;
  slabLabel: string;
  canCancel: boolean;
}
