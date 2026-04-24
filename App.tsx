import React, { useEffect } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, I18nManager } from 'react-native';
import { SQLiteProvider } from 'expo-sqlite';
import { initDatabase } from './src/db/init';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useSettingsStore } from './src/stores/settingsStore';
import { useScheduleStore } from './src/stores/scheduleStore';
import { useEmployeeStore } from './src/stores/employeeStore';
import { useAvoidStore } from './src/stores/avoidStore';
import { getLatestApprovedSchedule } from './src/db/repositories/scheduleRepo';
import './src/i18n';

function AppContent() {
  const { language } = useSettingsStore();
  const { loadSchedule } = useScheduleStore();
  const { loadEmployees } = useEmployeeStore();
  const { load: loadAvoid } = useAvoidStore();

  useEffect(() => {
    const isRtl = language === 'ar';
    I18nManager.allowRTL(isRtl);
    I18nManager.forceRTL(isRtl);
  }, [language]);

  useEffect(() => {
    // Load employees from DB on startup
    loadEmployees();
    loadAvoid();
    // Load the most recent approved schedule (or latest if none approved)
    const saved = getLatestApprovedSchedule();
    if (saved) {
      loadSchedule(saved.month, saved.year);
    }
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppNavigator />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SQLiteProvider databaseName="pharmacist_schedule.db" onInit={initDatabase}>
      <AppContent />
    </SQLiteProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
});