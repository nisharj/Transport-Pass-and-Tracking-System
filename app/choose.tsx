import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CityBus, Masthead, transit, useDesktopWeb, useHydrated, useTransitLayout } from '@/components/transit';
import { UpcomingFeatureModal } from '@/components/upcoming-feature-modal';
import { featureAvailability, upcomingFeatureCopy } from '@/utils/feature-availability';
import { LocalizedText as Text, useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore } from '@/utils/session';
import { hydrateStores, walletStore } from '@/utils/walletStore';

const LANGUAGES = [
  { code: 'en', label: 'English', enabled: featureAvailability.languages.en },
  { code: 'ta', label: 'தமிழ்', enabled: featureAvailability.languages.ta },
  { code: 'hi', label: 'हिंदी', enabled: featureAvailability.languages.hi },
  { code: 'te', label: 'తెలుగు', enabled: featureAvailability.languages.te },
] as const;

function webKeyboardActivate(handler: () => void) {
  if (Platform.OS !== 'web') return undefined;
  return {
    onKeyDown: (event: { key?: string; preventDefault?: () => void }) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault?.();
        handler();
      }
    },
  };
}

type JourneyCardProps = {
  testID: string;
  accent: 'local' | 'intercity';
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  subtitle: string;
  highlights: readonly string[];
  ctaLabel: string;
  onPress: () => void;
  sideBySide: boolean;
};

function JourneyCard({
  testID,
  accent,
  icon,
  title,
  subtitle,
  highlights,
  ctaLabel,
  onPress,
  sideBySide,
}: JourneyCardProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { t } = useTranslation();
  const isLocal = accent === 'local';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${t(title)}. ${t(subtitle)}`}
      onPress={onPress}
      {...(webKeyboardActivate(onPress) as object)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.choiceCard,
        sideBySide && styles.choiceCardWide,
        hovered && styles.cardHovered,
        focused && styles.cardFocused,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.choiceTopRow}>
        <View
          style={[
            styles.choiceIconWrap,
            isLocal ? styles.choiceIconLocal : styles.choiceIconIntercity,
          ]}
        >
          <MaterialCommunityIcons
            name={icon}
            size={28}
            color={isLocal ? transit.blue : transit.mint}
          />
        </View>
        <View
          style={[
            styles.choiceTag,
            isLocal ? styles.choiceTagLocal : styles.choiceTagIntercity,
          ]}
        >
          <Text
            style={[
              styles.choiceTagText,
              isLocal ? styles.choiceTagTextLocal : styles.choiceTagTextIntercity,
            ]}
          >
            {isLocal ? 'City transit' : 'Outstation'}
          </Text>
        </View>
      </View>

      <Text style={styles.choiceTitle}>{title}</Text>
      <Text style={styles.choiceSubtitle}>{subtitle}</Text>

      <View style={styles.highlightsWrap}>
        {highlights.map((item) => (
          <View key={item} style={styles.highlightChip}>
            <Feather name="check" size={12} color={transit.blue} />
            <Text style={styles.highlightText}>{item}</Text>
          </View>
        ))}
      </View>

      <LinearGradient
        colors={isLocal ? transit.action : [transit.night, '#17494D']}
        style={styles.choiceCta}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <Text style={styles.choiceCtaText}>{ctaLabel}</Text>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </LinearGradient>
    </Pressable>
  );
}

export default function ChooseJourneyScreen() {
  const router = useRouter();
  const hydrated = useHydrated();
  const desktop = useDesktopWeb();
  const { compact } = useTransitLayout();
  const { width, fontScale } = useWindowDimensions();
  const params = useLocalSearchParams<{ guest?: string }>();
  const { language, setLanguage, t } = useTranslation();

  const [session, setSession] = useState(sessionStore.getSession());
  const [balance, setBalance] = useState(walletStore.balance);
  const [upcomingFeature, setUpcomingFeature] = useState<'hindi' | 'telugu' | null>(null);

  useEffect(() => {
    void hydrateSession().then(setSession);
    void hydrateStores().then(() => setBalance(walletStore.balance));
    const unsubSession = sessionStore.subscribe(() => setSession(sessionStore.getSession()));
    const unsubWallet = walletStore.subscribe(() => setBalance(walletStore.balance));
    return () => {
      unsubSession();
      unsubWallet();
    };
  }, []);

  const isGuest = hydrated && (params.guest === 'true' || (params.guest !== 'false' && session.isGuest));
  const sideBySide = hydrated && width >= 760 * Math.max(1, fontScale);

  const openLocal = () => {
    router.push(isGuest ? { pathname: '/home', params: { guest: 'true' } } : '/home');
  };

  const openIntercity = () => {
    router.push('/intercity');
  };

  const handleLanguagePress = (item: (typeof LANGUAGES)[number]) => {
    if (item.enabled) {
      setLanguage(item.code);
    } else {
      setUpcomingFeature(item.code === 'hi' ? 'hindi' : 'telugu');
    }
  };

  const languageBar = (
    <View
      style={styles.languageBar}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('Choose language')}
    >
      {LANGUAGES.map((item) => {
        const selected = language === item.code;
        return (
          <Pressable
            key={item.code}
            accessibilityRole="radio"
            accessibilityLabel={`${item.label} language`}
            accessibilityState={{ checked: selected }}
            onPress={() => handleLanguagePress(item)}
            {...(webKeyboardActivate(() => handleLanguagePress(item)) as object)}
            style={({ pressed }) => [
              styles.langPill,
              desktop && styles.langPillDesktop,
              selected && styles.langPillSelected,
              !item.enabled && styles.langPillUpcoming,
              pressed && styles.cardPressed,
            ]}
          >
            <Text
              style={[
                styles.langPillText,
                desktop && styles.langPillTextDesktop,
                selected && styles.langPillTextSelected,
              ]}
            >
              {item.label}
            </Text>
            {!item.enabled && (
              <Text style={[styles.langSoonText, desktop && styles.langSoonTextDesktop]}>
                On the way
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={desktop ? 'dark-content' : 'light-content'} backgroundColor={transit.night} />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          desktop && styles.desktopScrollContent,
        ]}
      >
        {!desktop && (
          <Masthead style={styles.mobileHero}>
            <View style={styles.mobileTopBar}>
              <View style={styles.brandRow}>
                <View style={styles.brandIcon}>
                  <Text style={styles.brandMark}>∞</Text>
                </View>
                <Text style={styles.brandText}>Loop</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(session.isAuthenticated ? 'Account' : isGuest ? 'Login' : 'Account')}
                onPress={() => router.push(session.isAuthenticated ? '/profile' : '/login')}
                {...(webKeyboardActivate(() => router.push(session.isAuthenticated ? '/profile' : '/login')) as object)}
                style={({ pressed }) => [styles.accountPill, pressed && styles.cardPressed]}
              >
                <Feather name={isGuest && !session.isAuthenticated ? 'log-in' : 'user'} size={14} color={transit.night} />
                <Text style={styles.accountPillText}>{session.isAuthenticated ? 'Profile' : isGuest ? 'Login' : 'Account'}</Text>
              </Pressable>
            </View>

            <View style={styles.mobileHeroBody}>
              <View style={{ flex: 1 }}>
                <View style={styles.locationBadge}>
                  <Ionicons name="location" size={12} color={transit.mint} />
                  <Text style={styles.locationBadgeText}>Coimbatore, Tamil Nadu</Text>
                </View>
                <Text style={[styles.mobileHeroTitle, language === 'ta' && styles.mobileHeroTitleTa]}>Choose your journey</Text>
                <Text style={styles.mobileHeroSub}>
                  One app for city rides and intercity journeys
                </Text>
              </View>
              {hydrated && !compact && width >= 340 && (
                <View style={styles.mobileArtWrap}>
                  <CityBus />
                </View>
              )}
            </View>

            {languageBar}
          </Masthead>
        )}

        <View style={[styles.mainBody, desktop && styles.desktopMainBody]}>
          {desktop && (
            <View style={styles.desktopIntroRow}>
              <View style={{ flex: 1, minWidth: 260 }}>
                <View style={styles.desktopLocationRow}>
                  <Feather name="map-pin" size={14} color={transit.muted} />
                  <Text style={styles.desktopLocationText}>Coimbatore, Tamil Nadu</Text>
                  {isGuest && (
                    <View style={styles.guestTag}>
                      <Text style={styles.guestTagText}>Guest traveller</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.desktopTitle}>Choose your journey</Text>
                <Text style={styles.desktopSubtitle}>
                  One app for city rides and intercity journeys
                </Text>
              </View>
              <View style={styles.desktopLangWrap}>
                <Text style={styles.desktopLangLabel}>Choose Language</Text>
                {languageBar}
              </View>
            </View>
          )}

          <View
            testID="chooser-cards"
            style={[styles.cardsGrid, sideBySide && styles.cardsGridRow]}
          >
            <JourneyCard
              testID="choice-local"
              accent="local"
              icon="bus"
              title="Local Buses & Routes"
              subtitle="Stops, maps, ETA, local tickets and SOS"
              highlights={['Nearby stops', 'Live tracking', 'Trip planner', 'Wallet & SOS']}
              ctaLabel="Explore local buses"
              onPress={openLocal}
              sideBySide={sideBySide}
            />

            <JourneyCard
              testID="choice-intercity"
              accent="intercity"
              icon="bus-side"
              title="Bus Booking"
              subtitle="Dates, seats, checkout and trip updates"
              highlights={['Intercity routes', 'Seat selection', 'QR tickets', 'Easy refunds']}
              ctaLabel="Book intercity bus"
              onPress={openIntercity}
              sideBySide={sideBySide}
            />
          </View>

          <View style={styles.quickSection}>
            <Text style={styles.quickHeading}>Quick access</Text>
            <View style={[styles.quickGrid, sideBySide && styles.quickGridRow]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('My Bookings')}
                onPress={() => router.push('/bookings')}
                {...(webKeyboardActivate(() => router.push('/bookings')) as object)}
                style={({ pressed }) => [styles.quickTile, sideBySide && styles.quickTileWide, pressed && styles.cardPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: '#F5F3FF' }]}>
                  <Ionicons name="ticket-outline" size={20} color="#7C3AED" />
                </View>
                <View style={styles.quickCopy}>
                  <Text style={styles.quickTitle}>My Bookings</Text>
                  <Text style={styles.quickSub}>View QR tickets and history</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('My Wallet')}
                onPress={() => router.push('/wallet')}
                {...(webKeyboardActivate(() => router.push('/wallet')) as object)}
                style={({ pressed }) => [styles.quickTile, sideBySide && styles.quickTileWide, pressed && styles.cardPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: transit.ice }]}>
                  <Ionicons name="wallet-outline" size={20} color={transit.blue} />
                </View>
                <View style={styles.quickCopy}>
                  <Text style={styles.quickTitle}>My Wallet</Text>
                  <Text style={styles.quickSub}>
                    Available Balance: ₹{balance}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('My Trips')}
                onPress={() => router.push('/trips')}
                {...(webKeyboardActivate(() => router.push('/trips')) as object)}
                style={({ pressed }) => [styles.quickTile, sideBySide && styles.quickTileWide, pressed && styles.cardPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: '#ECFDF5' }]}>
                  <Ionicons name="time-outline" size={20} color="#059669" />
                </View>
                <View style={styles.quickCopy}>
                  <Text style={styles.quickTitle}>My Trips</Text>
                  <Text style={styles.quickSub}>Past and upcoming rides</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      {upcomingFeature && (
        <UpcomingFeatureModal
          visible
          title={upcomingFeatureCopy[upcomingFeature].title}
          message={upcomingFeatureCopy[upcomingFeature].message}
          icon={upcomingFeatureCopy[upcomingFeature].icon}
          onDismiss={() => setUpcomingFeature(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: transit.paper },
  scrollView: { flex: 1, backgroundColor: transit.paper },
  scrollContent: { flexGrow: 1, paddingBottom: 32 },
  desktopScrollContent: { paddingVertical: 32, paddingHorizontal: 24 },

  mobileHero: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: 16,
  },
  mobileTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(189,250,120,0.16)',
  },
  brandMark: { color: transit.mint, fontFamily: 'Georgia', fontSize: 30, lineHeight: 34, fontWeight: '700' },
  brandText: { color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: -0.6 },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  accountPillText: { color: transit.night, fontSize: 12, fontWeight: '700' },

  mobileHeroBody: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    marginBottom: 8,
  },
  locationBadgeText: { color: '#E8F7F1', fontSize: 11, fontWeight: '600' },
  mobileHeroTitle: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  mobileHeroTitleTa: { fontSize: 21, lineHeight: 28, letterSpacing: -0.2 },
  mobileHeroSub: { color: 'rgba(255,255,255,0.84)', fontSize: 13, lineHeight: 19, marginTop: 4 },
  mobileArtWrap: { width: 96, aspectRatio: 220 / 140 },

  languageBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPillDesktop: {
    borderColor: transit.line,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  langPillSelected: {
    backgroundColor: transit.mint,
    borderColor: transit.mint,
  },
  langPillUpcoming: { opacity: 0.88 },
  langPillText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  langPillTextDesktop: { color: transit.ink },
  langPillTextSelected: { color: transit.night },
  langSoonText: { color: 'rgba(255,255,255,0.75)', fontSize: 9, marginTop: 1 },
  langSoonTextDesktop: { color: transit.muted },

  mainBody: { paddingHorizontal: 16, paddingTop: 18, gap: 22 },
  desktopMainBody: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 0,
    paddingTop: 0,
    gap: 26,
  },

  desktopIntroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 20,
  },
  desktopLocationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  desktopLocationText: { color: transit.muted, fontSize: 13, fontWeight: '600' },
  guestTag: {
    backgroundColor: transit.ice,
    borderWidth: 1,
    borderColor: transit.line,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
  },
  guestTagText: { color: transit.blue, fontSize: 11, fontWeight: '700' },
  desktopTitle: { fontSize: 38, fontWeight: '800', color: transit.ink, letterSpacing: -1.2 },
  desktopSubtitle: { fontSize: 15, color: transit.muted, marginTop: 6, lineHeight: 22 },
  desktopLangWrap: { gap: 8, alignItems: 'flex-start' },
  desktopLangLabel: { fontSize: 11, fontWeight: '700', color: transit.muted, textTransform: 'uppercase', letterSpacing: 0.6 },

  cardsGrid: { gap: 16 },
  cardsGridRow: { flexDirection: 'row', alignItems: 'stretch', gap: 20 },
  choiceCard: {
    backgroundColor: '#fff',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: transit.line,
    padding: 22,
    gap: 12,
    elevation: 3,
    shadowColor: transit.night,
    shadowOpacity: 0.06,
    shadowRadius: 14,
  },
  choiceCardWide: { flex: 1, justifyContent: 'space-between' },
  cardHovered: { borderColor: transit.blue },
  cardFocused: { borderColor: transit.blue, borderWidth: 2 },
  cardPressed: { opacity: 0.88 },

  choiceTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  choiceIconWrap: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  choiceIconLocal: { backgroundColor: transit.ice },
  choiceIconIntercity: { backgroundColor: transit.night },
  choiceTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  choiceTagLocal: { backgroundColor: transit.ice },
  choiceTagIntercity: { backgroundColor: '#EEF2FF' },
  choiceTagText: { fontSize: 11, fontWeight: '700' },
  choiceTagTextLocal: { color: transit.blue },
  choiceTagTextIntercity: { color: '#3730A3' },

  choiceTitle: { fontSize: 22, fontWeight: '800', color: transit.ink, letterSpacing: -0.4 },
  choiceSubtitle: { fontSize: 14, color: transit.muted, lineHeight: 21 },

  highlightsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: transit.paper,
    borderWidth: 1,
    borderColor: transit.line,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  highlightText: { fontSize: 12, fontWeight: '600', color: transit.ink },

  choiceCta: {
    marginTop: 6,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  choiceCtaText: { color: '#fff', fontSize: 14, fontWeight: '800', flexShrink: 1 },

  quickSection: { gap: 12 },
  quickHeading: { fontSize: 16, fontWeight: '800', color: transit.ink },
  quickGrid: { gap: 10 },
  quickGridRow: { flexDirection: 'row', gap: 14 },
  quickTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: transit.line,
    padding: 14,
  },
  quickTileWide: { flex: 1 },
  quickIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickCopy: { flex: 1, minWidth: 0 },
  quickTitle: { fontSize: 14, fontWeight: '700', color: transit.ink },
  quickSub: { fontSize: 12, color: transit.muted, marginTop: 2 },
});
