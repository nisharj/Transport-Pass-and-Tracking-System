import { useTransitLayout, useHydrated, Masthead, transit, CityBus } from '@/components/transit';
import React, { useEffect, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, View, useWindowDimensions,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { UpcomingFeatureModal } from '@/components/upcoming-feature-modal';
import { featureAvailability, upcomingFeatureCopy } from '@/utils/feature-availability';
import { LocalizedText as Text, useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore } from '@/utils/session';

const LANGUAGES = [
  { code: 'en', label: 'English', native: 'A', enabled: featureAvailability.languages.en },
  { code: 'ta', label: 'தமிழ்', native: 'அ', enabled: featureAvailability.languages.ta },
  { code: 'hi', label: 'हिंदी', native: 'हि', enabled: featureAvailability.languages.hi },
  { code: 'te', label: 'తెలుగు', native: 'తె', enabled: featureAvailability.languages.te },
] as const;

const FEATURES = [
  { icon: 'radio' as const, title: 'Live bus tracking', subtitle: 'Know when your bus is near' },
  { icon: 'credit-card' as const, title: 'Digital tickets', subtitle: 'Keep your journeys in one place' },
  { icon: 'navigation' as const, title: 'Smarter travel', subtitle: 'Plan each trip with confidence' },
];

type AuthActionProps = {
  children: React.ReactNode;
  onPress: () => void;
  style: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  accessibilityRole?: React.ComponentProps<typeof Pressable>['accessibilityRole'];
  accessibilityState?: React.ComponentProps<typeof Pressable>['accessibilityState'];
};

function AuthAction({
  children,
  onPress,
  style,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: AuthActionProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={t(accessibilityLabel)}
      accessibilityState={accessibilityState}
      aria-checked={accessibilityRole === 'radio' ? accessibilityState?.checked === true : undefined}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        style,
        hovered && styles.actionHovered,
        focused && styles.actionFocused,
        pressed && styles.actionPressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

function LoopBrand() {
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}>
        <Text style={styles.brandMark}>∞</Text>
      </View>
      <Text style={styles.brandName}>Loop</Text>
    </View>
  );
}

export default function LoopOnboarding() {
  const { language, setLanguage, t } = useTranslation();
  const [upcomingFeature, setUpcomingFeature] = useState<keyof typeof upcomingFeatureCopy | null>(null);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(sessionStore.getSession().sessionExpiredReason ?? null);
  const router = useRouter();

  useEffect(() => {
    void hydrateSession().then((s) => setExpiredNotice(s.sessionExpiredReason ?? null));
    return sessionStore.subscribe(() => setExpiredNotice(sessionStore.getSession().sessionExpiredReason ?? null));
  }, []);
  const { compact } = useTransitLayout();
  const hydrated = useHydrated();
  const { width, fontScale } = useWindowDimensions();
  const twoColumn = hydrated && width >= 900 * Math.max(fontScale, 1);
  const desktop = hydrated && width >= 1024 * Math.max(fontScale, 1);
  const tabletStack = hydrated && width >= 768 && !twoColumn;
  const brandPadding = Math.max(28, Math.min(72, width * 0.045));
  const formPadding = Math.max(20, Math.min(56, width * 0.025));
  const illustrationWidth = Math.min(width * (desktop ? 0.34 : 0.3), desktop ? 440 : 320);

  const formContent = (
    <View testID="login-form-content" style={[styles.formContent, twoColumn && styles.desktopFormContent]}>
      <Text style={[styles.title, twoColumn && styles.desktopTitle]}>Welcome to Loop</Text>
      <Text style={[styles.subtitle, twoColumn && styles.desktopSubtitle]}>
        Track live buses, get real-time updates and travel smarter every day.
      </Text>

      {expiredNotice ? (
        <View style={styles.expiredBanner}>
          <Ionicons name="time-outline" size={16} color="#92400E" />
          <Text style={styles.expiredBannerText}>{expiredNotice}</Text>
        </View>
      ) : null}

      <AuthAction
        style={styles.primaryButton}
        accessibilityLabel="Continue with phone"
        onPress={() => router.push('/phone')}
      >
        <View style={styles.buttonLeft}>
          <Feather name="smartphone" size={19} color={transit.blue} />
          <Text style={styles.primaryButtonText}>Continue with Phone</Text>
        </View>
        <Feather name="chevron-right" size={20} color={transit.blue} />
      </AuthAction>

      <AuthAction
        style={styles.portalButton}
        accessibilityLabel="Sign in with email or register"
        onPress={() => router.push('/sign-in')}
      >
        <View style={styles.buttonLeft}>
          <Feather name="mail" size={18} color={transit.night} />
          <View style={styles.socialTextWrap}>
            <Text style={styles.googleButtonText}>Sign in with Email / Agency Portal</Text>
            <Text style={styles.comingSoon}>Passenger password login, agency & admin portal</Text>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color="#66736E" />
      </AuthAction>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>OR</Text>
        <View style={styles.dividerLine} />
      </View>

      <AuthAction
        style={styles.googleButton}
        accessibilityLabel="Continue with Google"
        onPress={() => {
          if (!featureAvailability.authentication.google) setUpcomingFeature('google');
        }}
      >
        <View style={styles.buttonLeft}>
          <View style={styles.googleIconCircle}>
            <Ionicons name="logo-google" size={18} color="#EA4335" />
          </View>
          <View style={styles.socialTextWrap}>
            <Text style={styles.googleButtonText}>Continue with Google</Text>
            <Text style={styles.comingSoon}>Coming soon</Text>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color="#66736E" />
      </AuthAction>

      <AuthAction
        style={styles.facebookButton}
        accessibilityLabel="Continue with Facebook"
        onPress={() => {
          if (!featureAvailability.authentication.facebook) setUpcomingFeature('facebook');
        }}
      >
        <View style={styles.buttonLeft}>
          <View style={styles.facebookIconCircle}>
            <Ionicons name="logo-facebook" size={18} color="#1877F2" />
          </View>
          <View style={styles.socialTextWrap}>
            <Text style={styles.googleButtonText}>Continue with Facebook</Text>
            <Text style={styles.comingSoon}>Coming soon</Text>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color="#66736E" />
      </AuthAction>

      <AuthAction
        style={styles.secondaryButton}
        accessibilityLabel="Continue as guest"
        onPress={() => {
          void sessionStore.setGuest();
          router.replace({ pathname: '/choose', params: { guest: 'true' } });
        }}
      >
        <View style={styles.buttonLeft}>
          <View style={styles.guestIconCircle}>
            <Feather name="user" size={16} color={transit.blue} />
          </View>
          <View style={styles.guestTextWrap}>
            <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
            <Text style={styles.guestSubtext}>Explore without login</Text>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color="#66736E" />
      </AuthAction>

      <Text style={[styles.chooseLanguageText, twoColumn && styles.desktopLanguageTitle]}>
        Choose Language
      </Text>
      <View style={styles.languageRow} accessibilityRole="radiogroup" accessibilityLabel={t('Choose language')}>
        {LANGUAGES.map((lang) => {
          const isSelected = language === lang.code;
          const upcomingCode = lang.code === 'hi' || lang.code === 'te' ? lang.code : null;
          return (
            <AuthAction
              key={lang.code}
              style={[styles.languageCard, isSelected && styles.languageCardSelected, !lang.enabled && styles.languageCardUpcoming]}
              accessibilityRole="radio"
              accessibilityLabel={`${lang.label} language`}
              accessibilityState={{ checked: isSelected }}
              onPress={() => {
                if (lang.enabled) {
                  setLanguage(lang.code);
                } else if (upcomingCode) {
                  setUpcomingFeature(upcomingCode === 'hi' ? 'hindi' : 'telugu');
                }
              }}
            >
              <Text style={[styles.languageGlyph, isSelected && styles.languageGlyphSelected]}>
                {lang.native}
              </Text>
              <Text style={[styles.languageLabel, isSelected && styles.languageLabelSelected]}>
                {lang.label}
              </Text>
              {!lang.enabled && <Text style={styles.languageComingSoon}>On the way</Text>}
            </AuthAction>
          );
        })}
      </View>

      {!twoColumn && (
        <View style={styles.trustRow}>
          <View style={styles.trustItem}>
            <Feather name="shield" size={20} color={transit.blue} />
            <Text style={styles.trustTitle}>Safe & Secure</Text>
            <Text style={styles.trustSubtitle}>Your data is protected</Text>
          </View>
          <View style={styles.trustItem}>
            <Feather name="clock" size={20} color={transit.blue} />
            <Text style={styles.trustTitle}>Real-Time Updates</Text>
            <Text style={styles.trustSubtitle}>Every 5 seconds</Text>
          </View>
          <View style={styles.trustItem}>
            <Feather name="users" size={20} color={transit.blue} />
            <Text style={styles.trustTitle}>For Everyone</Text>
            <Text style={styles.trustSubtitle}>No login required</Text>
          </View>
        </View>
      )}

      <Text style={styles.footerText}>
        By continuing, you agree to our{' '}
        <Text style={styles.footerLink}>Terms of Service</Text> and{' '}
        <Text style={styles.footerLink}>Privacy Policy</Text>
      </Text>
    </View>
  );

  if (twoColumn) {
    return (
      <SafeAreaView testID="login-desktop-layout" style={styles.desktopContainer}>
        <View
          testID="login-brand-panel"
          style={[
            styles.brandPanel,
            {
              flexGrow: 0,
              flexShrink: 0,
              width: width * (desktop ? 0.55 : 0.44),
              paddingHorizontal: brandPadding,
              paddingVertical: Math.max(28, Math.min(56, width * 0.035)),
            },
          ]}
        >
          <LoopBrand />
          <View style={styles.brandStory}>
            <View style={[styles.desktopBusArt, { width: illustrationWidth }]}>
              <CityBus />
            </View>
            <Text style={[styles.pitchTitle, { fontSize: desktop ? 44 : 34, lineHeight: desktop ? 51 : 41 }]}>
              Your Journey. Simplified.
            </Text>
            <Text style={[styles.pitchDescription, { fontSize: desktop ? 16 : 14 }]}>
              A better way to move around your city. Find the right bus, follow your journey, and spend less time waiting.
            </Text>
          </View>
          <View style={styles.featureList}>
            {FEATURES.map(({ icon, title, subtitle }) => (
              <View key={title} style={styles.featureItem}>
                <View style={styles.featureIcon}>
                  <Feather name={icon} size={17} color={transit.mint} />
                </View>
                <View style={styles.featureCopy}>
                  <Text style={styles.featureTitle}>{title}</Text>
                  <Text style={styles.featureSubtitle}>{subtitle}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <ScrollView
          testID="login-form-panel"
          style={[styles.formPanel, { flexGrow: 0, flexShrink: 0, width: width * (desktop ? 0.45 : 0.56) }]}
          contentContainerStyle={[styles.formPanelContent, { paddingHorizontal: formPadding }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.desktopFormSheet}>{formContent}</View>
        </ScrollView>
        {upcomingFeature && (
          <UpcomingFeatureModal
            visible
            title={upcomingFeatureCopy[upcomingFeature].title}
            message={upcomingFeatureCopy[upcomingFeature].message}
            icon={upcomingFeatureCopy[upcomingFeature].icon as React.ComponentProps<typeof Feather>['name']}
            onDismiss={() => setUpcomingFeature(null)}
          />
        )}
      </SafeAreaView>
    );
  }

  const heroHeight = compact ? 160 : tabletStack ? 260 : 228;
  const mobileArtWidth = Math.min(width * (tabletStack ? 0.4 : 0.68), tabletStack ? 300 : 260);

  return (
    <SafeAreaView testID="login-mobile-layout" style={styles.container}>
      <ScrollView contentContainerStyle={styles.mobileScrollContent} keyboardShouldPersistTaps="handled">
        <Masthead testID="login-mobile-hero" style={[styles.mobileHero, { height: heroHeight }]}>
          <View style={styles.mobileBrand}>
            <LoopBrand />
          </View>
          <View style={[styles.mobileBusArt, { width: mobileArtWidth }]}>
            <CityBus />
          </View>
        </Masthead>
        <View style={[styles.sheet, styles.mobileSheet, tabletStack && styles.tabletSheet, tabletStack && { maxWidth: 560 }]}>
          {formContent}
        </View>
      </ScrollView>
      {upcomingFeature && (
        <UpcomingFeatureModal
          visible
          title={upcomingFeatureCopy[upcomingFeature].title}
          message={upcomingFeatureCopy[upcomingFeature].message}
          icon={upcomingFeatureCopy[upcomingFeature].icon as React.ComponentProps<typeof Feather>['name']}
          onDismiss={() => setUpcomingFeature(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  mobileScrollContent: { flexGrow: 1 },
  mobileHero: { alignItems: 'center', justifyContent: 'space-between', paddingTop: 16, paddingBottom: 20 },
  mobileBrand: { alignSelf: 'stretch', alignItems: 'center' },
  mobileBusArt: { aspectRatio: 220 / 140 },
  sheet: { flex: 1, marginTop: -20, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  mobileSheet: { paddingHorizontal: 24, paddingTop: 26, paddingBottom: 32 },
  tabletSheet: { alignSelf: 'center', width: '100%', borderRadius: 24, marginBottom: 24 },

  desktopContainer: { flex: 1, flexDirection: 'row', backgroundColor: '#fff' },
  brandPanel: { justifyContent: 'space-between', backgroundColor: transit.night },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(189,250,120,0.12)' },
  brandMark: { color: transit.mint, fontFamily: 'Georgia', fontSize: 36, lineHeight: 40, fontWeight: '700' },
  brandName: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.8 },
  brandStory: { flex: 1, justifyContent: 'center', paddingVertical: 24 },
  desktopBusArt: { aspectRatio: 220 / 140, alignSelf: 'center', marginBottom: 22 },
  pitchTitle: { maxWidth: 520, color: '#fff', fontWeight: '800', letterSpacing: -1.2 },
  pitchDescription: { maxWidth: 470, color: '#D5E8DF', lineHeight: 24, marginTop: 12 },
  featureList: { gap: 14 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(189,250,120,0.12)' },
  featureCopy: { flex: 1 },
  featureTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  featureSubtitle: { color: '#C0D6CC', fontSize: 12, marginTop: 2 },
  formPanel: { backgroundColor: '#fff', borderLeftWidth: 1, borderLeftColor: transit.line },
  formPanelContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 36 },
  desktopFormSheet: { width: '100%', maxWidth: 460, alignSelf: 'center' },

  formContent: { width: '100%' },
  desktopFormContent: { alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: transit.ink, textAlign: 'center', marginBottom: 9 },
  desktopTitle: { fontSize: 32, textAlign: 'left', letterSpacing: -0.6 },
  subtitle: { fontSize: 15, color: '#52645E', textAlign: 'center', lineHeight: 22, marginBottom: 22, paddingHorizontal: 8 },
  desktopSubtitle: { textAlign: 'left', paddingHorizontal: 0, marginBottom: 26, lineHeight: 23 },
  primaryButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: transit.blue, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 10, backgroundColor: '#fff' },
  portalButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8E0DB', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 14, backgroundColor: '#F8FAF8' },
  expiredBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 12, padding: 12, marginBottom: 14 },
  expiredBannerText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#92400E' },
  buttonLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  primaryButtonText: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: transit.blue },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E1E8E3' },
  dividerText: { marginHorizontal: 12, color: '#66736E', fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  googleButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8E0DB', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 12, backgroundColor: '#fff' },
  googleIconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FDF2F0', alignItems: 'center', justifyContent: 'center' },
  facebookButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8E0DB', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 12, backgroundColor: '#fff' },
  facebookIconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  socialTextWrap: { flexShrink: 1 },
  googleButtonText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: transit.ink },
  comingSoon: { fontSize: 11, lineHeight: 15, color: '#64756E', marginTop: 1 },
  secondaryButton: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8E0DB', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 8, backgroundColor: '#F7FAF8' },
  secondaryButtonText: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: transit.ink },
  guestTextWrap: { flexShrink: 1 },
  guestIconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: transit.ice, alignItems: 'center', justifyContent: 'center' },
  guestSubtext: { fontSize: 12, color: '#52645E', marginTop: 2 },
  chooseLanguageText: { textAlign: 'center', fontSize: 14, color: transit.ink, fontWeight: '700', marginTop: 16, marginBottom: 10 },
  desktopLanguageTitle: { textAlign: 'left', marginTop: 18 },
  languageRow: { flexDirection: 'row', marginHorizontal: -3, marginBottom: 20 },
  languageCard: { flex: 1, minWidth: 0, minHeight: 76, marginHorizontal: 3, borderWidth: 1, borderColor: '#D8E0DB', borderRadius: 12, paddingHorizontal: 3, paddingVertical: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  languageCardSelected: { backgroundColor: transit.ice, borderColor: transit.blue },
  languageCardUpcoming: { backgroundColor: '#F8FAF8' },
  languageGlyph: { fontSize: 19, fontWeight: '700', color: '#374151', marginBottom: 3 },
  languageGlyphSelected: { color: transit.blue },
  languageLabel: { fontSize: 11, color: '#52645E', fontWeight: '600', textAlign: 'center' },
  languageLabelSelected: { color: transit.blue },
  languageComingSoon: { color: '#66766F', fontSize: 9, lineHeight: 12, marginTop: 2, textAlign: 'center' },
  trustRow: { flexDirection: 'row', backgroundColor: '#F1F7F2', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 6, marginBottom: 18 },
  trustItem: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  trustTitle: { fontSize: 11, fontWeight: '700', color: transit.ink, marginTop: 6, textAlign: 'center' },
  trustSubtitle: { fontSize: 9, color: '#52645E', marginTop: 2, textAlign: 'center' },
  footerText: { textAlign: 'center', fontSize: 12, color: '#52645E', lineHeight: 18 },
  footerLink: { color: transit.blue, fontWeight: '700', textDecorationLine: 'underline' },
  actionHovered: { opacity: 0.96 },
  actionFocused: { borderWidth: 2, borderColor: transit.blue },
  actionPressed: { opacity: 0.84 },
});
