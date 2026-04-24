import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Alert, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { useSwapStore } from '../stores/swapStore';
import { useScheduleStore } from '../stores/scheduleStore';
import { useSettingsStore } from '../stores/settingsStore';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { SwapRequestCard } from '../components/SwapRequestCard';
import { ALL_EMPLOYEES } from '../constants/employees';
import { ShiftId } from '../types';

export function SwapRequestsScreen() {
  const { pendingRequests, allRequests, handleSwapResponse } = useSwapStore();
  const { currentSchedule } = useScheduleStore();
  const { language } = useSettingsStore();
  const isAr = language === 'ar';

  const [showAll, setShowAll] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedShiftId, setSelectedShiftId] = useState<ShiftId>('A');
  const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);

  const onAccept = (requestId: string) => {
    if (!currentSchedule) return;
    const result = handleSwapResponse(requestId, true, currentSchedule);
    if (result.updatedSchedule) {
      useScheduleStore.getState().updateSchedule(result.updatedSchedule);
      Alert.alert(isAr ? '✓ تم قبول التبادل' : '✓ Swap accepted', isAr ? 'تم تحديث الجدول' : 'Schedule updated');
    }
  };

  const onReject = (requestId: string) => {
    if (!currentSchedule) return;
    const result = handleSwapResponse(requestId, false, currentSchedule);
    if (result.newSwapRequest) {
      Alert.alert(isAr ? 'تم الرفض' : 'Rejected', isAr ? 'تم إرسال الطلب للموظف التالي' : 'Request sent to next candidate');
    } else if (result.expired) {
      Alert.alert(isAr ? 'انتهى الطلب' : 'No substitute found', isAr ? 'لا يوجد موظف متاح للتبادل' : 'No available employee for this swap');
    }
  };

  const handleCreateSwap = () => {
    if (!currentSchedule || !selectedEmployee || !selectedDate) return;
    const emp = ALL_EMPLOYEES.find(e => e.id === selectedEmployee);
    const empName = emp ? (isAr ? emp.nameAr : emp.name) : selectedEmployee;

    Alert.alert(
      isAr ? 'تأكيد طلب الإجازة' : 'Confirm Holiday Request',
      isAr
        ? `طلب إجازة لـ ${empName} بتاريخ ${selectedDate} (مناوبة ${selectedShiftId})؟\nسيبحث النظام عن أفضل موظف للتبادل.`
        : `Request holiday for ${empName} on ${selectedDate} (Shift ${selectedShiftId})?\nSystem will find the best swap candidate.`,
      [
        { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isAr ? 'تأكيد' : 'Confirm',
          onPress: () => {
            const swap = useSwapStore.getState().requestSwap(
              currentSchedule.id,
              selectedDate,
              selectedShiftId,
              selectedSlotIndex,
              selectedEmployee,
              currentSchedule.days
            );
            if (swap) {
              const sub = ALL_EMPLOYEES.find(e => e.id === swap.substituteEmployeeId);
              const subName = sub ? (isAr ? sub.nameAr : sub.name) : swap.substituteEmployeeId;
              Alert.alert(
                isAr ? '✓ تم إنشاء الطلب' : '✓ Request Created',
                isAr
                  ? `تم إرسال طلب التبادل إلى ${subName}\nيعمل بدلاً عن ${empName} بتاريخ ${selectedDate}\nفي المقابل ${empName} يعمل بدلاً عنه بتاريخ ${swap.substituteDate}`
                  : `Swap request sent to ${subName}\nCovers ${empName} on ${selectedDate}\nIn return ${empName} covers ${subName} on ${swap.substituteDate}`
              );
            } else {
              Alert.alert(
                isAr ? 'لا يوجد بديل' : 'No Swap Found',
                isAr
                  ? 'لم يُوجد موظف متاح للتبادل.\nيجب أن يكون هناك موظف يعمل في يوم مستقبلي أنت فيه غير مجدول.'
                  : 'No employee available for a swap.\nA candidate must be working on a future day when you are off.'
              );
            }
            setShowCreateModal(false);
            setSelectedEmployee('');
            setSelectedDate('');
          },
        },
      ]
    );
  };

  const requests = showAll ? allRequests : pendingRequests;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.createBtn} onPress={() => setShowCreateModal(true)}>
        <Text style={styles.createBtnText}>{isAr ? '+ طلب إجازة بالتبادل' : '+ Request Holiday Swap'}</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>
        {isAr
          ? 'النظام يجد موظفاً آخر حراً في يوم طلبك، ويعمل في يوم أنت حر فيه — فيتبادلان الأيام.'
          : 'System finds someone free on your day off request who works a day you\'re free — then swaps shifts.'}
      </Text>

      <View style={styles.tabRow}>
        <TouchableOpacity style={[styles.tab, !showAll && styles.activeTab]} onPress={() => setShowAll(false)}>
          <Text style={[styles.tabText, !showAll && styles.activeTabText]}>
            {isAr ? 'بانتظار الرد' : 'Pending'} ({pendingRequests.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, showAll && styles.activeTab]} onPress={() => setShowAll(true)}>
          <Text style={[styles.tabText, showAll && styles.activeTabText]}>
            {isAr ? 'كل الطلبات' : 'All'} ({allRequests.length})
          </Text>
        </TouchableOpacity>
      </View>

      {requests.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{isAr ? 'لا يوجد طلبات' : 'No requests'}</Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SwapRequestCard request={item} onAccept={onAccept} onReject={onReject} />
          )}
          contentContainerStyle={styles.list}
        />
      )}

      {/* ── Create Swap Modal ── */}
      <Modal visible={showCreateModal} animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{isAr ? 'طلب إجازة بالتبادل' : 'Holiday Swap Request'}</Text>
          <Text style={styles.modalHint}>
            {isAr
              ? 'اختر الموظف الذي يريد إجازة، ثم اختر يوم عمله المطلوب أخذه إجازة فيه.'
              : 'Pick the employee who wants a day off, then pick which scheduled work day to swap.'}
          </Text>

          {/* Step 1: pick employee */}
          <Text style={styles.label}>1. {isAr ? 'الموظف' : 'Employee'}</Text>
          <ScrollView style={styles.empList}>
            {ALL_EMPLOYEES.filter(e => e.id !== 'user9').map(emp => (
              <TouchableOpacity
                key={emp.id}
                style={[styles.empItem, selectedEmployee === emp.id && styles.empItemSelected]}
                onPress={() => { setSelectedEmployee(emp.id); setSelectedDate(''); }}
              >
                <Text style={[styles.empItemText, selectedEmployee === emp.id && { color: Colors.primary, fontWeight: '700' }]}>
                  {isAr ? emp.nameAr : emp.name}
                  <Text style={styles.roleTag}>  {emp.role === 'primary' ? (isAr ? '(صيدلاني)' : '(Pharmacist)') : (isAr ? '(مساعد)' : '(Assistant)')}</Text>
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Step 2: pick day X */}
          {selectedEmployee !== '' && currentSchedule && (
            <>
              <Text style={styles.label}>2. {isAr ? 'يوم الإجازة المطلوب' : 'Day to take off'}</Text>
              <ScrollView style={styles.dateList}>
                {currentSchedule.days
                  .filter(day => day.shifts.some(sh => sh.slots.some(sl => sl.assignedEmployees.includes(selectedEmployee))))
                  .map(day => {
                    let foundShiftId: ShiftId = 'A';
                    let foundSlotIndex = 0;
                    outer: for (const sh of day.shifts) {
                      for (let si = 0; si < sh.slots.length; si++) {
                        if (sh.slots[si].assignedEmployees.includes(selectedEmployee)) {
                          foundShiftId = sh.shiftId;
                          foundSlotIndex = si;
                          break outer;
                        }
                      }
                    }
                    const isSelected = selectedDate === day.date;
                    return (
                      <TouchableOpacity
                        key={day.date}
                        style={[styles.dateItem, isSelected && styles.dateItemSelected]}
                        onPress={() => {
                          setSelectedDate(day.date);
                          setSelectedShiftId(foundShiftId);
                          setSelectedSlotIndex(foundSlotIndex);
                        }}
                      >
                        <Text style={[styles.dateItemText, isSelected && { color: Colors.primary, fontWeight: '700' }]}>
                          {day.date}
                        </Text>
                        <Text style={styles.dateShiftTag}>{isAr ? 'مناوبة' : 'Shift'} {foundShiftId}</Text>
                      </TouchableOpacity>
                    );
                  })}
                {currentSchedule.days.filter(day =>
                  day.shifts.some(sh => sh.slots.some(sl => sl.assignedEmployees.includes(selectedEmployee)))
                ).length === 0 && (
                  <Text style={styles.noDataText}>{isAr ? 'لا توجد أيام عمل مجدولة' : 'No scheduled work days'}</Text>
                )}
              </ScrollView>
            </>
          )}

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.submitBtn, (!selectedEmployee || !selectedDate) && styles.submitBtnDisabled]}
              onPress={handleCreateSwap}
              disabled={!selectedEmployee || !selectedDate}
            >
              <Text style={styles.submitBtnText}>{isAr ? 'بحث عن تبادل' : 'Find Swap'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => { setShowCreateModal(false); setSelectedEmployee(''); setSelectedDate(''); }}>
              <Text style={styles.cancelBtnText}>{isAr ? 'إلغاء' : 'Cancel'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  createBtn: { backgroundColor: Colors.primary, margin: Spacing.md, marginBottom: 4, padding: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  createBtnText: { color: Colors.textLight, fontSize: FontSizes.lg, fontWeight: '700' },
  hint: { fontSize: FontSizes.xs, color: Colors.textSecondary, textAlign: 'center', marginHorizontal: Spacing.md, marginBottom: Spacing.sm, lineHeight: 18 },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: Colors.border },
  tab: { flex: 1, paddingVertical: Spacing.md, alignItems: 'center' },
  tabText: { fontSize: FontSizes.md, color: Colors.textSecondary },
  activeTab: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
  activeTabText: { color: Colors.primary, fontWeight: '700' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: FontSizes.lg, color: Colors.textSecondary },
  list: { padding: Spacing.md },

  modal: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg, paddingTop: 60 },
  modalTitle: { fontSize: FontSizes.xl, fontWeight: '700', color: Colors.text, marginBottom: 6 },
  modalHint: { fontSize: FontSizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md, lineHeight: 20 },
  label: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text, marginTop: Spacing.md, marginBottom: Spacing.xs },
  roleTag: { fontSize: FontSizes.xs, color: Colors.textSecondary, fontWeight: '400' },
  empList: { maxHeight: 180, backgroundColor: Colors.surface, borderRadius: BorderRadius.md },
  empItem: { padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border, flexDirection: 'row', alignItems: 'center' },
  empItemSelected: { backgroundColor: Colors.primaryLight },
  empItemText: { fontSize: FontSizes.md, color: Colors.text },
  dateList: { maxHeight: 200, backgroundColor: Colors.surface, borderRadius: BorderRadius.md },
  dateItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  dateItemSelected: { backgroundColor: Colors.primaryLight },
  dateItemText: { fontSize: FontSizes.md, color: Colors.text },
  dateShiftTag: { fontSize: FontSizes.xs, color: Colors.textSecondary, backgroundColor: Colors.border, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  noDataText: { padding: 12, color: Colors.textSecondary, textAlign: 'center' },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xl },
  submitBtn: { flex: 1, backgroundColor: Colors.primary, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  submitBtnDisabled: { backgroundColor: Colors.disabled },
  submitBtnText: { color: Colors.textLight, fontSize: FontSizes.lg, fontWeight: '700' },
  cancelBtn: { flex: 1, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  cancelBtnText: { color: Colors.textSecondary, fontSize: FontSizes.lg },
});
