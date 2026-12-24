import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Masthead, transit } from '@/components/transit';
import { LocalizedText as Text, useTranslation } from '@/utils/i18n';
import { hydrateSession, sessionStore, type AdminOverviewPayload } from '@/utils/session';

export default function AdminOverviewScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    setErrorMsg(null);
    const res = await sessionStore.fetchAdminOverview();
    if (res.ok) {
      setOverview(res.data);
    } else {
      setErrorMsg(res.message);
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await hydrateSession();
      if (!active) return;
      if (!session.isAuthenticated || !session.user?.roles.includes('ADMIN')) {
        router.replace('/login');
        return;
      }
      await loadOverview();
      if (active) setLoading(false);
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
        <Text style={styles.loadingText}>Loading platform overview...</Text>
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
              <Text style={styles.badge}>ADMIN CONSOLE</Text>
              <Text style={styles.heroTitle}>Platform Overview</Text>
              <Text style={styles.heroSub}>Authenticated administrator summary</Text>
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

          {overview ? (
            <View style={styles.metricsGrid}>
              {[
                { label: 'Total Users', value: overview.totalUsers },
                { label: 'Active Users', value: overview.activeUsers },
                { label: 'Total Agencies', value: overview.totalAgencies },
                { label: 'Pending Agencies', value: overview.pendingAgencies },
                { label: 'Approved Agencies', value: overview.approvedAgencies },
                { label: 'Pending Requests', value: overview.pendingApprovalRequests },
              ].map((stat) => (
                <View key={stat.label} style={styles.metricCard}>
                  <Text style={styles.metricValue}>{stat.value}</Text>
                  <Text style={styles.metricLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <Ionicons name="shield-checkmark-outline" size={20} color={transit.blue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>Phase 2 Security Active</Text>
              <Text style={styles.infoBody}>
                Agency approval workflows, fleet verification, and audit actions unlock in Phase 3.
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
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metricCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: transit.line,
  },
  metricValue: { fontSize: 26, fontWeight: '800', color: transit.night },
  metricLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 4 },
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
