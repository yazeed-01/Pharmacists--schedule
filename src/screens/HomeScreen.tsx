import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Modal } from 'react-native';
import { useScheduleStore } from '../stores/scheduleStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useEmployeeStore } from '../stores/employeeStore';
import { useAvoidStore } from '../stores/avoidStore';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { Button } from '../components/Button';

const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

export function HomeScreen({ navigation }: any) {
  const { i18n } = useTranslation();
  const { currentSchedule, isGenerating, selectedMonth, selectedYear, generate, setSelectedMonth, setSelectedYear } = useScheduleStore();
  const { targetMonthlyHours, setTargetMonthlyHours } = useSettingsStore();
  const { employees } = useEmployeeStore();
  const { pairs, addPair, removePair } = useAvoidStore();
  const isAr = i18n.language === 'ar';

  const [hoursInput, setHoursInput] = useState(String(targetMonthlyHours));
  const [yearInput, setYearInput] = useState(String(selectedYear));

  // Avoid modal state
  const [showRules, setShowRules] = useState(false);
  const [showAvoid, setShowAvoid] = useState(false);
  const [pickA, setPickA] = useState<string | null>(null);
  const [pickBSet, setPickBSet] = useState<Set<string>>(new Set());

  const monthNames = isAr ? MONTHS_AR : MONTHS_EN;

  const commitHours = () => {
    const val = parseInt(hoursInput, 10);
    if (!isNaN(val) && val >= 80 && val <= 400) {
      setTargetMonthlyHours(val);
    } else {
      setHoursInput(String(targetMonthlyHours));
      Alert.alert(isAr ? 'خطأ' : 'Invalid', isAr ? 'أدخل قيمة بين 80 و 400' : 'Enter a value between 80 and 400');
    }
  };

  const commitYear = () => {
    const val = parseInt(yearInput, 10);
    if (!isNaN(val) && val >= 2020 && val <= 2100) {
      setSelectedYear(val);
    } else {
      setYearInput(String(selectedYear));
    }
  };

  const handleGenerate = () => {
    generate(targetMonthlyHours);
    setTimeout(() => navigation?.navigate('Schedule'), 500);
  };

  const togglePickB = (id: string) => {
    setPickBSet(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleAddAvoids = () => {
    if (!pickA || pickBSet.size === 0) return;
    for (const bId of pickBSet) {
      const already = pairs.some(p =>
        (p.empA === pickA && p.empB === bId) || (p.empA === bId && p.empB === pickA)
      );
      if (!already) addPair(pickA, bId);
    }
    setPickA(null);
    setPickBSet(new Set());
  };

  const empName = (id: string) => {
    const e = employees.find(x => x.id === id);
    return e ? (isAr ? e.nameAr : e.name) : id;
  };

  const RULES_EN = [
    { day: 'Sun – Thu', rows: ['Shift A: 2 people (any mix of primary / assistant) — user9 may be one', 'Shift BC: 2 primary + 1 assistant  |  15:00 → 08:00 (17 h)'] },
    { day: 'Friday',    rows: ['Shift A: 2 primary + 1 assistant', 'Shift BC: 2 primary  |  15:00 → 08:00 (17 h)'] },
    { day: 'Saturday',  rows: ['Shift A: 1 primary + 1 assistant', 'Shift BC: 2 primary  |  15:00 → 08:00 (17 h)'] },
  ];
  const RULES_AR = [
    { day: 'الأحد – الخميس', rows: ['دوام أ: شخصان (أي تشكيلة) — قد يكون أحدهما عبدالله', 'دوام ب/ج: صيدلانيان + مساعد  |  15:00 → 08:00 (17 س)'] },
    { day: 'الجمعة',          rows: ['دوام أ: صيدلانيان + مساعد', 'دوام ب/ج: صيدلانيان  |  15:00 → 08:00 (17 س)'] },
    { day: 'السبت',           rows: ['دوام أ: صيدلاني + مساعد', 'دوام ب/ج: صيدلانيان  |  15:00 → 08:00 (17 س)'] },
  ];
  const rules = isAr ? RULES_AR : RULES_EN;

  return (
    <View style={styles.wrapper}>

      {/* ── Month grid ── */}
      <View style={styles.monthCard}>
        <Text style={styles.sectionTitle}>{isAr ? 'اختر الشهر' : 'Select Month'}</Text>
        <View style={styles.monthGrid}>
          {monthNames.map((name, idx) => {
            const isSelected = selectedMonth === idx + 1;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.monthCell, isSelected && styles.monthCellSelected]}
                onPress={() => setSelectedMonth(idx + 1)}
              >
                <Text style={[styles.monthCellText, isSelected && styles.monthCellTextSelected]}>
                  {name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ── Year + Target Hours in one row ── */}
      <View style={styles.controlsRow}>
        <View style={styles.controlBox}>
          <Text style={styles.controlLabel}>{isAr ? 'السنة' : 'Year'}</Text>
          <View style={styles.row}>
            <TouchableOpacity style={styles.stepBtn} onPress={() => { const y = selectedYear - 1; setSelectedYear(y); setYearInput(String(y)); }}>
              <Text style={styles.stepBtnText}>‹</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.centerInput}
              value={yearInput}
              onChangeText={setYearInput}
              onBlur={commitYear}
              keyboardType="numeric"
              maxLength={4}
            />
            <TouchableOpacity style={styles.stepBtn} onPress={() => { const y = selectedYear + 1; setSelectedYear(y); setYearInput(String(y)); }}>
              <Text style={styles.stepBtnText}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.controlBox}>
          <Text style={styles.controlLabel}>{isAr ? 'ساعات الهدف' : 'Target Hours'}</Text>
          <View style={styles.row}>
            <TouchableOpacity style={styles.stepBtn} onPress={() => { const v = Math.max(80, targetMonthlyHours - 8); setTargetMonthlyHours(v); setHoursInput(String(v)); }}>
              <Text style={styles.stepBtnText}>−</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.centerInput}
              value={hoursInput}
              onChangeText={setHoursInput}
              onBlur={commitHours}
              keyboardType="numeric"
              maxLength={3}
            />
            <TouchableOpacity style={styles.stepBtn} onPress={() => { const v = Math.min(400, targetMonthlyHours + 8); setTargetMonthlyHours(v); setHoursInput(String(v)); }}>
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ── Quick-access buttons row ── */}
      <View style={styles.quickRow}>
        <TouchableOpacity style={styles.quickBtn} onPress={() => setShowRules(true)}>
          <Text style={styles.quickBtnIcon}>📋</Text>
          <Text style={styles.quickBtnText}>{isAr ? 'قواعد المناوبات' : 'Shift Rules'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickBtn} onPress={() => { setPickA(null); setPickBSet(new Set()); setShowAvoid(true); }}>
          <Text style={styles.quickBtnIcon}>🚫</Text>
          <Text style={styles.quickBtnText}>{isAr ? '+ تفضيلات العمل' : '+ Work Prefs'}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Avoid pairs inline display ── */}
      {pairs.length > 0 && (() => {
        const grouped = new Map<string, typeof pairs>();
        for (const p of pairs) {
          if (!grouped.has(p.empA)) grouped.set(p.empA, []);
          grouped.get(p.empA)!.push(p);
        }
        return (
          <View style={styles.inlinePairs}>
            {[...grouped.entries()].map(([empA, ps]) => (
              <View key={empA} style={styles.inlinePairRow}>
                <Text style={styles.inlinePairName}>{empName(empA)}:</Text>
                <View style={styles.pairChips}>
                  {ps.map(p => (
                    <TouchableOpacity key={p.id} style={styles.pairChip} onPress={() => removePair(p.id)}>
                      <Text style={styles.pairChipText}>{empName(p.empB)} ✕</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}
          </View>
        );
      })()}

      {/* ── Generate button ── */}
      <View style={styles.footer}>
        {currentSchedule != null && (
          <Text style={styles.hint}>
            {isAr
              ? `✓ يوجد جدول لـ ${monthNames[currentSchedule!.month - 1]} ${currentSchedule!.year}`
              : `✓ Schedule exists for ${monthNames[currentSchedule!.month - 1]} ${currentSchedule!.year}`}
          </Text>
        )}
        <Button
          title={isAr ? `توليد ${monthNames[selectedMonth - 1]} ${selectedYear}` : `Generate ${monthNames[selectedMonth - 1]} ${selectedYear}`}
          onPress={handleGenerate}
          loading={isGenerating}
        />
      </View>

      {/* ── Shift rules modal ── */}
      <Modal visible={showRules} animationType="fade" transparent onRequestClose={() => setShowRules(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{isAr ? 'قواعد المناوبات' : 'Shift Rules'}</Text>
            {rules.map((r, i) => (
              <View key={i} style={[styles.ruleBlock, i > 0 && styles.ruleBlockBorder]}>
                <Text style={styles.ruleDay}>{r.day}</Text>
                {r.rows.map((row, j) => (
                  <Text key={j} style={styles.ruleRow}>{'• '}{row}</Text>
                ))}
              </View>
            ))}
            <TouchableOpacity style={[styles.modalConfirm, { marginTop: Spacing.md }]} onPress={() => setShowRules(false)}>
              <Text style={styles.modalConfirmText}>{isAr ? 'إغلاق' : 'Close'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Avoid modal: pick 1 employee, multi-select who they avoid */}
      <Modal visible={showAvoid} animationType="slide" transparent onRequestClose={() => setShowAvoid(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {isAr ? 'تفضيلات العمل' : 'Work Preferences'}
            </Text>

            {/* Existing pairs */}
            {pairs.length > 0 && (() => {
              const grouped = new Map<string, typeof pairs>();
              for (const p of pairs) {
                if (!grouped.has(p.empA)) grouped.set(p.empA, []);
                grouped.get(p.empA)!.push(p);
              }
              return (
                <View style={styles.existingPairs}>
                  {[...grouped.entries()].map(([empA, ps]) => (
                    <View key={empA} style={styles.pairGroup}>
                      <Text style={styles.pairGroupName}>{empName(empA)}</Text>
                      <View style={styles.pairChips}>
                        {ps.map(p => (
                          <TouchableOpacity key={p.id} style={styles.pairChip} onPress={() => removePair(p.id)}>
                            <Text style={styles.pairChipText}>{empName(p.empB)}  ✕</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              );
            })()}

            {/* Step 1: pick the primary employee */}
            <Text style={styles.pickLabel}>
              {isAr ? 'الموظف:' : 'Employee:'}{pickA ? `  ${empName(pickA)}` : ''}
            </Text>
            <ScrollView style={styles.pickList}>
              {employees.map(e => (
                <TouchableOpacity
                  key={e.id}
                  style={[styles.pickItem, pickA === e.id && styles.pickItemSelected]}
                  onPress={() => { setPickA(e.id); setPickBSet(new Set()); }}
                >
                  <Text style={[styles.pickItemText, pickA === e.id && styles.pickItemTextSelected]}>
                    {isAr ? e.nameAr : e.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Step 2: multi-select who they avoid */}
            <Text style={styles.pickLabel}>
              {isAr ? 'يتجنب العمل مع (اختر أكثر من واحد):' : 'Avoids working with (select multiple):'}
            </Text>
            <ScrollView style={styles.pickList}>
              {employees.filter(e => e.id !== pickA).map(e => {
                const selected = pickBSet.has(e.id);
                return (
                  <TouchableOpacity
                    key={e.id}
                    style={[styles.pickItem, selected && styles.pickItemSelected]}
                    onPress={() => togglePickB(e.id)}
                  >
                    <Text style={[styles.pickItemText, selected && styles.pickItemTextSelected]}>
                      {selected ? '✓  ' : '      '}{isAr ? e.nameAr : e.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => { setShowAvoid(false); setPickA(null); setPickBSet(new Set()); }}>
                <Text style={styles.modalCancelText}>{isAr ? 'إلغاء' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirm, (!pickA || pickBSet.size === 0) && { opacity: 0.4 }]}
                onPress={() => { handleAddAvoids(); setShowAvoid(false); }}
                disabled={!pickA || pickBSet.size === 0}
              >
                <Text style={styles.modalConfirmText}>
                  {isAr ? `إضافة (${pickBSet.size})` : `Add (${pickBSet.size})`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: Colors.background, padding: Spacing.md, gap: Spacing.sm },

  // Month card — takes most of the space
  monthCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text, marginBottom: Spacing.sm },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  monthCell: { width: '31%', paddingVertical: 8, borderRadius: BorderRadius.md, alignItems: 'center', backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },
  monthCellSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  monthCellText: { fontSize: FontSizes.xs, color: Colors.text, fontWeight: '600', textAlign: 'center' },
  monthCellTextSelected: { color: '#fff' },

  // Year + Target Hours side by side
  controlsRow: { flexDirection: 'row', gap: Spacing.sm },
  controlBox: { flex: 1, backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md },
  controlLabel: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.textSecondary, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
  stepBtnText: { fontSize: FontSizes.md, color: Colors.primary, fontWeight: '700' },
  centerInput: { flex: 1, borderWidth: 1.5, borderColor: Colors.primary, borderRadius: BorderRadius.md, paddingVertical: 6, fontSize: FontSizes.lg, fontWeight: '700', color: Colors.text, textAlign: 'center', backgroundColor: Colors.background },

  // Quick-access buttons
  quickRow: { flexDirection: 'row', gap: Spacing.sm },
  quickBtn: { flex: 1, backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md, alignItems: 'center', flexDirection: 'row', gap: 8 },
  quickBtnIcon: { fontSize: 18 },
  quickBtnText: { fontSize: FontSizes.sm, fontWeight: '600', color: Colors.text, flex: 1 },

  // Footer generate button
  footer: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md, gap: Spacing.sm },
  hint: { fontSize: FontSizes.xs, color: Colors.success, textAlign: 'center' },

  // Rules modal content
  ruleBlock: { paddingVertical: Spacing.sm },
  ruleBlockBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  ruleDay: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  ruleRow: { fontSize: FontSizes.xs, color: Colors.textSecondary, lineHeight: 18 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: Spacing.lg },
  modalBox: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.lg, maxHeight: '85%' },
  modalTitle: { fontSize: FontSizes.lg, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md, textAlign: 'center' },
  pickLabel: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  pickList: { maxHeight: 130, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md },
  pickItem: { paddingVertical: 10, paddingHorizontal: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  pickItemSelected: { backgroundColor: Colors.primaryLight },
  pickItemText: { fontSize: FontSizes.md, color: Colors.text },
  pickItemTextSelected: { color: Colors.primaryDark, fontWeight: '700' },
  modalBtns: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  modalCancel: { flex: 1, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  modalCancelText: { color: Colors.textSecondary, fontWeight: '600' },
  modalConfirm: { flex: 1, backgroundColor: Colors.primary, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  modalConfirmText: { color: '#fff', fontWeight: '700' },

  inlinePairs: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.sm, gap: 6 },
  inlinePairRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  inlinePairName: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.text },
  existingPairs: { borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md, padding: Spacing.sm, marginBottom: Spacing.md },
  pairGroup: { marginBottom: Spacing.sm },
  pairGroupName: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  pairChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pairChip: { backgroundColor: Colors.primaryLight, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: BorderRadius.sm },
  pairChipText: { fontSize: FontSizes.xs, color: Colors.primaryDark, fontWeight: '600' },
});
