import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Masthead, transit } from '@/components/transit';
import { LocalizedText as Text, useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore, type AgencySummary } from '@/utils/session';

export default function AgencyWorkspaceScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [agency, setAgency] = useState<AgencySummary | null>(sessionStore.getSession().agency ?? null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await hydrateSession();
      if (!active) return;
      if (!session.isAuthenticated || !session.user?.roles.includes('AGENCY')) {
        router.replace('/login');
        return;
      }
      const res = await sessionStore.fetchMyAgency();
      if (!active) return;
      if (res.ok) {
        setAgency(res.data);
      } else {
        setErrorMsg(res.message);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    await sessionStore.logout();
    router.replace('/login');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={transit.blue} />
        <Text style={styles.loadingText}>Loading agency workspace...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={transit.night} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Masthead style={styles.hero}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.badge}>AGENCY ACCOUNT</Text>
              <Text style={styles.heroTitle}>{agency?.name ?? 'Travel Agency'}</Text>
              <Text style={styles.heroSub}>{agency?.city ?? 'Coimbatore'}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Open profile')}
              style={styles.iconBtn}
              onPress={() => router.push('/profile')}
            >
              <Feather name="user" size={18} color="#fff" />
            </Pressable>
          </View>
        </Masthead>

        <View style={styles.body}>
          {errorMsg ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={18} color="#B91C1C" />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {agency ? (
            <View style={styles.card}>
              <View style={styles.statusRow}>
                <Text style={styles.cardHeading}>Verification Status</Text>
                <View style={[styles.statusPill, agency.approvalStatus === 'APPROVED' && styles.statusPillApproved]}>
                  <Text style={styles.statusPillText}>{agency.approvalStatus}</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Registration No</Text>
                <Text style={styles.metaVal}>{agency.registrationNumber}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Member Role</Text>
                <Text style={styles.metaVal}>{agency.memberRole}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Contact Email</Text>
                <Text style={styles.metaVal}>{agency.contactEmail}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Contact Phone</Text>
                <Text style={styles.metaVal}>{agency.contactPhone}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Female-Adjacent Policy</Text>
                <Text style={styles.metaVal}>{agency.femaleAdjacentPolicyEnabled ? 'Enabled' : 'Disabled'}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <Ionicons name="construct-outline" size={20} color={transit.blue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>Phase 2 Account Ready</Text>
              <Text style={styles.infoBody}>
                Fleet, driver management, route creation, and schedule publishing arrive in Phase 3 once platform admin review is connected.
              </Text>
            </View>
          </View>

          <Pressable style={styles.logoutBtn} onPress={() => { void handleLogout(); }}>
            <Feather name="log-out" size={16} color="#B91C1C" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.paper },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 12, fontSize: 14, color: '#475569', fontWeight: '600' },
  scrollContent: { paddingBottom: 32 },
  hero: { padding: 22, paddingBottom: 34 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  badge: { fontSize: 11, fontWeight: '800', color: transit.mint, letterSpacing: 1 },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 4 },
  heroSub: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 18, marginTop: -14, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: transit.line },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: transit.ink },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#FEF3C7' },
  statusPillApproved: { backgroundColor: '#DCFCE7' },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#92400E' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 12,
  },
  metaLabel: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  metaVal: { fontSize: 13, color: transit.ink, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  infoCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: transit.ice,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#CBE3E7',
  },
  infoTitle: { fontSize: 14, fontWeight: '800', color: transit.ink, marginBottom: 4 },
  infoBody: { fontSize: 13, lineHeight: 19, color: '#334155' },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { flex: 1, fontSize: 13, color: '#B91C1C', fontWeight: '600' },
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
