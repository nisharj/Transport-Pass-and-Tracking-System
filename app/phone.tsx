import { useTransitLayout, Masthead, transit } from '@/components/transit';
import React, { useState } from 'react';
import { ActivityIndicator, View, TouchableOpacity, StyleSheet, StatusBar, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '../utils/i18n';
import { UpcomingFeatureModal } from '../components/upcoming-feature-modal';
import { featureAvailability, upcomingFeatureCopy } from '../utils/feature-availability';
import { sessionStore } from '../utils/session';


export default function PhoneScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { compact } = useTransitLayout();
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [upcomingFeature, setUpcomingFeature] = useState<'google' | 'facebook' | null>(null);
  const isValid = phone.length === 10;

  const handleSendOtp = async () => {
    if (!isValid || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await sessionStore.requestPhoneOtp(phone);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      router.push({
        pathname: '/otp',
        params: {
          phone,
          cooldown: String(res.data.resendCooldownSeconds ?? 30),
          devHint: res.data.devOtpHint ?? '',
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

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
            <Feather name="smartphone" size={32} color="#fff" />
          </View>
          <Text style={styles.heroTitle}>Enter Mobile Number</Text>
          <Text style={styles.heroSub}>We&apos;ll send a 6-digit OTP to verify your number</Text>
        </View>


      </Masthead>

      <View style={styles.card}>
        <Text style={styles.label}>Mobile Number</Text>
        <View style={styles.inputRow}>
          <View style={styles.countryCode}>
            <Text style={styles.flag}>🇮🇳</Text>
            <Text style={styles.countryText}>+91</Text>
            <Feather name="chevron-down" size={14} color="#64748B" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="10 digits"
            placeholderTextColor={transit.muted}
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={value => setPhone(value.replace(/\D/g, ''))}
          />
          {isValid && (
            <View style={styles.validIcon}>
              <Ionicons name="checkmark-circle" size={22} color="#10B981" />
            </View>
          )}
        </View>

        <Text style={styles.hint}>
          <Ionicons name="shield-checkmark-outline" size={12} color={transit.blue} /> Your number is safe and never shared
        </Text>

        {errorMsg && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color="#B91C1C" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, (!isValid || submitting) && styles.buttonDisabled]}
          activeOpacity={0.85}
          disabled={!isValid || submitting}
          onPress={() => {
            void handleSendOtp();
          }}
        >
          <LinearGradient
            colors={isValid && !submitting ? transit.action : ["#BDD5D9", "#BDD5D9"]}
            style={styles.buttonGrad}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={styles.buttonText}>Send OTP</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or login with</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.altRow}>
          {[
            { icon: "logo-google", label: "Google", color: "#EA4335", bg: "#FEF2F2", feature: "google" as const },
            { icon: "logo-facebook", label: "Facebook", color: "#1877F2", bg: "#EFF6FF", feature: "facebook" as const },
          ].map(a => (
            <TouchableOpacity
              key={a.label}
              accessibilityRole="button"
              accessibilityLabel={t(`${a.label} sign-in, coming soon`)}
              style={[styles.altBtn, { backgroundColor: a.bg, borderColor: a.color + "30" }]}
              onPress={() => {
                if (!featureAvailability.authentication[a.feature]) setUpcomingFeature(a.feature);
              }}
            >
              <View style={styles.altBtnIcon}>
                <Ionicons name={a.icon as any} size={19} color={a.color} />
              </View>
              <View style={styles.altBtnCopy}>
                <Text style={[styles.altBtnText, { color: a.color }]}>{a.label}</Text>
                <Text style={styles.altBtnSoon}>Coming soon</Text>
              </View>
            </TouchableOpacity>
          ))}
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
  container: { flex: 1, backgroundColor: transit.paper },

  hero: { paddingBottom: 50 },
  backBtn: { margin: 16, width: 44, height: 44, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  heroContent: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16 },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 14, textAlign: 'center', lineHeight: 20 },

  card: { marginHorizontal: 20, marginTop: -28, backgroundColor: '#fff', borderRadius: 20, padding: 16, elevation: 5, shadowColor: transit.night, shadowOpacity: 0.07, shadowRadius: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#5D7081', marginBottom: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 16, overflow: 'hidden', marginBottom: 12, backgroundColor: '#F5F8F9' },
  countryCode: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 16, borderRightWidth: 1, borderRightColor: '#E2E8F0', backgroundColor: '#fff' },
  flag: { fontSize: 18 },
  countryText: { fontSize: 15, fontWeight: '700', color: transit.ink },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 16, fontSize: 17, fontWeight: '600', color: transit.ink },
  validIcon: { paddingRight: 14 },
  hint: { fontSize: 12, color: '#64748B', marginBottom: 16 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 12, padding: 12, marginBottom: 16 },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C', fontWeight: '600' },

  button: { borderRadius: 16, overflow: 'hidden', marginBottom: 20 },
  buttonDisabled: { opacity: 0.7 },
  buttonGrad: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E5E7EB' },
  dividerText: { marginHorizontal: 12, color: transit.muted, fontSize: 12, fontWeight: '600' },

  altRow: { flexDirection: 'row', gap: 10 },
  altBtn: { flex: 1, minWidth: 0, minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  altBtnIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  altBtnCopy: { flex: 1, minWidth: 0 },
  altBtnText: { fontSize: 13, fontWeight: '700' },
  altBtnSoon: { fontSize: 10, color: '#52645E', marginTop: 1 },
});
