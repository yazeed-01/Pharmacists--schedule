import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { ShiftContainer, Employee } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';
import { useTranslation } from 'react-i18next';

interface ShiftCardProps {
  shift: ShiftContainer;
  onEmployeePress?: (employeeId: string, date: string, shiftId: 'A' | 'BC', slotIndex: number) => void;
  date?: string;
}

export function ShiftCard({ shift, onEmployeePress, date }: ShiftCardProps) {
  const { t } = useTranslation();
  const shiftName = shift.shiftId === 'A' ? t('shift_a') : t('shift_bc');
  const shiftColor = shift.shiftId === 'A' ? Colors.shiftA : Colors.shiftABC;

  return (
    <View style={[styles.container, { borderLeftColor: shiftColor }]}>
      <Text style={styles.shiftTitle}>{shiftName}</Text>
      {shift.slots.map((slot, slotIndex) => (
        <View key={slotIndex} style={styles.slotContainer}>
          <Text style={styles.slotTime}>
            {slot.startTime} - {slot.endTime}
          </Text>
          <Text style={styles.slotRole}>
            {slot.requiredRole === 'primary' ? t('primary_pharmacist') : t('assistant')} ({slot.requiredCount})
          </Text>
          <View style={styles.employeeRow}>
            {slot.assignedEmployees.map((empId) => {
              const emp = ALL_EMPLOYEES.find(e => e.id === empId);
              const isLocked = emp?.isLocked && shift.shiftId === 'A' && shift.dayType === 'sunday_thu';
              return (
                <TouchableOpacity
                  key={empId}
                  style={[styles.employeeTag, isLocked && styles.lockedTag]}
                  onPress={() => onEmployeePress?.(empId, date ?? '', shift.shiftId, slotIndex)}
                  disabled={!onEmployeePress}
                >
                  <Text style={styles.employeeTagText}>
                    {emp?.name ?? empId}
                  </Text>
                  {isLocked && <Text style={styles.lockedIcon}>🔒</Text>}
                </TouchableOpacity>
              );
            })}
            {slot.assignedEmployees.length < slot.requiredCount && (
              <Text style={styles.emptySlot}>—</Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginVertical: Spacing.xs,
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  shiftTitle: {
    fontSize: FontSizes.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  slotContainer: {
    marginBottom: Spacing.sm,
    paddingLeft: Spacing.sm,
  },
  slotTime: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  slotRole: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  employeeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  employeeTag: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.xs,
  },
  lockedTag: {
    backgroundColor: Colors.warningLight,
  },
  employeeTagText: {
    fontSize: FontSizes.sm,
    color: Colors.primaryDark,
    fontWeight: '500',
  },
  lockedIcon: {
    fontSize: FontSizes.xs,
  },
  emptySlot: {
    fontSize: FontSizes.md,
    color: Colors.disabled,
    fontStyle: 'italic',
  },
});