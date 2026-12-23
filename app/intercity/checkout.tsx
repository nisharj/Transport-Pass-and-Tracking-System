import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Masthead, TransitSheet, transit, useDesktopWeb } from '@/components/transit';
import {
  FLEXI_TICKET_FEE,
  INSURANCE_PER_PASSENGER,
  calculatePromoDiscount,
  clearCheckoutDraft,
  formatRelativeDateLabel,
  generateIntercityPnr,
  getCheckoutDraft,
  type IntercityCheckoutDraft,
} from '@/utils/intercity';
import type { IntercityGender, IntercityPassenger } from '@/types/intercity';
import { bookingStore, walletStore, type PaidBooking } from '@/utils/walletStore';
import {
  LocalizedAlert as Alert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
} from '@/utils/i18n';

export default function IntercityCheckoutScreen() {
  const router = useRouter();
  const desktop = useDesktopWeb();

  const [draft, setDraft] = useState<IntercityCheckoutDraft | null>(null);
  const [loading, setLoading] = useState(true);

  const [passengers, setPassengers] = useState<IntercityPassenger[]>([]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [insurance, setInsurance] = useState(false);
  const [flexiTicket, setFlexiTicket] = useState(false);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number; message: string } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'Wallet' | 'UPI'>('Wallet');
  const [walletBal, setWalletBal] = useState(walletStore.balance);
  const [pinModal, setPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const pendingUpiRef = useRef<boolean>(false);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const unsub = walletStore.subscribe(() => setWalletBal(walletStore.balance));
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getCheckoutDraft().then((loaded) => {
      if (!active) return;
      setDraft(loaded);
      if (loaded) {
        setPassengers(
          loaded.selectedSeats.map((s) => ({
            seatId: s.id,
            seatLabel: s.label,
            deck: s.deck,
            seatPrice: s.price,
            ladiesOnly: s.status === 'ladies',
            fullName: '',
            age: '',
            gender: s.status === 'ladies' ? 'Female' : 'Male',
          }))
        );
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const seatSubtotal = useMemo(
    () => passengers.reduce((sum, p) => sum + p.seatPrice, 0),
    [passengers]
  );
  const insuranceTotal = insurance ? passengers.length * INSURANCE_PER_PASSENGER : 0;
  const flexiTotal = flexiTicket ? FLEXI_TICKET_FEE : 0;
  const preDiscountTotal = seatSubtotal + insuranceTotal + flexiTotal;
  const discount = appliedPromo?.discount ?? 0;
  const payableAmount = Math.max(0, preDiscountTotal - discount);

  const finalizeBooking = async (method: 'Wallet' | 'UPI') => {
    if (!draft) return;
    const pnr = generateIntercityPnr();
    const txnRef = `TXN${Date.now().toString().slice(-8)}`;
    const now = new Date();
    const booking: PaidBooking = {
      id: `IC_${Date.now()}`,
      route: draft.bus.operatorShort,
      from: draft.bus.fromCity,
      to: draft.bus.toCity,
      date: formatRelativeDateLabel(draft.bus.travelDateIso),
      time: draft.boardingPoint.time,
      seat: passengers.map((p) => p.seatLabel).join(', '),
      fare: `₹${payableAmount}`,
      status: 'Upcoming',
      pnr,
      stops: 0,
      tab: 'Upcoming',
      paidAt: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      txnRef,
      isIntercity: true,
      operatorName: draft.bus.operatorName,
      busType: draft.bus.busType,
      busRegNo: draft.bus.busRegNo,
      boardingPoint: draft.boardingPoint,
      droppingPoint: draft.droppingPoint,
      passengers,
      conductorName: draft.bus.conductorName,
      conductorPhone: draft.bus.conductorPhone,
      departureIso: draft.bus.departureIso,
      arrivalTime: draft.bus.arrivalDisplay,
      duration: draft.bus.durationDisplay,
      insurance,
      flexiTicket,
      promoCode: appliedPromo?.code,
      discount,
      farePaidNumeric: payableAmount,
      paymentMethod: method,
      travelDateIso: draft.bus.travelDateIso,
      contactPhone: `+91 ${phone}`,
      contactEmail: email.trim(),
      liveTracking: draft.bus.liveTracking,
    };

    if (method === 'Wallet') {
      walletStore.deduct(payableAmount);
    }
    bookingStore.add(booking);
    await clearCheckoutDraft();
    router.replace({ pathname: '/intercity/ticket/[pnr]', params: { pnr } });
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        if (pendingUpiRef.current) {
          pendingUpiRef.current = false;
          void finalizeBooking('UPI');
        }
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  });

  const updatePassenger = <K extends keyof IntercityPassenger>(
    index: number,
    field: K,
    value: IntercityPassenger[K]
  ) => {
    setPassengers((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, [field]: value } : p))
    );
  };

  const handleApplyPromo = () => {
    const result = calculatePromoDiscount(promoInput, seatSubtotal);
    if (!result.valid || !result.promo) {
      setPromoError(result.message);
      setAppliedPromo(null);
      return;
    }
    setPromoError(null);
    setAppliedPromo({ code: result.promo.code, discount: result.discount, message: result.message });
  };

  const validateForm = (): boolean => {
    for (const p of passengers) {
      const ageNum = Number(p.age);
      if (p.fullName.trim().length < 2 || Number.isNaN(ageNum) || ageNum < 1 || ageNum > 110) {
        Alert.alert('Missing Details', 'Please enter valid name and age for every passenger.');
        return false;
      }
      if (p.ladiesOnly && p.gender !== 'Female') {
        Alert.alert('Ladies Seat Selected', 'Passenger assigned to a ladies-reserved seat must be Female.');
        return false;
      }
    }
    const cleanPhone = phone.replace(/\D/g, '');
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (cleanPhone.length !== 10 || !emailOk) {
      Alert.alert('Invalid Contact', 'Enter a valid 10-digit mobile number and email address.');
      return false;
    }
    return true;
  };

  const launchUpiPayment = async () => {
    if (!draft) return;
    const pa = encodeURIComponent(walletStore.linkedUpi);
    const pn = encodeURIComponent('Loop Intercity');
    const tn = encodeURIComponent(`${draft.bus.operatorShort} ${draft.bus.fromCity}-${draft.bus.toCity}`);
    const am = payableAmount.toFixed(2);
    const tezUrl = `tez://upi/pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
    const upiUrl = `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
    pendingUpiRef.current = true;
    try {
      const canTez = await Linking.canOpenURL(tezUrl);
      if (canTez) {
        await Linking.openURL(tezUrl);
        return;
      }
      const canUpi = await Linking.canOpenURL(upiUrl);
      if (canUpi) {
        await Linking.openURL(upiUrl);
        return;
      }
      pendingUpiRef.current = false;
      Alert.alert('No UPI App Found', 'Please install Google Pay or any UPI app.');
    } catch {
      pendingUpiRef.current = false;
      Alert.alert('Payment Failed', 'Could not open a UPI app.');
    }
  };

  const handlePayPress = () => {
    if (!validateForm()) return;
    if (paymentMethod === 'Wallet') {
      if (walletBal < payableAmount) {
        Alert.alert('Insufficient Balance', 'Please top up your wallet.');
        return;
      }
      if (walletStore.hasPin()) {
        setPinInput('');
        setPinModal(true);
      } else {
        void finalizeBooking('Wallet');
      }
      return;
    }
    void launchUpiPayment();
  };

  const handlePinKey = (k: string) => {
    if (k === '⌫') {
      setPinInput((p) => p.slice(0, -1));
      return;
    }
    const next = (pinInput + k).slice(0, 4);
    setPinInput(next);
    if (next.length < 4) return;
    if (!walletStore.verifyPin(next)) {
      Alert.alert('Wrong PIN', 'Incorrect PIN. Try again.');
      setPinInput('');
      return;
    }
    setPinModal(false);
    setPinInput('');
    void finalizeBooking('Wallet');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={transit.blue} />
        </View>
      </SafeAreaView>
    );
  }

  if (!draft) {
    return (
      <SafeAreaView style={styles.container}>
        <Masthead style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Passenger Details</Text>
        </Masthead>
        <View style={styles.loadingWrap}>
          <Text style={styles.emptyText}>No buses found</Text>
          <TouchableOpacity style={styles.goHomeBtn} onPress={() => router.replace('/intercity')}>
            <Text style={styles.goHomeText}>Book Intercity Buses</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Passenger Details</Text>
          <Text style={styles.headerSub}>
            {draft.bus.operatorName} · {draft.bus.fromCity} → {draft.bus.toCity}
          </Text>
        </View>
      </Masthead>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, desktop && styles.scrollDesktop]}
      >
        {/* Trip Summary Banner */}
        <View style={styles.card}>
          <View style={styles.summaryTop}>
            <Text style={styles.summaryRoute}>
              {draft.bus.fromCity} → {draft.bus.toCity}
            </Text>
            <Text style={styles.summaryDate}>{formatRelativeDateLabel(draft.bus.travelDateIso)}</Text>
          </View>
          <Text style={styles.summaryMeta}>
            {draft.boardingPoint.name} ({draft.boardingPoint.time}) → {draft.droppingPoint.name} ({draft.droppingPoint.time})
          </Text>
          <Text style={styles.summarySeats}>
            Seats: {passengers.map((p) => p.seatLabel).join(', ')}
          </Text>
        </View>

        {/* Passenger Forms */}
        {passengers.map((p, idx) => (
          <View key={p.seatId} style={styles.card}>
            <View style={styles.passengerHeader}>
              <View style={styles.seatBadge}>
                <Text style={styles.seatBadgeText}>Seat {p.seatLabel}</Text>
              </View>
              <Text style={styles.deckTag}>
                {p.deck === 'upper' ? 'Upper Deck' : 'Lower Deck'} · ₹{p.seatPrice}
              </Text>
              {p.ladiesOnly && (
                <View style={styles.ladiesTag}>
                  <Text style={styles.ladiesTagText}>Ladies</Text>
                </View>
              )}
            </View>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={transit.muted}
              value={p.fullName}
              onChangeText={(val) => updatePassenger(idx, 'fullName', val)}
            />

            <View style={styles.rowTwo}>
              <View style={{ width: 92 }}>
                <Text style={styles.label}>Age</Text>
                <TextInput
                  style={styles.input}
                  placeholder="24"
                  placeholderTextColor={transit.muted}
                  keyboardType="number-pad"
                  maxLength={3}
                  value={p.age}
                  onChangeText={(val) => updatePassenger(idx, 'age', val.replace(/\D/g, ''))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Gender</Text>
                <View style={styles.genderRow}>
                  {(['Male', 'Female', 'Other'] as IntercityGender[]).map((g) => {
                    const selected = p.gender === g;
                    const lockedOut = p.ladiesOnly && g !== 'Female';
                    return (
                      <TouchableOpacity
                        key={g}
                        disabled={lockedOut}
                        style={[
                          styles.genderPill,
                          selected && styles.genderPillActive,
                          lockedOut && styles.genderPillDisabled,
                        ]}
                        onPress={() => updatePassenger(idx, 'gender', g)}
                      >
                        <Text
                          style={[
                            styles.genderText,
                            selected && styles.genderTextActive,
                          ]}
                        >
                          {g === 'Other' ? 'Other gender' : g}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>
        ))}

        {/* Contact Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contact Information</Text>
          <Text style={styles.cardHint}>Your M-Ticket will be sent to this contact</Text>

          <Text style={styles.label}>Mobile Number</Text>
          <View style={styles.phoneRow}>
            <View style={styles.countryCode}>
              <Text style={styles.countryText}>+91</Text>
            </View>
            <TextInput
              style={styles.phoneInput}
              placeholder="10 digits"
              placeholderTextColor={transit.muted}
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={(val) => setPhone(val.replace(/\D/g, ''))}
            />
          </View>

          <Text style={[styles.label, { marginTop: 12 }]}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="name@example.com"
            placeholderTextColor={transit.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        {/* Add-ons */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Offers & Promo Codes</Text>
          <TouchableOpacity
            style={[styles.addonRow, insurance && styles.addonRowActive]}
            onPress={() => setInsurance((v) => !v)}
          >
            <Ionicons
              name={insurance ? 'checkbox' : 'square-outline'}
              size={22}
              color={insurance ? transit.blue : transit.muted}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.addonTitle}>Travel Insurance</Text>
              <Text style={styles.addonSub}>Accidental & baggage cover per passenger</Text>
            </View>
            <Text style={styles.addonPrice}>₹{INSURANCE_PER_PASSENGER}/seat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.addonRow, flexiTicket && styles.addonRowActive]}
            onPress={() => setFlexiTicket((v) => !v)}
          >
            <Ionicons
              name={flexiTicket ? 'checkbox' : 'square-outline'}
              size={22}
              color={flexiTicket ? transit.blue : transit.muted}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.addonTitle}>Flexi-Ticket (Free Cancellation)</Text>
              <Text style={styles.addonSub}>100% refund if cancelled {'>'}24h before departure</Text>
            </View>
            <Text style={styles.addonPrice}>₹{FLEXI_TICKET_FEE}</Text>
          </TouchableOpacity>

          <Text style={[styles.label, { marginTop: 14 }]}>Promo Code</Text>
          <View style={styles.promoRow}>
            <TextInput
              style={styles.promoInput}
              placeholder="LOOPFIRST / CBE100"
              placeholderTextColor={transit.muted}
              autoCapitalize="characters"
              value={promoInput}
              onChangeText={setPromoInput}
            />
            {appliedPromo ? (
              <TouchableOpacity
                style={styles.promoRemoveBtn}
                onPress={() => {
                  setAppliedPromo(null);
                  setPromoInput('');
                }}
              >
                <Text style={styles.promoRemoveText}>Remove</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.promoApplyBtn} onPress={handleApplyPromo}>
                <Text style={styles.promoApplyText}>Apply</Text>
              </TouchableOpacity>
            )}
          </View>
          {appliedPromo && <Text style={styles.promoSuccess}>{appliedPromo.message}</Text>}
          {promoError && <Text style={styles.promoError}>{promoError}</Text>}
        </View>

        {/* Fare Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Fare Breakdown</Text>
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Base Seat Fare</Text>
            <Text style={styles.fareValue}>₹{seatSubtotal}</Text>
          </View>
          {insurance && (
            <View style={styles.fareRow}>
              <Text style={styles.fareLabel}>Travel Insurance</Text>
              <Text style={styles.fareValue}>₹{insuranceTotal}</Text>
            </View>
          )}
          {flexiTicket && (
            <View style={styles.fareRow}>
              <Text style={styles.fareLabel}>Flexi-Ticket (Free Cancellation)</Text>
              <Text style={styles.fareValue}>₹{flexiTotal}</Text>
            </View>
          )}
          {discount > 0 && (
            <View style={styles.fareRow}>
              <Text style={[styles.fareLabel, { color: '#059669' }]}>Promo Discount</Text>
              <Text style={[styles.fareValue, { color: '#059669' }]}>-₹{discount}</Text>
            </View>
          )}
          <View style={[styles.fareRow, styles.fareTotalRow]}>
            <Text style={styles.fareTotalLabel}>Payable Amount</Text>
            <Text style={styles.fareTotalValue}>₹{payableAmount}</Text>
          </View>
        </View>

        {/* Payment Method */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Choose Payment Method</Text>

          <TouchableOpacity
            style={[styles.payOption, paymentMethod === 'Wallet' && styles.payOptionActive]}
            onPress={() => setPaymentMethod('Wallet')}
          >
            <Ionicons
              name={paymentMethod === 'Wallet' ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={paymentMethod === 'Wallet' ? transit.blue : '#94A3B8'}
            />
            <View style={[styles.payIcon, { backgroundColor: transit.ice }]}>
              <Ionicons name="wallet" size={20} color={transit.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.payTitle}>Loop Wallet</Text>
              <Text style={styles.paySub}>
                Balance: ₹{walletBal}
                {walletBal < payableAmount ? ' · Low balance' : ''}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.payOption, paymentMethod === 'UPI' && styles.payOptionActive]}
            onPress={() => setPaymentMethod('UPI')}
          >
            <Ionicons
              name={paymentMethod === 'UPI' ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={paymentMethod === 'UPI' ? transit.blue : '#94A3B8'}
            />
            <View style={[styles.payIcon, { backgroundColor: '#EFF6FF' }]}>
              <MaterialCommunityIcons name="bank-transfer" size={22} color="#1D4ED8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.payTitle}>Pay via Google Pay / UPI</Text>
              <Text style={styles.paySub}>Google Pay · PhonePe · Paytm · Any UPI app</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.confirmBtn} onPress={handlePayPress} activeOpacity={0.88}>
            <LinearGradient
              colors={transit.action}
              style={styles.confirmBtnGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.confirmBtnText}>
                Confirm & Pay · ₹{payableAmount}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Wallet PIN Modal */}
      <Modal
        visible={pinModal}
        transparent
        animationType="slide"
        onRequestClose={() => setPinModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.pinSheet}>
            <View style={styles.pinHeader}>
              <Text style={styles.pinTitle}>Enter Wallet PIN</Text>
              <TouchableOpacity onPress={() => setPinModal(false)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color={transit.muted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.pinSub}>
              Paying ₹{payableAmount} from Wallet
            </Text>
            <View style={styles.pinDots}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={[styles.pinDot, pinInput.length > i && styles.pinDotFilled]} />
              ))}
            </View>
            <View style={styles.pinPad}>
              {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '⌫']].map((row, ri) => (
                <View key={ri} style={styles.pinRow}>
                  {row.map((k, ki) => (
                    <TouchableOpacity
                      key={ki}
                      style={[styles.pinKey, k === '' && { opacity: 0 }]}
                      disabled={k === ''}
                      onPress={() => handlePinKey(k)}
                    >
                      <Text style={styles.pinKeyText}>{k}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </TransitSheet>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { fontSize: 16, fontWeight: '700', color: transit.ink },
  goHomeBtn: { backgroundColor: transit.blue, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  goHomeText: { color: '#fff', fontWeight: '700' },

  scroll: { padding: 14, gap: 12, paddingBottom: 44 },
  scrollDesktop: { maxWidth: 760, alignSelf: 'center', width: '100%' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 16,
  },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryRoute: { fontSize: 16, fontWeight: '800', color: transit.ink },
  summaryDate: { fontSize: 12, fontWeight: '700', color: transit.blue },
  summaryMeta: { fontSize: 12, color: transit.muted, marginTop: 6 },
  summarySeats: { fontSize: 12, fontWeight: '700', color: transit.ink, marginTop: 4 },

  passengerHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  seatBadge: { backgroundColor: transit.ice, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  seatBadgeText: { fontSize: 12, fontWeight: '800', color: transit.blue },
  deckTag: { fontSize: 12, color: transit.muted, fontWeight: '600', flex: 1 },
  ladiesTag: { backgroundColor: '#FDF2F8', borderWidth: 1, borderColor: '#EC4899', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  ladiesTagText: { fontSize: 10, fontWeight: '800', color: '#BE185D' },

  cardTitle: { fontSize: 16, fontWeight: '800', color: transit.ink, marginBottom: 4 },
  cardHint: { fontSize: 12, color: transit.muted, marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '700', color: transit.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: {
    borderWidth: 1.5,
    borderColor: transit.line,
    backgroundColor: transit.paper,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '600',
    color: transit.ink,
  },
  rowTwo: { flexDirection: 'row', gap: 10, marginTop: 12 },
  genderRow: { flexDirection: 'row', gap: 6 },
  genderPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: transit.line,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  genderPillActive: { borderColor: transit.blue, backgroundColor: transit.ice },
  genderPillDisabled: { opacity: 0.35 },
  genderText: { fontSize: 12, fontWeight: '700', color: transit.muted },
  genderTextActive: { color: transit.blue },

  phoneRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: transit.line, borderRadius: 12, backgroundColor: transit.paper, overflow: 'hidden' },
  countryCode: { paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#fff', borderRightWidth: 1, borderRightColor: transit.line },
  countryText: { fontSize: 14, fontWeight: '700', color: transit.ink },
  phoneInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, fontWeight: '600', color: transit.ink },

  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: transit.line,
    marginTop: 10,
    backgroundColor: '#fff',
  },
  addonRowActive: { borderColor: transit.blue, backgroundColor: transit.ice },
  addonTitle: { fontSize: 13, fontWeight: '700', color: transit.ink },
  addonSub: { fontSize: 11, color: transit.muted, marginTop: 2 },
  addonPrice: { fontSize: 13, fontWeight: '800', color: transit.blue },

  promoRow: { flexDirection: 'row', gap: 8 },
  promoInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: transit.line,
    backgroundColor: transit.paper,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: transit.ink,
  },
  promoApplyBtn: { backgroundColor: transit.blue, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  promoApplyText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  promoRemoveBtn: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  promoRemoveText: { color: '#DC2626', fontWeight: '800', fontSize: 13 },
  promoSuccess: { fontSize: 12, color: '#059669', fontWeight: '700', marginTop: 8 },
  promoError: { fontSize: 12, color: '#DC2626', fontWeight: '600', marginTop: 8 },

  fareRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  fareLabel: { fontSize: 13, color: transit.muted },
  fareValue: { fontSize: 13, fontWeight: '700', color: transit.ink },
  fareTotalRow: { borderTopWidth: 1, borderTopColor: transit.line, marginTop: 8, paddingTop: 10 },
  fareTotalLabel: { fontSize: 15, fontWeight: '800', color: transit.ink },
  fareTotalValue: { fontSize: 18, fontWeight: '900', color: transit.blue },

  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: transit.line,
    marginTop: 10,
    backgroundColor: '#fff',
  },
  payOptionActive: { borderColor: transit.blue, backgroundColor: transit.ice },
  payIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  payTitle: { fontSize: 14, fontWeight: '800', color: transit.ink },
  paySub: { fontSize: 11, color: transit.muted, marginTop: 2 },
  confirmBtn: { marginTop: 16, borderRadius: 16, overflow: 'hidden' },
  confirmBtnGrad: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(16,44,48,0.52)', justifyContent: 'flex-end' },
  pinSheet: { padding: 22, paddingBottom: 34, alignItems: 'center' },
  pinHeader: { flexDirection: 'row', width: '100%', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  pinTitle: { fontSize: 18, fontWeight: '800', color: transit.ink },
  modalClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: transit.paper, alignItems: 'center', justifyContent: 'center' },
  pinSub: { fontSize: 13, color: transit.muted, alignSelf: 'flex-start', marginBottom: 20 },
  pinDots: { flexDirection: 'row', gap: 16, marginBottom: 24 },
  pinDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#CBD5E1', backgroundColor: '#fff' },
  pinDotFilled: { backgroundColor: transit.blue, borderColor: transit.blue },
  pinPad: { width: '100%', maxWidth: 320, gap: 10 },
  pinRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  pinKey: { flex: 1, height: 56, borderRadius: 14, backgroundColor: transit.paper, alignItems: 'center', justifyContent: 'center' },
  pinKeyText: { fontSize: 22, fontWeight: '700', color: transit.ink },
});
