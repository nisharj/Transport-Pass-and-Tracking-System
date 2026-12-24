import { useTransitLayout, Masthead, transit } from '@/components/transit';
import React, { useState, useRef, useEffect } from 'react';
import { ActivityIndicator, View, TouchableOpacity, StyleSheet, StatusBar, ScrollView } from 'react-native';
import type { TextInput as NativeTextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LocalizedAlert as Alert, LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '../utils/i18n';
import { sessionStore } from '../utils/session';


export default function OtpScreen() {
  const router = useRouter();
  const { language, t } = useTranslation();
  const { compact } = useTransitLayout();
  const { phone, cooldown, devHint } = useLocalSearchParams<{
    phone?: string;
    cooldown?: string;
    devHint?: string;
  }>();
  const initialCooldown = Math.max(5, Number(cooldown) || 30);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputs = useRef<(NativeTextInput | null)[]>([]);
  const [countdown, setCountdown] = useState(initialCooldown);
  const [activeDevHint, setActiveDevHint] = useState(typeof devHint === 'string' ? devHint : '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startInterval = () => {
    clearInterval(timerRef.current!);
    timerRef.current = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(timerRef.current!); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  const startTimer = (seconds = initialCooldown) => {
    setCountdown(seconds);
    startInterval();
  };

  useEffect(() => {
    startInterval();
    return () => clearInterval(timerRef.current!);
  }, []);

  const handleChange = (val: string, idx: number) => {
    const cleaned = val.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[idx] = cleaned;
    setOtp(next);
    if (errorMsg) setErrorMsg(null);
    if (cleaned && idx < 5) inputs.current[idx + 1]?.focus();
  };

  const handleKeyPress = (e: any, idx: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[idx] && idx > 0)
      inputs.current[idx - 1]?.focus();
  };

  const resend = async () => {
    if (submitting) return;
    setErrorMsg(null);
    const phoneStr = String(phone ?? '').trim();
    const res = await sessionStore.requestPhoneOtp(phoneStr);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setOtp(['', '', '', '', '', '']);
    inputs.current[0]?.focus();
    setActiveDevHint(res.data.devOtpHint ?? '');
    startTimer(res.data.resendCooldownSeconds ?? 30);
    Alert.alert('OTP Sent', `${t('A new code was sent to')} +91 ${phoneStr}`);
  };

  const verifyOtp = async () => {
    if (!isComplete || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await sessionStore.verifyPhoneOtp({
        phone: String(phone ?? ''),
        otp: otp.join(''),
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

  const isComplete = otp.every(d => d !== '');

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 28 }}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />

      <Masthead style={styles.hero}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>

        <View style={styles.heroContent}>
          <View style={[styles.iconCircle, compact && { display: 'none' }]}>
            <Ionicons name="shield-checkmark" size={32} color="#fff" />
          </View>
          <Text style={styles.heroTitle}>Verify Your Number</Text>
          <Text style={styles.heroSub}>Enter the 6-digit code sent to</Text>
          <Text style={styles.phoneText}>+91 {phone}</Text>
        </View>


      </Masthead>

      <View style={styles.card}>
        <Text style={styles.label}>Enter OTP</Text>

        <View style={styles.otpRow}>
          {otp.map((digit, idx) => (
            <TextInput
              key={idx}
              ref={r => { inputs.current[idx] = r; }}
              style={[styles.otpBox, digit && styles.otpBoxFilled]}
              maxLength={1}
              keyboardType="number-pad"
              value={digit}
              onChangeText={val => handleChange(val, idx)}
              onKeyPress={e => handleKeyPress(e, idx)}
            />
          ))}
        </View>

        {activeDevHint ? (
          <View style={styles.devHintBox}>
            <Ionicons name="code-slash-outline" size={16} color={transit.blue} />
            <Text style={styles.devHintText}>{t('Development OTP')}: {activeDevHint}</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color="#B91C1C" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.timerRow}>
          <Ionicons name="time-outline" size={14} color={transit.muted} />
          {countdown > 0 ? (
            <Text style={styles.timerText}>Resend OTP in <Text style={styles.timerCount}>{countdown}s</Text></Text>
          ) : (
            <TouchableOpacity onPress={() => { void resend(); }}>
              <Text style={styles.resendLink}>Resend OTP</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.button, (!isComplete || submitting) && styles.buttonDisabled]}
          activeOpacity={0.85}
          disabled={!isComplete || submitting}
          onPress={() => {
            void verifyOtp();
          }}
        >
          <LinearGradient
            colors={isComplete && !submitting ? transit.action : ["#BDD5D9", "#BDD5D9"]}
            style={styles.buttonGrad}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="shield-checkmark-outline" size={20} color="#fff" />
                <Text style={styles.buttonText}>Verify & Continue</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.secureRow}>
          <Ionicons name="lock-closed-outline" size={13} color={transit.muted} />
          <Text style={styles.secureText}>Secured with 256-bit encryption</Text>
        </View>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },

  hero: { paddingBottom: 50 },
  backBtn: { margin: 16, width: 44, height: 44, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  heroContent: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16 },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 8 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
  phoneText: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 4 },

  card: { marginHorizontal: 20, marginTop: -28, backgroundColor: '#fff', borderRadius: 20, padding: 16, elevation: 5, shadowColor: transit.night, shadowOpacity: 0.07, shadowRadius: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#5D7081', marginBottom: 16 },

  otpRow: { gap: 7, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  otpBox: {
    flex: 1, minWidth: 0,
    height: 58, borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 14,
    textAlign: 'center', fontSize: 24, fontWeight: '800', color: transit.ink,
    backgroundColor: '#F5F8F9',
  },
  otpBoxFilled: { borderColor: transit.blue, backgroundColor: transit.ice, color: transit.blue },

  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  timerText: { fontSize: 13, color: '#64748B' },
  timerCount: { color: transit.blue, fontWeight: '700' },
  resendLink: { fontSize: 13, color: transit.blue, fontWeight: '700' },
  devHintBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: transit.ice, borderWidth: 1, borderColor: '#B8DDE2', borderRadius: 12, padding: 10, marginBottom: 14 },
  devHintText: { fontSize: 13, fontWeight: '700', color: transit.blue },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 12, padding: 10, marginBottom: 14 },
  errorText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#B91C1C' },

  button: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  buttonDisabled: { opacity: 0.7 },
  buttonGrad: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secureText: { fontSize: 12, color: transit.muted },
});
