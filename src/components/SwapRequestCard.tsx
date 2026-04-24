import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { SwapRequest } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';
import { useSettingsStore } from '../stores/settingsStore';

interface SwapRequestCardProps {
  request: SwapRequest;
  onAccept: (requestId: string) => void;
  onReject: (requestId: string) => void;
}

const STATUS_BG: Record<string, string> = {
  PENDING: '#FFF8E1',
  ACCEPTED: '#E8F5E9',
  REJECTED: '#FFEBEE',
  EXPIRED: '#F5F5F5',
};
const STATUS_COLOR: Record<string, string> = {
  PENDING: '#F57F17',
  ACCEPTED: '#2E7D32',
  REJECTED: '#C62828',
  EXPIRED: '#9E9E9E',
};
const STATUS_LABEL_EN: Record<string, string> = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  EXPIRED: 'No substitute found',
};
const STATUS_LABEL_AR: Record<string, string> = {
  PENDING: 'بانتظار الرد',
  ACCEPTED: 'تم القبول',
  REJECTED: 'مرفوض',
  EXPIRED: 'لم يُوجد بديل',
};

export function SwapRequestCard({ request, onAccept, onReject }: SwapRequestCardProps) {
  const { language } = useSettingsStore();
  const isAr = language === 'ar';

  const empA = ALL_EMPLOYEES.find(e => e.id === request.originalEmployeeId);
  const empB = ALL_EMPLOYEES.find(e => e.id === request.substituteEmployeeId);
  const isPending = request.status === 'PENDING';

  const nameA = empA ? (isAr ? empA.nameAr : empA.name) : request.originalEmployeeId;
  const nameB = empB ? (isAr ? empB.nameAr : empB.name) : request.substituteEmployeeId;

  const formatDate = (d: string) => {
    if (!d) return '—';
    const parts = d.split('-');
    return `${parseInt(parts[2])}/${parseInt(parts[1])}`;
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{isAr ? 'طلب تبادل إجازة' : 'Holiday Swap Request'}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_BG[request.status] }]}>
          <Text style={[styles.badgeText, { color: STATUS_COLOR[request.status] }]}>
            {isAr ? STATUS_LABEL_AR[request.status] : STATUS_LABEL_EN[request.status]}
          </Text>
        </View>
      </View>

      {/* Swap diagram */}
      <View style={styles.swapRow}>
        {/* Left: A's side */}
        <View style={styles.swapSide}>
          <Text style={styles.swapName}>{nameA}</Text>
          <View style={styles.swapDayBox}>
            <Text style={styles.swapDayLabel}>{isAr ? 'يوم الإجازة' : 'Gets off'}</Text>
            <Text style={styles.swapDay}>{formatDate(request.date)}</Text>
            <Text style={styles.swapShift}>{isAr ? 'مناوبة' : 'Shift'} {request.shiftId}</Text>
          </View>
        </View>

        {/* Arrow */}
        <View style={styles.arrowCol}>
          <Text style={styles.arrow}>⇄</Text>
          <Text style={styles.arrowLabel}>{isAr ? 'تبادل' : 'swap'}</Text>
        </View>

        {/* Right: B's side */}
        <View style={styles.swapSide}>
          <Text style={styles.swapName}>{nameB}</Text>
          <View style={styles.swapDayBox}>
            <Text style={styles.swapDayLabel}>{isAr ? 'يوم الإجازة' : 'Gets off'}</Text>
            <Text style={styles.swapDay}>{formatDate(request.substituteDate)}</Text>
            <Text style={styles.swapShift}>{isAr ? 'مناوبة' : 'Shift'} {request.substituteShiftId}</Text>
          </View>
        </View>
      </View>

      {/* Detail lines */}
      <View style={styles.details}>
        <Text style={styles.detailText}>
          {isAr
            ? `${nameB} يغطي ${nameA} بتاريخ ${formatDate(request.date)} (مناوبة ${request.shiftId})`
            : `${nameB} covers ${nameA} on ${formatDate(request.date)} (Shift ${request.shiftId})`}
        </Text>
        <Text style={styles.detailText}>
          {isAr
            ? `${nameA} يغطي ${nameB} بتاريخ ${formatDate(request.substituteDate)} (مناوبة ${request.substituteShiftId})`
            : `${nameA} covers ${nameB} on ${formatDate(request.substituteDate)} (Shift ${request.substituteShiftId})`}
        </Text>
      </View>

      {/* Actions (only shown to substitute B when pending) */}
      {isPending && (
        <View style={styles.actions}>
          <TouchableOpacity style={styles.acceptBtn} onPress={() => onAccept(request.id)}>
            <Text style={styles.acceptText}>{isAr ? '✓ قبول' : '✓ Accept'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.rejectBtn} onPress={() => onReject(request.id)}>
            <Text style={styles.rejectText}>{isAr ? '✕ رفض' : '✕ Reject'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginVertical: Spacing.xs,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  title: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: BorderRadius.full },
  badgeText: { fontSize: FontSizes.xs, fontWeight: '700' },

  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  swapSide: { flex: 1, alignItems: 'center' },
  swapName: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  swapDayBox: { alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 6, padding: 6, minWidth: 80 },
  swapDayLabel: { fontSize: 9, color: Colors.textSecondary, marginBottom: 2 },
  swapDay: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.text },
  swapShift: { fontSize: FontSizes.xs, color: Colors.textSecondary },

  arrowCol: { alignItems: 'center', paddingHorizontal: 8 },
  arrow: { fontSize: 24, color: Colors.primary },
  arrowLabel: { fontSize: 9, color: Colors.textSecondary },

  details: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.sm, gap: 4 },
  detailText: { fontSize: FontSizes.xs, color: Colors.textSecondary, lineHeight: 18 },

  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  acceptBtn: { flex: 1, backgroundColor: Colors.success, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, alignItems: 'center' },
  acceptText: { color: '#fff', fontWeight: '700', fontSize: FontSizes.md },
  rejectBtn: { flex: 1, backgroundColor: '#FFEBEE', paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, alignItems: 'center' },
  rejectText: { color: Colors.error, fontWeight: '700', fontSize: FontSizes.md },
});
