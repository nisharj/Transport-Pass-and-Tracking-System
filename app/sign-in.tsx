import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Masthead, transit, useTransitLayout } from '@/components/transit';
import { LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '@/utils/i18n';
import { sessionStore } from '@/utils/session';

type AuthMode = 'login' | 'register' | 'agency';

export default function SignInScreen() {
  const router = useRouter();
  const { language, t } = useTranslation();
  const { compact } = useTransitLayout();

  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Password login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Passenger registration
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Agency registration
  const [agencyName, setAgencyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [city, setCity] = useState('Coimbatore');
  const [femaleAdjacentPolicyEnabled, setFemaleAdjacentPolicyEnabled] = useState(false);

  const session = sessionStore.getSession();

  const handleLogin = async () => {
    if (!identifier.trim() || !password || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await sessionStore.loginWithPassword({
        identifier: identifier.trim(),
        password,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.replace(sessionStore.getPrimaryRoute());
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterPassenger = async () => {
    if (!fullName.trim() || (!email.trim() && !phone.trim()) || password.length < 8 || submitting) {
      setErrorMsg(t('Enter your full name, email or mobile number, and an 8+ character password.'));
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await sessionStore.registerPassenger({
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
        preferredLanguage: language,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.replace(sessionStore.getPrimaryRoute());
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterAgency = async () => {
    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !agencyName.trim() ||
      !registrationNumber.trim() ||
      password.length < 8 ||
      submitting
    ) {
      setErrorMsg(t('Complete all owner, agency, and registration fields with an 8+ character password.'));
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await sessionStore.registerAgency({
        ownerFullName: fullName.trim(),
        ownerEmail: email.trim(),
        ownerPhone: phone.trim(),
        password,
        agencyName: agencyName.trim(),
        registrationNumber: registrationNumber.trim(),
        city: city.trim() || 'Coimbatore',
        preferredLanguage: language,
        femaleAdjacentPolicyEnabled,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.replace('/agency');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <Masthead style={styles.hero}>
          <Pressable style={styles.backBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('Go back')}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View style={styles.heroContent}>
            {!compact && (
              <View style={styles.iconCircle}>
                <Feather name="lock" size={28} color="#fff" />
              </View>
            )}
            <Text style={styles.heroTitle}>Loop Account Portal</Text>
            <Text style={styles.heroSub}>Sign in with password, register a passenger account, or register a travel agency</Text>
          </View>
        </Masthead>

        <View style={styles.card}>
          {session.sessionExpiredReason ? (
            <View style={styles.warnBox}>
              <Ionicons name="time-outline" size={16} color="#92400E" />
              <Text style={styles.warnText}>{session.sessionExpiredReason}</Text>
            </View>
          ) : null}

          <View style={styles.tabsRow} accessibilityRole="tablist">
            {([
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Passenger' },
              { id: 'agency', label: 'Agency' },
            ] as const).map((tab) => {
              const active = mode === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => switchMode(tab.id)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color="#B91C1C" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {mode === 'login' && (
            <View>
              <Text style={styles.label}>Email or Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="name@example.com or 9876543210"
                placeholderTextColor={transit.muted}
                autoCapitalize="none"
                value={identifier}
                onChangeText={setIdentifier}
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor={transit.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              <Pressable
                style={[styles.submitBtn, (!identifier.trim() || !password || submitting) && styles.disabled]}
                disabled={!identifier.trim() || !password || submitting}
                onPress={() => {
                  void handleLogin();
                }}
              >
                <LinearGradient colors={transit.action} style={styles.submitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Sign In</Text>
                      <Ionicons name="arrow-forward" size={18} color="#fff" />
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {mode === 'register' && (
            <View>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Aarav Kumar"
                placeholderTextColor={transit.muted}
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="aarav@example.com"
                placeholderTextColor={transit.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543210"
                placeholderTextColor={transit.muted}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.label}>Password (min 8 characters)</Text>
              <TextInput
                style={styles.input}
                placeholder="Create a strong password"
                placeholderTextColor={transit.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              <Pressable
                style={[styles.submitBtn, submitting && styles.disabled]}
                disabled={submitting}
                onPress={() => {
                  void handleRegisterPassenger();
                }}
              >
                <LinearGradient colors={transit.action} style={styles.submitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Create Passenger Account</Text>
                      <Ionicons name="arrow-forward" size={18} color="#fff" />
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {mode === 'agency' && (
            <View>
              <Text style={styles.sectionNote}>
                New travel agencies start in PENDING verification until approved by a Loop platform administrator.
              </Text>

              <Text style={styles.label}>Owner Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Karthik Raja"
                placeholderTextColor={transit.muted}
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={styles.label}>Owner Email</Text>
              <TextInput
                style={styles.input}
                placeholder="ops@agency.in"
                placeholderTextColor={transit.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>Owner Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543211"
                placeholderTextColor={transit.muted}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.label}>Agency Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Nilgiri Travels"
                placeholderTextColor={transit.muted}
                value={agencyName}
                onChangeText={setAgencyName}
              />

              <Text style={styles.label}>Registration Number</Text>
              <TextInput
                style={styles.input}
                placeholder="TN-38-AG-2026-001"
                placeholderTextColor={transit.muted}
                autoCapitalize="characters"
                value={registrationNumber}
                onChangeText={setRegistrationNumber}
              />

              <Text style={styles.label}>Operating City</Text>
              <TextInput
                style={styles.input}
                placeholder="Coimbatore"
                placeholderTextColor={transit.muted}
                value={city}
                onChangeText={setCity}
              />

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Enable Female-Adjacent Seat Policy</Text>
                  <Text style={styles.switchSub}>Operator seat policy option (configurable later)</Text>
                </View>
                <Switch
                  value={femaleAdjacentPolicyEnabled}
                  onValueChange={setFemaleAdjacentPolicyEnabled}
                  trackColor={{ false: '#CBD5E1', true: transit.blue }}
                />
              </View>

              <Text style={styles.label}>Password (min 8 characters)</Text>
              <TextInput
                style={styles.input}
                placeholder="Create operator password"
                placeholderTextColor={transit.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              <Pressable
                style={[styles.submitBtn, submitting && styles.disabled]}
                disabled={submitting}
                onPress={() => {
                  void handleRegisterAgency();
                }}
              >
                <LinearGradient colors={[transit.night, '#17494D']} style={styles.submitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Register Travel Agency</Text>
                      <Ionicons name="business-outline" size={18} color="#fff" />
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  hero: { paddingBottom: 46 },
  backBtn: {
    margin: 16,
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 14 },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { color: '#fff', fontSize: 23, fontWeight: '800', marginBottom: 6, textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  card: {
    marginHorizontal: 20,
    marginTop: -24,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    elevation: 5,
    shadowColor: transit.night,
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  tabsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D8E0DB',
    alignItems: 'center',
    backgroundColor: '#F8FAF8',
  },
  tabPillActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  tabText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: transit.blue },
  sectionNote: {
    fontSize: 12,
    lineHeight: 18,
    color: '#475569',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: transit.ink,
    backgroundColor: '#F8FAFC',
    marginBottom: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: transit.ink },
  switchSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  submitBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  submitGrad: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#B91C1C' },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  warnText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#92400E' },
});
