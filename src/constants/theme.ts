import { StyleSheet } from 'react-native';
import { useSettingsStore } from '../stores/settingsStore';

export const Colors = {
  primary: '#1B6B4A',
  primaryLight: '#E8F5E9',
  primaryDark: '#0D4D35',
  secondary: '#FF9800',
  secondaryLight: '#FFF3E0',
  accent: '#2196F3',
  accentLight: '#E3F2FD',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  text: '#212121',
  textSecondary: '#757575',
  textLight: '#FFFFFF',
  error: '#F44336',
  errorLight: '#FFEBEE',
  success: '#4CAF50',
  successLight: '#E8F5E9',
  warning: '#FF9800',
  warningLight: '#FFF3E0',
  border: '#E0E0E0',
  disabled: '#BDBDBD',
  shiftA: '#4CAF50',
  shiftABC: '#2196F3',
  dayOff: '#F5F5F5',
  locked: '#FF9800',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const FontSizes = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 999,
};