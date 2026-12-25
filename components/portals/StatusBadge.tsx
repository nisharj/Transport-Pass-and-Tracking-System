import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/utils/i18n';

const STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  APPROVED: { bg: '#DCFCE7', fg: '#166534', label: 'Approved' },
  PENDING: { bg: '#FEF3C7', fg: '#92400E', label: 'Pending' },
  CORRECTION_REQUIRED: { bg: '#FFEDD5', fg: '#9A3412', label: 'Correction Required' },
  REJECTED: { bg: '#FEE2E2', fg: '#991B1B', label: 'Rejected' },
  SUSPENDED: { bg: '#F1F5F9', fg: '#334155', label: 'Suspended' },
  SCHEDULED: { bg: '#E0F2FE', fg: '#075985', label: 'Scheduled' },
  DELAYED: { bg: '#FEF3C7', fg: '#92400E', label: 'Delayed' },
  CANCELLED: { bg: '#FEE2E2', fg: '#991B1B', label: 'Cancelled' },
  CONFIRMED: { bg: '#DCFCE7', fg: '#166534', label: 'Confirmed' },
  ACTIVE: { bg: '#DCFCE7', fg: '#166534', label: 'Active' },
  INACTIVE: { bg: '#F1F5F9', fg: '#475569', label: 'Inactive' },
};

export function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_STYLE[status] ?? { bg: '#E2E8F0', fg: '#334155', label: status };
  return (
    <View style={[styles.pill, { backgroundColor: meta.bg }]}>
      <Text style={[styles.text, { color: meta.fg }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '800',
  },
});
