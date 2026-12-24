import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Masthead, TransitSheet, transit, useDesktopWeb } from '@/components/transit';
import {
  POPULAR_CORRIDORS,
  PROMO_CODES,
  filterCities,
  findCityByName,
  formatShortDate,
  getNextDays,
  getTodayIso,
  loadRecentIntercitySearches,
  parseIsoDate,
  saveRecentIntercitySearch,
  toIsoDate,
} from '@/utils/intercity';
import type { IntercityCity, IntercityRecentSearch } from '@/types/intercity';
import {
  LocalizedAlert as Alert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  useTranslation,
} from '@/utils/i18n';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function buildMonthCells(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d, 12, 0, 0));
  return cells;
}

export default function IntercitySearchHub() {
  const router = useRouter();
  const desktop = useDesktopWeb();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ from?: string; to?: string; date?: string }>();

  const defaultFrom = useMemo(() => findCityByName(params.from ?? '')?.name ?? 'Coimbatore', [params.from]);
  const defaultTo = useMemo(() => {
    const matched = findCityByName(params.to ?? '');
    if (matched && matched.name !== defaultFrom) return matched.name;
    return defaultFrom === 'Chennai' ? 'Coimbatore' : 'Chennai';
  }, [params.to, defaultFrom]);

  const [fromCity, setFromCity] = useState<string>(defaultFrom);
  const [toCity, setToCity] = useState<string>(defaultTo);
  const [dateIso, setDateIso] = useState<string>(params.date ?? getTodayIso());
  const [recent, setRecent] = useState<IntercityRecentSearch[]>([]);

  const [pickerField, setPickerField] = useState<'from' | 'to' | null>(null);
  const [cityQuery, setCityQuery] = useState('');

  const [calendarOpen, setCalendarOpen] = useState(false);
  const initialDate = parseIsoDate(dateIso);
  const [calYear, setCalYear] = useState(initialDate.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDate.getMonth());

  const quickDays = useMemo(() => getNextDays(9), []);
  const filteredCities = useMemo(() => filterCities(cityQuery), [cityQuery]);
  const todayIso = useMemo(() => getTodayIso(), []);
  const calendarCells = useMemo(() => buildMonthCells(calYear, calMonth), [calYear, calMonth]);
  const monthLabel = useMemo(
    () => new Date(calYear, calMonth, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    [calYear, calMonth]
  );

  useEffect(() => {
    void loadRecentIntercitySearches().then(setRecent);
  }, []);

  const handleSwap = () => {
    setFromCity(toCity);
    setToCity(fromCity);
  };

  const openCityPicker = (field: 'from' | 'to') => {
    setCityQuery('');
    setPickerField(field);
  };

  const handlePickCity = (city: IntercityCity) => {
    if (pickerField === 'from') {
      if (city.name === toCity) setToCity(fromCity);
      setFromCity(city.name);
    } else if (pickerField === 'to') {
      if (city.name === fromCity) setFromCity(toCity);
      setToCity(city.name);
    }
    setPickerField(null);
  };

  const navigateToResults = async (from: string, to: string, date: string) => {
    if (from.toLowerCase() === to.toLowerCase()) {
      Alert.alert('Select City', 'Please choose different origin and destination cities.');
      return;
    }
    const updated = await saveRecentIntercitySearch(from, to, date);
    setRecent(updated);
    router.push({
      pathname: '/intercity/results',
      params: { from, to, date },
    });
  };

  const changeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Masthead style={[styles.hero, desktop && styles.heroDesktop]}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/choose'))}
            >
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Intercity Buses</Text>
              <Text style={styles.heroSub}>Long-distance buses across Tamil Nadu & South India</Text>
            </View>
            <TouchableOpacity
              style={styles.badgePill}
              accessibilityRole="button"
              accessibilityLabel={t('Loop home')}
              onPress={() => router.push('/choose')}
            >
              <Ionicons name="home-outline" size={20} color={transit.mint} />
            </TouchableOpacity>
          </View>
        </Masthead>

        <View style={[styles.bodyWrap, desktop && styles.bodyWrapDesktop]}>
          {/* Search Card */}
          <View style={styles.searchCard}>
            <View style={styles.cityFieldsWrap}>
              <TouchableOpacity
                style={styles.cityField}
                onPress={() => openCityPicker('from')}
                activeOpacity={0.8}
              >
                <View style={styles.dotWrap}>
                  <View style={styles.dotOrigin} />
                </View>
                <View style={styles.cityTextWrap}>
                  <Text style={styles.fieldLabel}>From City</Text>
                  <Text style={styles.cityValue}>{fromCity}</Text>
                </View>
                <Ionicons name="chevron-down" size={18} color={transit.muted} />
              </TouchableOpacity>

              <View style={styles.fieldDivider} />

              <TouchableOpacity
                style={styles.cityField}
                onPress={() => openCityPicker('to')}
                activeOpacity={0.8}
              >
                <View style={[styles.dotWrap, { backgroundColor: '#FEF2F2' }]}>
                  <Ionicons name="location" size={18} color="#EF4444" />
                </View>
                <View style={styles.cityTextWrap}>
                  <Text style={styles.fieldLabel}>To City</Text>
                  <Text style={styles.cityValue}>{toCity}</Text>
                </View>
                <Ionicons name="chevron-down" size={18} color={transit.muted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.swapBtn}
                onPress={handleSwap}
                accessibilityRole="button"
                accessibilityLabel={t('Swap cities')}
              >
                <Ionicons name="swap-vertical" size={20} color={transit.blue} />
              </TouchableOpacity>
            </View>

            {/* Date Picker */}
            <View style={styles.dateSection}>
              <View style={styles.dateHeader}>
                <Text style={styles.fieldLabel}>Journey Date</Text>
                <TouchableOpacity
                  style={styles.calendarTrigger}
                  onPress={() => {
                    const current = parseIsoDate(dateIso);
                    setCalYear(current.getFullYear());
                    setCalMonth(current.getMonth());
                    setCalendarOpen(true);
                  }}
                >
                  <Ionicons name="calendar-outline" size={15} color={transit.blue} />
                  <Text style={styles.calendarTriggerText}>{formatShortDate(dateIso)}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
                {quickDays.map((day) => {
                  const active = dateIso === day.iso;
                  return (
                    <TouchableOpacity
                      key={day.iso}
                      style={[styles.dayPill, active && styles.dayPillActive]}
                      onPress={() => setDateIso(day.iso)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.dayLabel, active && styles.dayLabelActive]}>{day.label}</Text>
                      <Text style={[styles.dayNum, active && styles.dayNumActive]}>
                        {day.dayNum} {day.monthShort}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            <TouchableOpacity
              style={styles.searchBtn}
              activeOpacity={0.88}
              onPress={() => void navigateToResults(fromCity, toCity, dateIso)}
            >
              <LinearGradient
                colors={transit.action}
                style={styles.searchBtnGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Ionicons name="search" size={20} color="#fff" />
                <Text style={styles.searchBtnText}>Search Intercity Buses</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Promo Strip */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Offers & Promo Codes</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promoRow}>
              {PROMO_CODES.map((promo) => (
                <View key={promo.code} style={styles.promoCard}>
                  <View style={styles.promoBadge}>
                    <Ionicons name="pricetag" size={14} color={transit.night} />
                    <Text style={styles.promoCode}>{promo.code}</Text>
                  </View>
                  <Text style={styles.promoDesc}>{promo.description}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Recent Searches */}
          {recent.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Recent Searches</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
                {recent.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.recentChip}
                    onPress={() => void navigateToResults(item.from, item.to, item.dateIso >= todayIso ? item.dateIso : todayIso)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="time-outline" size={15} color={transit.blue} />
                    <Text style={styles.recentText}>
                      {item.from} → {item.to}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Popular Corridors */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Popular Corridors</Text>
            <View style={[styles.corridorGrid, desktop && styles.corridorGridDesktop]}>
              {POPULAR_CORRIDORS.map((corridor) => (
                <TouchableOpacity
                  key={`${corridor.from}-${corridor.to}`}
                  style={[styles.corridorCard, desktop && styles.corridorCardDesktop]}
                  activeOpacity={0.85}
                  onPress={() => void navigateToResults(corridor.from, corridor.to, dateIso)}
                >
                  <View style={styles.corridorTop}>
                    <View style={styles.corridorIcon}>
                      <MaterialCommunityIcons name="highway" size={18} color={transit.blue} />
                    </View>
                    <Text style={styles.corridorDuration}>{corridor.duration}</Text>
                  </View>
                  <Text style={styles.corridorRoute}>
                    {corridor.from} → {corridor.to}
                  </Text>
                  <View style={styles.corridorFooter}>
                    <Text style={styles.corridorFrom}>Starting from</Text>
                    <Text style={styles.corridorFare}>₹{corridor.startingFare}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* City Picker Modal */}
      <Modal
        visible={pickerField !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerField(null)}
      >
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {pickerField === 'from' ? 'From City' : 'To City'}
              </Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setPickerField(null)}>
                <Ionicons name="close" size={20} color={transit.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchInputWrap}>
              <Ionicons name="search" size={18} color={transit.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search city or area…"
                placeholderTextColor={transit.muted}
                value={cityQuery}
                onChangeText={setCityQuery}
                autoFocus
              />
              {cityQuery.length > 0 && (
                <TouchableOpacity onPress={() => setCityQuery('')}>
                  <Ionicons name="close-circle" size={18} color={transit.muted} />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.pickerSubHeader}>Popular Cities</Text>
            <View style={styles.cityList}>
              {filteredCities.map((city) => (
                <TouchableOpacity
                  key={city.id}
                  style={styles.cityOption}
                  onPress={() => handlePickCity(city)}
                >
                  <View style={styles.cityCodeBadge}>
                    <Text style={styles.cityCodeText}>{city.code}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cityOptionName}>{city.name}</Text>
                    <Text style={styles.cityOptionState}>{city.state}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </TouchableOpacity>
              ))}
              {filteredCities.length === 0 && (
                <Text style={styles.emptyCity}>No buses found</Text>
              )}
            </View>
          </TransitSheet>
        </View>
      </Modal>

      {/* Calendar Date Picker Modal */}
      <Modal
        visible={calendarOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TransitSheet style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select Date</Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setCalendarOpen(false)}>
                <Ionicons name="close" size={20} color={transit.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => changeMonth(-1)}>
                <Ionicons name="chevron-back" size={20} color={transit.ink} />
              </TouchableOpacity>
              <Text style={styles.calMonthText}>{monthLabel}</Text>
              <TouchableOpacity style={styles.calNavBtn} onPress={() => changeMonth(1)}>
                <Ionicons name="chevron-forward" size={20} color={transit.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekdaysRow}>
              {WEEKDAYS.map((wd) => (
                <Text key={wd} style={styles.weekdayLabel}>{wd}</Text>
              ))}
            </View>

            <View style={styles.calGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell) return <View key={`empty-${idx}`} style={styles.calCell} />;
                const iso = toIsoDate(cell);
                const disabled = iso < todayIso;
                const selected = iso === dateIso;
                return (
                  <TouchableOpacity
                    key={iso}
                    disabled={disabled}
                    style={[
                      styles.calCell,
                      selected && styles.calCellSelected,
                      disabled && styles.calCellDisabled,
                    ]}
                    onPress={() => {
                      setDateIso(iso);
                      setCalendarOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.calCellText,
                        selected && styles.calCellTextSelected,
                        disabled && styles.calCellTextDisabled,
                      ]}
                    >
                      {cell.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </TransitSheet>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  scroll: { paddingBottom: 40 },
  hero: { paddingBottom: 44, paddingHorizontal: 18, paddingTop: 12 },
  heroDesktop: { paddingHorizontal: 32, paddingBottom: 50 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.6 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 2 },
  badgePill: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(189,250,120,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyWrap: { paddingHorizontal: 16, marginTop: -28 },
  bodyWrapDesktop: { maxWidth: 960, alignSelf: 'center', width: '100%' },
  searchCard: {
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: transit.line,
    elevation: 4,
    shadowColor: transit.night,
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  cityFieldsWrap: { position: 'relative' },
  cityField: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  dotWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: transit.ice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOrigin: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: transit.blue,
    borderWidth: 2,
    borderColor: transit.mint,
  },
  cityTextWrap: { flex: 1 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: transit.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  cityValue: { fontSize: 17, fontWeight: '800', color: transit.ink, marginTop: 2 },
  fieldDivider: { height: 1, backgroundColor: transit.paper, marginLeft: 52 },
  swapBtn: {
    position: 'absolute',
    right: 40,
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: transit.line,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  dateSection: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: transit.paper },
  dateHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  calendarTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: transit.ice,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  calendarTriggerText: { fontSize: 12, fontWeight: '700', color: transit.blue },
  daysRow: { gap: 8, paddingVertical: 2 },
  dayPill: {
    minWidth: 74,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  dayPillActive: { backgroundColor: transit.night, borderColor: transit.night },
  dayLabel: { fontSize: 11, fontWeight: '700', color: transit.muted },
  dayLabelActive: { color: transit.mint },
  dayNum: { fontSize: 12, fontWeight: '700', color: transit.ink, marginTop: 2 },
  dayNumActive: { color: '#fff' },
  searchBtn: { marginTop: 18, borderRadius: 16, overflow: 'hidden' },
  searchBtnGrad: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  searchBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  section: { marginTop: 24 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: transit.ink, marginBottom: 12 },
  promoRow: { gap: 12 },
  promoCard: {
    width: 228,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 14,
    gap: 8,
  },
  promoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: transit.mint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  promoCode: { fontSize: 12, fontWeight: '900', color: transit.night, letterSpacing: 0.6 },
  promoDesc: { fontSize: 12, color: transit.muted, lineHeight: 17 },

  recentRow: { gap: 10 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: transit.line,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  recentText: { fontSize: 13, fontWeight: '700', color: transit.ink },

  corridorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  corridorGridDesktop: { gap: 14 },
  corridorCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 14,
  },
  corridorCardDesktop: { width: '31.8%' },
  corridorTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  corridorIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: transit.ice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corridorDuration: { fontSize: 11, fontWeight: '700', color: transit.muted },
  corridorRoute: { fontSize: 14, fontWeight: '800', color: transit.ink, marginBottom: 10 },
  corridorFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  corridorFrom: { fontSize: 11, color: transit.muted },
  corridorFare: { fontSize: 15, fontWeight: '900', color: transit.blue },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(16,44,48,0.52)', justifyContent: 'flex-end' },
  sheet: { padding: 20, paddingBottom: 32 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: transit.ink },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: transit.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: transit.line,
    backgroundColor: transit.paper,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: transit.ink, fontWeight: '600', padding: 0 },
  pickerSubHeader: { fontSize: 11, fontWeight: '700', color: transit.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  cityList: { gap: 4 },
  cityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: transit.paper,
  },
  cityCodeBadge: {
    width: 44,
    height: 34,
    borderRadius: 10,
    backgroundColor: transit.ice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityCodeText: { fontSize: 11, fontWeight: '800', color: transit.blue },
  cityOptionName: { fontSize: 15, fontWeight: '700', color: transit.ink },
  cityOptionState: { fontSize: 12, color: transit.muted },
  emptyCity: { paddingVertical: 20, textAlign: 'center', color: transit.muted },

  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: transit.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthText: { fontSize: 16, fontWeight: '800', color: transit.ink },
  weekdaysRow: { flexDirection: 'row', marginBottom: 8 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: transit.muted },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  calCellSelected: { backgroundColor: transit.blue },
  calCellDisabled: { opacity: 0.32 },
  calCellText: { fontSize: 14, fontWeight: '700', color: transit.ink },
  calCellTextSelected: { color: '#fff' },
  calCellTextDisabled: { color: transit.muted },
});
