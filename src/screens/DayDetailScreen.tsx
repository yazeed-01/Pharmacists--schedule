import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useScheduleStore } from '../stores/scheduleStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { ShiftCard } from '../components/ShiftCard';

export function DayDetailScreen({ route }: any) {
  const { t } = useTranslation();
  const { currentSchedule } = useScheduleStore();
  const { language } = useSettingsStore();
  const { date } = route?.params ?? {};

  if (!currentSchedule) return null;

  const day = currentSchedule.days.find(d => d.date === date);
  if (!day) return null;

  const dayTypeLabels: Record<string, string> = {
    sunday_thu: t('sunday_thu'),
    friday: t('friday'),
    saturday: t('saturday'),
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{day.date}</Text>
      <Text style={styles.subtitle}>{dayTypeLabels[day.dayType]}</Text>
      {day.shifts.map(shift => (
        <ShiftCard key={shift.shiftId} shift={shift} date={day.date} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg },
  title: { fontSize: FontSizes.xxl, fontWeight: '700', color: Colors.text },
  subtitle: { fontSize: FontSizes.lg, color: Colors.textSecondary, marginBottom: Spacing.lg },
});