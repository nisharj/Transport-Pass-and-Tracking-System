import React, { useCallback, useEffect, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { StatusBadge } from '@/components/portals/StatusBadge';
import { Masthead, transit } from '@/components/transit';
import { LocalizedText as Text, LocalizedTextInput as TextInput, useTranslation } from '@/utils/i18n';
import {
  adminOpsApi,
  type AdminAgencyRecord,
  type AdminAuditLogRecord,
  type AdminUserRecord,
  type AgencyBookingRecord,
  type AgencyTripRecord,
  type ApprovalEntityType,
  type ApprovalRequestRecord,
  type RouteRecord,
  type VehicleRecord,
} from '@/utils/operationsApi';
import { hydrateSession, sessionStore, type AdminOverviewPayload } from '@/utils/session';

type AdminTab = 'approvals' | 'fleet' | 'operations' | 'audit';

export default function AdminOverviewScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<AdminTab>('approvals');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [agencies, setAgencies] = useState<AdminAgencyRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [routes, setRoutes] = useState<RouteRecord[]>([]);
  const [trips, setTrips] = useState<AgencyTripRecord[]>([]);
  const [bookings, setBookings] = useState<AgencyBookingRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);

  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [reasonByTarget, setReasonByTarget] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setErrorMsg(null);
    const [ovRes, appRes, agRes, vehRes, rtRes, trRes, bkRes, usRes, logRes] = await Promise.all([
      sessionStore.fetchAdminOverview(),
      adminOpsApi.listApprovals(statusFilter, typeFilter),
      adminOpsApi.listAgencies(),
      adminOpsApi.listVehicles(),
      adminOpsApi.listRoutes(),
      adminOpsApi.listTrips(),
      adminOpsApi.listBookings(),
      adminOpsApi.listUsers(),
      adminOpsApi.listAuditLogs(),
    ]);

    if (ovRes.ok) setOverview(ovRes.data);
    else setErrorMsg(ovRes.message);

    if (appRes.ok) setApprovals(appRes.data);
    if (agRes.ok) setAgencies(agRes.data);
    if (vehRes.ok) setVehicles(vehRes.data);
    if (rtRes.ok) setRoutes(rtRes.data);
    if (trRes.ok) setTrips(trRes.data);
    if (bkRes.ok) setBookings(bkRes.data);
    if (usRes.ok) setUsers(usRes.data);
    if (logRes.ok) setAuditLogs(logRes.data);
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await hydrateSession();
      if (!active) return;
      if (!session.isAuthenticated || !session.user?.roles.includes('ADMIN')) {
        router.replace('/login');
        return;
      }
      await loadAll();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadAll, router]);

  const handleDecision = async (approvalId: string, action: 'approve' | 'reject' | 'corrections') => {
    const reason = (reasonByTarget[approvalId] ?? '').trim();
    if ((action === 'reject' || action === 'corrections') && !reason) {
      setErrorMsg('Please enter feedback or a reason before rejecting or requesting corrections.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res =
        action === 'approve'
          ? await adminOpsApi.approve(approvalId, reason)
          : action === 'reject'
            ? await adminOpsApi.reject(approvalId, reason)
            : await adminOpsApi.requestCorrections(approvalId, reason);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setSuccessMsg(`Request marked ${res.data.status}.`);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleSuspendToggle = async (entityType: ApprovalEntityType, id: string, currentStatus: string) => {
    const isSuspended = currentStatus === 'SUSPENDED';
    const key = `${entityType}:${id}`;
    const reason = (reasonByTarget[key] ?? '').trim();
    if (!isSuspended && !reason) {
      setErrorMsg('Enter a suspension reason before suspending a record.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const res = isSuspended
        ? await adminOpsApi.reactivateEntity(entityType, id, reason || 'Reactivated by administrator')
        : await adminOpsApi.suspendEntity(entityType, id, reason);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      setSuccessMsg(`${entityType} status updated to ${res.data.newStatus}.`);
      await loadAll();
    } finally {
      setBusy(false);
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
              <Text style={styles.heroSub}>Moderation, approvals, fleet oversight, and audit trail</Text>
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

          {successMsg ? (
            <View style={styles.successCard}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#166534" />
              <Text style={styles.successText}>{successMsg}</Text>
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

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
            {(
              [
                ['approvals', 'Approvals Queue'],
                ['fleet', 'Agencies & Fleet'],
                ['operations', 'Trips, Bookings & Users'],
                ['audit', 'Audit Log'],
              ] as const
            ).map(([key, label]) => (
              <Pressable
                key={key}
                style={[styles.tabPill, tab === key && styles.tabPillActive]}
                onPress={() => setTab(key)}
              >
                <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {tab === 'approvals' && (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Approval Queue ({approvals.length})</Text>
              <View style={styles.pillGroup}>
                {['PENDING', 'ALL', 'APPROVED', 'CORRECTION_REQUIRED', 'REJECTED'].map((st) => (
                  <Pressable
                    key={st}
                    style={[styles.choicePill, statusFilter === st && styles.choicePillActive]}
                    onPress={() => setStatusFilter(st)}
                  >
                    <Text style={[styles.choiceText, statusFilter === st && styles.choiceTextActive]}>{st}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.pillGroup}>
                {['ALL', 'AGENCY', 'VEHICLE', 'ROUTE'].map((et) => (
                  <Pressable
                    key={et}
                    style={[styles.choicePill, typeFilter === et && styles.choicePillActive]}
                    onPress={() => setTypeFilter(et)}
                  >
                    <Text style={[styles.choiceText, typeFilter === et && styles.choiceTextActive]}>{et}</Text>
                  </Pressable>
                ))}
              </View>

              {approvals.length === 0 ? (
                <Text style={styles.emptyNote}>No approval requests match this filter.</Text>
              ) : (
                approvals.map((req) => (
                  <View key={req.id} style={styles.listRow}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.rowTitle}>{req.entityType}: {req.entityLabel}</Text>
                      <StatusBadge status={req.status} />
                    </View>
                    <Text style={styles.metaSmall}>
                      Agency: {req.agencyName} · Submitted by {req.submittedByName} · {new Date(req.submittedAt).toLocaleString()}
                    </Text>
                    {req.reviewNotes ? (
                      <Text style={styles.notesText}>Decision Notes: {req.reviewNotes}</Text>
                    ) : null}

                    {req.status === 'PENDING' && (
                      <>
                        <TextInput
                          style={styles.input}
                          placeholder="Review reason / correction instructions"
                          value={reasonByTarget[req.id] ?? ''}
                          onChangeText={(txt) => setReasonByTarget((prev) => ({ ...prev, [req.id]: txt }))}
                        />
                        <View style={styles.actionBtnRow}>
                          <Pressable
                            style={styles.approveBtn}
                            disabled={busy}
                            onPress={() => { void handleDecision(req.id, 'approve'); }}
                          >
                            <Text style={styles.approveBtnText}>Approve</Text>
                          </Pressable>
                          <Pressable
                            style={styles.warnBtn}
                            disabled={busy}
                            onPress={() => { void handleDecision(req.id, 'corrections'); }}
                          >
                            <Text style={styles.warnBtnText}>Request Corrections</Text>
                          </Pressable>
                          <Pressable
                            style={styles.rejectBtn}
                            disabled={busy}
                            onPress={() => { void handleDecision(req.id, 'reject'); }}
                          >
                            <Text style={styles.rejectBtnText}>Reject</Text>
                          </Pressable>
                        </View>
                      </>
                    )}
                  </View>
                ))
              )}
            </View>
          )}

          {tab === 'fleet' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Agencies ({agencies.length})</Text>
                {agencies.map((ag) => {
                  const key = `AGENCY:${ag.id}`;
                  return (
                    <View key={ag.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{ag.name} ({ag.registrationNumber})</Text>
                        <StatusBadge status={ag.approvalStatus} />
                      </View>
                      <Text style={styles.metaSmall}>{ag.city} · {ag.contactEmail} · {ag.contactPhone}</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Reason for suspend or reactivation note"
                        value={reasonByTarget[key] ?? ''}
                        onChangeText={(txt) => setReasonByTarget((prev) => ({ ...prev, [key]: txt }))}
                      />
                      <Pressable
                        style={ag.approvalStatus === 'SUSPENDED' ? styles.approveBtn : styles.rejectBtn}
                        disabled={busy}
                        onPress={() => { void handleSuspendToggle('AGENCY', ag.id, ag.approvalStatus); }}
                      >
                        <Text style={ag.approvalStatus === 'SUSPENDED' ? styles.approveBtnText : styles.rejectBtnText}>
                          {ag.approvalStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend Agency'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Vehicles ({vehicles.length})</Text>
                {vehicles.map((v) => {
                  const key = `VEHICLE:${v.id}`;
                  return (
                    <View key={v.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{v.registrationNo} · {v.busType}</Text>
                        <StatusBadge status={v.approvalStatus} />
                      </View>
                      <Text style={styles.metaSmall}>{v.agencyName} · {v.layoutType} · {v.totalCapacity} seats</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Reason for suspend or reactivation note"
                        value={reasonByTarget[key] ?? ''}
                        onChangeText={(txt) => setReasonByTarget((prev) => ({ ...prev, [key]: txt }))}
                      />
                      <Pressable
                        style={v.approvalStatus === 'SUSPENDED' ? styles.approveBtn : styles.rejectBtn}
                        disabled={busy}
                        onPress={() => { void handleSuspendToggle('VEHICLE', v.id, v.approvalStatus); }}
                      >
                        <Text style={v.approvalStatus === 'SUSPENDED' ? styles.approveBtnText : styles.rejectBtnText}>
                          {v.approvalStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend Vehicle'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Routes ({routes.length})</Text>
                {routes.map((r) => {
                  const key = `ROUTE:${r.id}`;
                  return (
                    <View key={r.id} style={styles.listRow}>
                      <View style={styles.rowHeader}>
                        <Text style={styles.rowTitle}>{r.routeCode}: {r.originCity} → {r.destinationCity}</Text>
                        <StatusBadge status={r.approvalStatus} />
                      </View>
                      <Text style={styles.metaSmall}>{r.agencyName} · ₹{r.baseFare} · {r.stops.length} stops</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Reason for suspend or reactivation note"
                        value={reasonByTarget[key] ?? ''}
                        onChangeText={(txt) => setReasonByTarget((prev) => ({ ...prev, [key]: txt }))}
                      />
                      <Pressable
                        style={r.approvalStatus === 'SUSPENDED' ? styles.approveBtn : styles.rejectBtn}
                        disabled={busy}
                        onPress={() => { void handleSuspendToggle('ROUTE', r.id, r.approvalStatus); }}
                      >
                        <Text style={r.approvalStatus === 'SUSPENDED' ? styles.approveBtnText : styles.rejectBtnText}>
                          {r.approvalStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend Route'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {tab === 'operations' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Scheduled Trips ({trips.length})</Text>
                {trips.length === 0 ? <Text style={styles.emptyNote}>No trips published yet.</Text> : trips.map((tr) => (
                  <View key={tr.id} style={styles.listRow}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.rowTitle}>{tr.agencyName} · {tr.routeCode}</Text>
                      <StatusBadge status={tr.status} />
                    </View>
                    <Text style={styles.metaSmall}>
                      {tr.originCity} → {tr.destinationCity} · {tr.vehicleRegNo} · {new Date(tr.scheduledDepartureAt).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Platform Bookings ({bookings.length})</Text>
                {bookings.length === 0 ? <Text style={styles.emptyNote}>No bookings recorded yet.</Text> : bookings.map((bk) => (
                  <View key={bk.id} style={styles.listRow}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.rowTitle}>PNR {bk.pnr} · {bk.passengerName}</Text>
                      <StatusBadge status={bk.status} />
                    </View>
                    <Text style={styles.metaSmall}>{bk.agencyName} · {bk.originCity} → {bk.destinationCity} · ₹{bk.totalAmount}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Registered Users ({users.length})</Text>
                {users.map((u) => (
                  <View key={u.id} style={styles.listRow}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.rowTitle}>{u.fullName}</Text>
                      <StatusBadge status={u.status} />
                    </View>
                    <Text style={styles.metaSmall}>{u.email || u.phone || '—'} · Roles: {u.roles.join(', ')}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {tab === 'audit' && (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Admin Audit Log ({auditLogs.length})</Text>
              {auditLogs.length === 0 ? (
                <Text style={styles.emptyNote}>No admin review actions logged yet.</Text>
              ) : (
                auditLogs.map((log) => (
                  <View key={log.id} style={styles.listRow}>
                    <View style={styles.rowHeader}>
                      <Text style={styles.rowTitle}>{log.action} · {log.entityType}</Text>
                      <Text style={styles.metaSmall}>{log.previousStatus} → {log.newStatus}</Text>
                    </View>
                    <Text style={styles.metaSmall}>
                      By {log.actorName} {log.agencyName ? `(${log.agencyName})` : ''} · {new Date(log.createdAt).toLocaleString()}
                    </Text>
                    {log.notes ? <Text style={styles.notesText}>Notes: {log.notes}</Text> : null}
                  </View>
                ))
              )}
            </View>
          )}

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
  scrollContent: { paddingBottom: 36 },
  hero: { padding: 22, paddingBottom: 34 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { fontSize: 11, fontWeight: '800', color: transit.mint, letterSpacing: 1 },
  heroTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 4 },
  heroSub: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, marginTop: -14, gap: 14 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: {
    flexBasis: '31%',
    flexGrow: 1,
    minWidth: 100,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: transit.line,
  },
  metricValue: { fontSize: 24, fontWeight: '800', color: transit.night },
  metricLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginTop: 4 },
  tabBar: { gap: 8, paddingVertical: 2 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: transit.line,
  },
  tabPillActive: { backgroundColor: transit.night, borderColor: transit.night },
  tabText: { fontSize: 13, fontWeight: '700', color: transit.ink },
  tabTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: transit.line, gap: 10 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: transit.ink },
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: transit.line,
    backgroundColor: '#fff',
  },
  choicePillActive: { backgroundColor: transit.ice, borderColor: transit.blue },
  choiceText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  choiceTextActive: { color: transit.blue },
  listRow: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 12, gap: 6 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: transit.ink },
  metaSmall: { fontSize: 12, color: '#64748B' },
  notesText: { fontSize: 12, color: '#9A3412', fontWeight: '600' },
  emptyNote: { fontSize: 13, color: '#64748B', paddingVertical: 8 },
  input: {
    borderWidth: 1,
    borderColor: transit.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: transit.ink,
    backgroundColor: '#F8FAFC',
  },
  actionBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  approveBtn: { backgroundColor: '#166534', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, alignItems: 'center' },
  approveBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  warnBtn: { backgroundColor: '#EA580C', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, alignItems: 'center' },
  warnBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  rejectBtn: { backgroundColor: '#B91C1C', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, alignItems: 'center' },
  rejectBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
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
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  successText: { flex: 1, fontSize: 13, color: '#166534', fontWeight: '700' },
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
