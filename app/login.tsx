import { useTransitLayout, Masthead, transit, CityBus } from '@/components/transit';
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const LANGUAGES = [
  { code: 'en', label: 'English', native: 'A' },
  { code: 'ta', label: 'தமிழ்', native: 'அ' },
  { code: 'hi', label: 'हिंदी', native: 'हि' },
  { code: 'te', label: 'తెలుగు', native: 'తె' },
];

export default function LoopOnboarding() {
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const router = useRouter();
  const { compact } = useTransitLayout();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <Masthead style={{ height: compact ? 110 : 210, alignItems: 'center', paddingBottom: 22 }}>
          <View style={{ width: 260, flex: 1 }}><CityBus /></View>
        </Masthead>
        <View style={[styles.sheet, styles.scrollContent]}>
          <Text style={styles.title}>Welcome to Loop</Text>
          <Text style={styles.subtitle}>
            Track live buses, get real-time updates and travel smarter every day.
          </Text>

          <TouchableOpacity style={styles.primaryButton} activeOpacity={0.8} onPress={() => router.push('/phone')}>
            <View style={styles.buttonLeft}>
              <Feather name="smartphone" size={20} color={transit.blue} />
              <Text style={styles.primaryButtonText}>Continue with phone</Text>
            </View>
            <Feather name="chevron-right" size={20} color={transit.blue} />
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity style={styles.googleButton} activeOpacity={0.8} onPress={() => router.replace('/home')}>
            <View style={styles.buttonLeft}>
              <View style={styles.googleIconCircle}>
                <Ionicons name="logo-google" size={18} color="#EA4335" />
              </View>
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} activeOpacity={0.8} onPress={() => router.replace({ pathname: '/home', params: { guest: 'true' } })}>
            <View style={styles.buttonLeft}>
              <View style={styles.guestIconCircle}>
                <Feather name="user" size={16} color={transit.blue} />
              </View>
              <View>
                <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
                <Text style={styles.guestSubtext}>Explore without login</Text>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <Text style={styles.chooseLanguageText}>Choose Language</Text>
          <View style={styles.languageRow}>
            {LANGUAGES.map((lang) => {
              const isSelected = selectedLanguage === lang.code;
              return (
                <TouchableOpacity
                  key={lang.code}
                  style={[styles.languageCard, isSelected && styles.languageCardSelected]}
                  onPress={() => setSelectedLanguage(lang.code)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.languageGlyph, isSelected && styles.languageGlyphSelected]}>
                    {lang.native}
                  </Text>
                  <Text style={[styles.languageLabel, isSelected && styles.languageLabelSelected]}>
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.trustRow}>
            <View style={styles.trustItem}>
              <Feather name="shield" size={22} color={transit.blue} />
              <Text style={styles.trustTitle}>Safe & Secure</Text>
              <Text style={styles.trustSubtitle}>Your data is protected</Text>
            </View>
            <View style={styles.trustItem}>
              <Feather name="clock" size={22} color={transit.blue} />
              <Text style={styles.trustTitle}>Real-Time Updates</Text>
              <Text style={styles.trustSubtitle}>Every 5 seconds</Text>
            </View>
            <View style={styles.trustItem}>
              <Feather name="users" size={22} color={transit.blue} />
              <Text style={styles.trustTitle}>For Everyone</Text>
              <Text style={styles.trustSubtitle}>No login required</Text>
            </View>
          </View>

          <Text style={styles.footerText}>
            By continuing, you agree to our{' '}
            <Text style={styles.footerLink}>Terms of Service</Text> and{' '}
            <Text style={styles.footerLink}>Privacy Policy</Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.night },
  sheet: { flex: 1, marginTop: -22, backgroundColor: 'white', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  scrollContent: { paddingHorizontal: 24, paddingTop: 26, paddingBottom: 32 },
  dragHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 26, fontWeight: '800', color: transit.ink, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 15, color: '#6B7280', textAlign: 'center', lineHeight: 22, marginBottom: 24, paddingHorizontal: 8 },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: transit.blue, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 18 },
  buttonLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  primaryButtonText: { fontSize: 15, fontWeight: '700', color: transit.blue, flexShrink: 1 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E5E7EB' },
  dividerText: { marginHorizontal: 12, color: '#9CA3AF', fontSize: 13, fontWeight: '600' },
  googleButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, marginBottom: 14, backgroundColor: '#fff', elevation: 2, shadowColor: '#EA4335', shadowOpacity: 0.08, shadowRadius: 8 },
  googleIconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  googleButtonText: { fontSize: 15, fontWeight: '700', color: '#111827', flexShrink: 1 },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, marginBottom: 14, backgroundColor: '#F9FAFB' },
  secondaryButtonText: { fontSize: 15, fontWeight: '700', color: '#111827', flexShrink: 1 },
  guestIconCircle: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#DCECEF', alignItems: 'center', justifyContent: 'center' },
  guestSubtext: { fontSize: 12, color: '#9CA3AF', flexShrink: 1, marginTop: 2 },
  chooseLanguageText: { textAlign: 'center', fontSize: 15, color: transit.ink, fontWeight: '600', marginTop: 16, marginBottom: 14 },
  languageRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  languageCard: { flex: 1, marginHorizontal: 4, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  languageCardSelected: { backgroundColor: transit.ice, borderColor: transit.blue },
  languageGlyph: { fontSize: 20, fontWeight: '700', color: '#374151', marginBottom: 6 },
  languageGlyphSelected: { color: transit.blue },
  languageLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  languageLabelSelected: { color: transit.blue },
  trustRow: { flexDirection: 'row', backgroundColor: transit.ice, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 10, marginBottom: 20 },
  trustItem: { flex: 1, alignItems: 'center' },
  trustTitle: { fontSize: 12, fontWeight: '700', color: '#111827', marginTop: 6, textAlign: 'center' },
  trustSubtitle: { fontSize: 10, color: '#6B7280', marginTop: 2, textAlign: 'center' },
  footerText: { textAlign: 'center', fontSize: 12, color: '#9CA3AF', lineHeight: 18 },
  footerLink: { color: transit.blue, fontWeight: '600' },
});
