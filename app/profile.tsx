import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Masthead, transit } from '@/components/transit';
import { LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore } from '@/utils/session';

const GENDERS = ['UNSPECIFIED', 'FEMALE', 'MALE', 'OTHER'] as const;

export default function ProfileScreen() {
  const router = useRouter();
  const { language, setLanguage, t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState(sessionStore.getSession());
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<(typeof GENDERS)[number]>('UNSPECIFIED');
  const [prefLang, setPrefLang] = useState<'en' | 'ta'>(language);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const s = await hydrateSession();
      if (!active) return;
      setSession(s);
      if (s.isAuthenticated) {
        const res = await sessionStore.fetchProfile();
        if (!active) return;
        const user = res.ok ? res.data : s.user;
        if (user) {
          setFullName(user.fullName);
          if (GENDERS.includes(user.gender as (typeof GENDERS)[number])) {
            setGender(user.gender as (typeof GENDERS)[number]);
          }
          const lang = user.preferredLanguage === 'ta' ? 'ta' : 'en';
          setPrefLang(lang);
          setLanguage(lang);
        }
      }
      setLoading(false);
    })();
    return sessionStore.subscribe(() => setSession(sessionStore.getSession()));
  }, [setLanguage]);

  const handleSave = async () => {
    if (!fullName.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await sessionStore.updateProfile({
        fullName: fullName.trim(),
        gender,
        preferredLanguage: prefLang,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setLanguage(prefLang);
      setStatusMsg(t('Profile preferences saved.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await sessionStore.logout();
    router.replace('/login');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={transit.blue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Masthead style={styles.hero}>
          <View style={styles.heroRow}>
            <Pressable style={styles.backBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('Go back')}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>{session.isAuthenticated ? session.user?.fullName || 'My Profile' : 'Guest Session'}</Text>
              <Text style={styles.heroSub}>
                {session.isAuthenticated
                  ? session.user?.email || session.user?.phone || 'Verified Loop account'
                  : 'Sign in to sync your profile across devices'}
              </Text>
            </View>
          </View>
        </Masthead>

        <View style={styles.body}>
          {!session.isAuthenticated ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>You are exploring as a guest</Text>
              <Text style={styles.cardBody}>
                Local bus browsing, demo wallet tests, and trip previews remain available. Sign in with Phone OTP or Password to manage your account.
              </Text>
              <Pressable style={styles.primaryBtn} onPress={() => router.push('/login')}>
                <LinearGradient colors={transit.action} style={styles.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={styles.primaryText}>Login / Sign Up</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}
                {statusMsg ? (
                  <View style={styles.okBox}>
                    <Text style={styles.okText}>{statusMsg}</Text>
                  </View>
                ) : null}

                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter your name"
                />

                <Text style={styles.label}>Gender</Text>
                <View style={styles.pillRow}>
                  {GENDERS.map((g) => {
                    const active = gender === g;
                    return (
                      <Pressable
                        key={g}
                        onPress={() => setGender(g)}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                      >
                        <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{g}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Preferred Language</Text>
                <View style={styles.pillRow}>
                  {(['en', 'ta'] as const).map((code) => {
                    const active = prefLang === code;
                    return (
                      <Pressable
                        key={code}
                        onPress={() => setPrefLang(code)}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                      >
                        <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                          {code === 'en' ? 'English' : 'தமிழ்'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  style={[styles.primaryBtn, saving && { opacity: 0.65 }]}
                  disabled={saving}
                  onPress={() => {
                    void handleSave();
                  }}
                >
                  <LinearGradient colors={transit.action} style={styles.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.primaryText}>Save Profile</Text>}
                  </LinearGradient>
                </Pressable>
              </View>

              {sessionStore.hasRole('AGENCY') && (
                <Pressable style={styles.roleLinkBtn} onPress={() => router.push('/agency')}>
                  <Ionicons name="business-outline" size={18} color={transit.blue} />
                  <Text style={styles.roleLinkText}>Open Agency Workspace</Text>
                  <Ionicons name="chevron-forward" size={18} color={transit.blue} />
                </Pressable>
              )}

              {sessionStore.hasRole('ADMIN') && (
                <Pressable style={styles.roleLinkBtn} onPress={() => router.push('/admin')}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={transit.blue} />
                  <Text style={styles.roleLinkText}>Open Admin Console</Text>
                  <Ionicons name="chevron-forward" size={18} color={transit.blue} />
                </Pressable>
              )}

              <Pressable style={styles.logoutBtn} onPress={() => { void handleLogout(); }}>
                <Feather name="log-out" size={16} color="#B91C1C" />
                <Text style={styles.logoutText}>Sign Out</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  center: { alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 32 },
  hero: { padding: 18, paddingBottom: 30 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 2 },
  body: { padding: 18, marginTop: -12, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: transit.line },
  cardTitle: { fontSize: 18, fontWeight: '800', color: transit.ink, marginBottom: 8 },
  cardBody: { fontSize: 14, lineHeight: 20, color: '#475569', marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: transit.ink,
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  choicePillActive: { borderColor: transit.blue, backgroundColor: transit.ice },
  choiceText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  choiceTextActive: { color: transit.blue },
  primaryBtn: { borderRadius: 14, overflow: 'hidden' },
  primaryGrad: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 10, marginBottom: 12 },
  errorText: { fontSize: 13, fontWeight: '600', color: '#B91C1C' },
  okBox: { backgroundColor: '#ECFDF5', borderRadius: 10, padding: 10, marginBottom: 12 },
  okText: { fontSize: 13, fontWeight: '600', color: '#047857' },
  roleLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: transit.ice,
    borderWidth: 1,
    borderColor: '#CBE3E7',
    borderRadius: 14,
    padding: 14,
  },
  roleLinkText: { flex: 1, fontSize: 14, fontWeight: '700', color: transit.blue },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 14,
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
});
