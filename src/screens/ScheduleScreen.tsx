import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, ScrollView, Alert,
} from 'react-native';
import { useScheduleStore } from '../stores/scheduleStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useEmployeeStore } from '../stores/employeeStore';
import { useAvoidStore } from '../stores/avoidStore';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { ScheduleDay, ShiftId } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';
import { reviewScheduleWithAI, AIReviewResult } from '../services/aiReview';
import { generatePDF } from '../utils/pdfExport';
import { generateSchedule } from '../algo/algorithm';
import { insertSchedule } from '../db/repositories/scheduleRepo';

const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

export function ScheduleScreen() {
  const { t } = useTranslation();
  const { currentSchedule, selectedMonth, selectedYear, regenerate, approve, updateSchedule, loadSchedule } = useScheduleStore();
  const { targetMonthlyHours, language } = useSettingsStore();
  const { employees } = useEmployeeStore();
  const { pairs: avoidPairs, addPair: addAvoidPair, removePair: removeAvoidPair } = useAvoidStore();

  // Use employees from store if loaded, else fallback to constants
  const allEmployees = employees.length > 0 ? employees : ALL_EMPLOYEES;

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  // Staff hours modal
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  // Calendar navigation — local state, independent from currentSchedule
  // This means navigating months never blanks the page
  const [calViewMonth, setCalViewMonth] = useState(() => currentSchedule?.month ?? selectedMonth);
  const [calViewYear, setCalViewYear] = useState(() => currentSchedule?.year ?? selectedYear);

  const [regenLoading, setRegenLoading] = useState(false);
  const [calTargetHours, setCalTargetHours] = useState(String(targetMonthlyHours));
  const [showCalGenModal, setShowCalGenModal] = useState(false);
  const [calPickA, setCalPickA] = useState<string | null>(null);
  const [calPickBSet, setCalPickBSet] = useState<Set<string>>(new Set());
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIReviewResult | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  // Day popup
  const [popupDay, setPopupDay] = useState<ScheduleDay | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [editingDay, setEditingDay] = useState<ScheduleDay | null>(null);
  const [editMode, setEditMode] = useState(false);

  const isAr = language === 'ar';

  const dayTypeLabels: Record<string, string> = {
    sunday_thu: isAr ? 'أحد-خميس' : 'Sun–Thu',
    friday: isAr ? 'جمعة' : 'Friday',
    saturday: isAr ? 'سبت' : 'Saturday',
  };

  // Hours map
  const hoursMap = new Map<string, number>();
  for (const emp of allEmployees) hoursMap.set(emp.id, 0);
  if (currentSchedule) {
    for (const day of currentSchedule.days) {
      for (const shift of day.shifts) {
        for (const slot of shift.slots) {
          for (const empId of slot.assignedEmployees) {
            hoursMap.set(empId, (hoursMap.get(empId) ?? 0) + slot.hours);
          }
        }
      }
    }
  }

  // --- Calendar month navigation (local, never causes blank screen) ---
  const goToPrevMonth = () => {
    const m = calViewMonth === 1 ? 12 : calViewMonth - 1;
    const y = calViewMonth === 1 ? calViewYear - 1 : calViewYear;
    setCalViewMonth(m);
    setCalViewYear(y);
    loadSchedule(m, y); // load if exists, otherwise keep currentSchedule unchanged
  };
  const goToNextMonth = () => {
    const m = calViewMonth === 12 ? 1 : calViewMonth + 1;
    const y = calViewMonth === 12 ? calViewYear + 1 : calViewYear;
    setCalViewMonth(m);
    setCalViewYear(y);
    loadSchedule(m, y);
  };

  // --- Action handlers ---
  const handleApprove = () => {
    if (!currentSchedule) return;
    Alert.alert(t('approve'), t('approve') + '?', [
      { text: t('reject'), style: 'cancel' },
      { text: t('accept'), onPress: () => approve() },
    ]);
  };

  const handleAIReview = async () => {
    if (!currentSchedule) return;
    setAiLoading(true);
    setShowAiModal(false);
    try {
      const result = await reviewScheduleWithAI(currentSchedule, language);
      setAiResult(result);
      setShowAiModal(true);
    } catch (e: any) {
      Alert.alert('Error', e.message || String(e));
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!currentSchedule) return;
    setPdfLoading(true);
    try {
      await generatePDF(currentSchedule, language, allEmployees);
    } catch (e: any) {
      Alert.alert('Error', e.message || String(e));
    } finally {
      setPdfLoading(false);
    }
  };

  const openDayPopup = (day: ScheduleDay) => {
    setPopupDay(day);
    setEditingDay(JSON.parse(JSON.stringify(day)));
    setEditMode(false);
    setShowPopup(true);
  };

  const handleRemoveEmployee = (shiftId: ShiftId, slotIndex: number, empIndex: number) => {
    if (!editingDay) return;
    const newDay = JSON.parse(JSON.stringify(editingDay)) as ScheduleDay;
    const shift = newDay.shifts.find(s => s.shiftId === shiftId);
    if (!shift || !shift.slots[slotIndex]) return;
    shift.slots[slotIndex].assignedEmployees.splice(empIndex, 1);
    setEditingDay(newDay);
  };

  const handleAddEmployee = (shiftId: ShiftId, slotIndex: number, empId: string) => {
    if (!editingDay) return;
    const newDay = JSON.parse(JSON.stringify(editingDay)) as ScheduleDay;
    const shift = newDay.shifts.find(s => s.shiftId === shiftId);
    if (!shift || !shift.slots[slotIndex]) return;
    const slot = shift.slots[slotIndex];
    for (const s of newDay.shifts) {
      for (const sl of s.slots) {
        if (sl.assignedEmployees.includes(empId)) return;
      }
    }
    slot.assignedEmployees.push(empId);
    setEditingDay(newDay);
  };

  const handleSaveEdits = () => {
    if (!editingDay || !currentSchedule) return;
    const newSchedule = JSON.parse(JSON.stringify(currentSchedule)) as typeof currentSchedule;
    const idx = newSchedule.days.findIndex(d => d.date === editingDay.date);
    if (idx >= 0) newSchedule.days[idx] = editingDay;
    updateSchedule(newSchedule);
    setShowPopup(false);
  };

  // --- Calendar grid ---
  // The calendar always shows calViewMonth/calViewYear.
  // If currentSchedule matches that month, show real data; otherwise empty grid.
  const scheduleMatchesView = currentSchedule?.month === calViewMonth && currentSchedule?.year === calViewYear;
  const calDays: (ScheduleDay | null)[] = scheduleMatchesView ? currentSchedule!.days : [];
  const firstDayOfWeek = new Date(calViewYear, calViewMonth - 1, 1).getDay();
  const daysInMonth = new Date(calViewYear, calViewMonth, 0).getDate();

  type CalCell = { day: ScheduleDay | null; dayNum: number | null };
  const calCells: CalCell[] = [
    ...Array(firstDayOfWeek).fill({ day: null, dayNum: null }),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      day: calDays.find(d => parseInt(d?.date.split('-')[2] ?? '-1') === i + 1) ?? null,
      dayNum: i + 1,
    })),
  ];
  while (calCells.length % 7 !== 0) calCells.push({ day: null, dayNum: null });

  const calMonthName = isAr ? MONTHS_AR[calViewMonth - 1] : MONTHS_EN[calViewMonth - 1];

  // --- List renders ---
  const renderListDay = ({ item: day }: { item: ScheduleDay }) => {
    const date = new Date(parseInt(day.date.split('-')[0]), parseInt(day.date.split('-')[1]) - 1, parseInt(day.date.split('-')[2]));
    const isFriday = date.getDay() === 5;
    const isSaturday = date.getDay() === 6;
    const dayNum = day.date.split('-')[2];
    const dowLabel = isAr ? DOW_AR[date.getDay()] : DOW_EN[date.getDay()];
    const totalEmps = day.shifts.reduce((s, sh) => s + sh.slots.reduce((s2, sl) => s2 + sl.assignedEmployees.length, 0), 0);

    return (
      <TouchableOpacity onPress={() => openDayPopup(day)}>
        <View style={[styles.dayCard, isFriday && styles.fridayCard, isSaturday && styles.saturdayCard]}>
          <View style={styles.dayCardHeader}>
            <View style={styles.dayCardLeft}>
              <Text style={styles.dayCardDate}>{dayNum}</Text>
              <Text style={styles.dayCardDow}>{dowLabel}</Text>
            </View>
            <Text style={styles.dayCardType}>{dayTypeLabels[day.dayType]}</Text>
          </View>
          <View style={styles.shiftRow}>
            {day.shifts.map(shift => (
              <View key={shift.shiftId} style={[styles.shiftBadge, { backgroundColor: shift.shiftId === 'A' ? Colors.shiftA : Colors.shiftABC }]}>
                <Text style={styles.shiftBadgeText}>{shift.shiftId}</Text>
              </View>
            ))}
            <Text style={styles.empCount}>{totalEmps} {isAr ? 'موظف' : 'staff'}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCalCell = ({ item: cell }: { item: CalCell }) => {
    if (!cell.dayNum) return <View style={styles.calEmpty} />;

    if (!cell.day) {
      // Day exists in month but no schedule data
      return (
        <View style={[styles.calCell, styles.calCellNoData]}>
          <Text style={styles.calDayNum}>{cell.dayNum}</Text>
        </View>
      );
    }

    const date = new Date(parseInt(cell.day.date.split('-')[0]), parseInt(cell.day.date.split('-')[1]) - 1, parseInt(cell.day.date.split('-')[2]));
    const isFriday = date.getDay() === 5;
    const isSaturday = date.getDay() === 6;
    const hasA = cell.day.shifts.some(s => s.shiftId === 'A');
    const hasBC = cell.day.shifts.some(s => s.shiftId === 'BC');

    return (
      <TouchableOpacity style={[styles.calCell, isFriday && styles.calFriday, isSaturday && styles.calSaturday]} onPress={() => openDayPopup(cell.day!)}>
        <Text style={styles.calDayNum}>{cell.dayNum}</Text>
        <View style={styles.calBadges}>
          {hasA && <View style={[styles.calBadge, { backgroundColor: Colors.shiftA }]}><Text style={styles.calBadgeText}>A</Text></View>}
          {hasBC && <View style={[styles.calBadge, { backgroundColor: Colors.shiftABC }]}><Text style={styles.calBadgeText}>BC</Text></View>}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>

      {/* ── Action bar ── */}
      <View style={styles.actionBar}>
        <TouchableOpacity style={styles.actionItem} onPress={handleApprove} disabled={!currentSchedule || currentSchedule.approved}>
          <Text style={[styles.actionIcon, currentSchedule?.approved && styles.actionDisabled]}>
            {currentSchedule?.approved ? '✓' : '👍'}
          </Text>
          <Text style={[styles.actionLabel, currentSchedule?.approved && styles.actionDisabled]}>
            {currentSchedule?.approved ? (isAr ? 'مُعتمد' : 'Approved') : (isAr ? 'اعتماد' : 'Approve')}
          </Text>
          <Text style={styles.actionHint}>{isAr ? 'تأكيد الجدول' : 'Lock schedule'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={async () => {
          setRegenLoading(true);
          await new Promise(r => setTimeout(r, 50)); // let UI render the modal first
          regenerate(targetMonthlyHours);
          setRegenLoading(false);
        }} disabled={!currentSchedule || regenLoading}>
          <Text style={styles.actionIcon}>🔄</Text>
          <Text style={styles.actionLabel}>{isAr ? 'إعادة' : 'Regen'}</Text>
          <Text style={styles.actionHint}>{isAr ? 'توليد جديد' : 'New schedule'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleAIReview} disabled={aiLoading || !currentSchedule}>
          <Text style={styles.actionIcon}>{aiLoading ? '⏳' : '🤖'}</Text>
          <Text style={styles.actionLabel}>{isAr ? 'مراجعة ذكاء' : 'AI Review'}</Text>
          <Text style={styles.actionHint}>{isAr ? 'تحليل الجدول' : 'Analyze fairness'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleExportPDF} disabled={pdfLoading || !currentSchedule}>
          <Text style={styles.actionIcon}>{pdfLoading ? '⏳' : '📄'}</Text>
          <Text style={styles.actionLabel}>{isAr ? 'PDF' : 'Export'}</Text>
          <Text style={styles.actionHint}>{isAr ? 'تصدير PDF' : 'Save as PDF'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={() => { setSelectedEmpId(null); setShowStaffModal(true); }} disabled={!currentSchedule}>
          <Text style={styles.actionIcon}>👥</Text>
          <Text style={styles.actionLabel}>{isAr ? 'الموظفون' : 'Staff'}</Text>
          <Text style={styles.actionHint}>{isAr ? 'ساعات الموظفين' : 'Hours & shifts'}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Regen loading overlay ── */}
      <Modal visible={regenLoading} transparent animationType="fade">
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingBox}>
            <Text style={styles.loadingIcon}>🔄</Text>
            <Text style={styles.loadingText}>{isAr ? 'جاري إعادة التوليد...' : 'Regenerating schedule...'}</Text>
          </View>
        </View>
      </Modal>

      {/* ── View toggle ── */}
      <View style={styles.toggleRow}>
        <TouchableOpacity style={[styles.toggleBtn, viewMode === 'list' && styles.toggleActive]} onPress={() => setViewMode('list')}>
          <Text style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}>{isAr ? 'قائمة' : 'List'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.toggleBtn, viewMode === 'calendar' && styles.toggleActive]} onPress={() => setViewMode('calendar')}>
          <Text style={[styles.toggleText, viewMode === 'calendar' && styles.toggleTextActive]}>{isAr ? 'تقويم' : 'Calendar'}</Text>
        </TouchableOpacity>
      </View>

      {/* ── List view ── */}
      {viewMode === 'list' && (
        !currentSchedule ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('no_schedule')}</Text>
            <Text style={styles.emptyHint}>{t('generate_first')}</Text>
          </View>
        ) : (
          <FlatList
            data={currentSchedule.days}
            keyExtractor={(item) => item.date}
            renderItem={renderListDay}
            contentContainerStyle={styles.list}
          />
        )
      )}

      {/* ── Calendar view ── */}
      {viewMode === 'calendar' && (
        <View style={{ flex: 1 }}>
          {/* Month header + navigation */}
          <View style={styles.calHeader}>
            <TouchableOpacity onPress={goToPrevMonth} style={styles.calNavBtn}>
              <Text style={styles.calNavText}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.calMonthTitle}>{calMonthName} {calViewYear}</Text>
            <TouchableOpacity onPress={goToNextMonth} style={styles.calNavBtn}>
              <Text style={styles.calNavText}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Day-of-week headers */}
          <View style={styles.calDowRow}>
            {(isAr ? DOW_AR : DOW_EN).map((d, i) => (
              <View key={i} style={styles.calDowCell}>
                <Text style={[styles.calDowText, i === 5 && { color: Colors.secondary }, i === 6 && { color: Colors.accent }]}>{d}</Text>
              </View>
            ))}
          </View>

          {/* No schedule — inline generate card */}
          {!scheduleMatchesView && (
            <View style={styles.calGenerateCard}>
              <Text style={styles.calGenerateTitle}>
                {isAr ? `لا يوجد جدول لـ ${calMonthName} ${calViewYear}` : `No schedule for ${calMonthName} ${calViewYear}`}
              </Text>
              <View style={styles.calGenerateRow}>
                <Text style={styles.calGenerateLabel}>{isAr ? 'الساعات المستهدفة:' : 'Target hours:'}</Text>
                <TouchableOpacity style={styles.calStepBtn} onPress={() => setCalTargetHours(h => String(Math.max(80, parseInt(h || '176') - 8)))}>
                  <Text style={styles.calStepText}>−8</Text>
                </TouchableOpacity>
                <Text style={styles.calTargetNum}>{calTargetHours}</Text>
                <TouchableOpacity style={styles.calStepBtn} onPress={() => setCalTargetHours(h => String(Math.min(400, parseInt(h || '176') + 8)))}>
                  <Text style={styles.calStepText}>+8</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.calGenerateBtn} onPress={() => {
                setCalPickA(null);
                setCalPickBSet(new Set());
                setShowCalGenModal(true);
              }}>
                <Text style={styles.calGenerateBtnText}>
                  {isAr ? `توليد جدول ${calMonthName}` : `Generate ${calMonthName} Schedule`}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Calendar grid */}
          <FlatList
            data={calCells}
            keyExtractor={(_, i) => String(i)}
            renderItem={renderCalCell}
            numColumns={7}
            contentContainerStyle={styles.calGrid}
            scrollEnabled
          />
        </View>
      )}

      {/* ── AI Review Modal ── */}
      <Modal visible={showAiModal} animationType="slide" onRequestClose={() => setShowAiModal(false)}>
        <View style={styles.modal}>
          <View style={styles.aiModalHeader}>
            <Text style={styles.modalTitle}>{isAr ? 'مراجعة الذكاء الاصطناعي' : 'AI Review'}</Text>
            <TouchableOpacity style={styles.aiCloseBtn} onPress={() => setShowAiModal(false)}>
              <Text style={styles.aiCloseBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
          {aiResult && (
            <ScrollView style={{ flex: 1 }}>
              <View style={styles.scoreRow}>
                <Text style={styles.aiScore}>{aiResult.score}</Text>
                <Text style={styles.aiScoreOf}>/10</Text>
              </View>
              {aiResult.issues.length > 0 && (
                <View style={styles.aiSection}>
                  <Text style={styles.aiLabel}>⚠ {isAr ? 'مشاكل' : 'Issues'}</Text>
                  {aiResult.issues.map((issue, i) => (
                    <Text key={i} style={[styles.aiItem, { color: Colors.error }]}>• {issue}</Text>
                  ))}
                </View>
              )}
              {aiResult.suggestions.length > 0 && (
                <View style={styles.aiSection}>
                  <Text style={styles.aiLabel}>💡 {isAr ? 'اقتراحات' : 'Suggestions'}</Text>
                  {aiResult.suggestions.map((s, i) => (
                    <Text key={i} style={styles.aiItem}>• {s}</Text>
                  ))}
                </View>
              )}
              {aiResult.suggestions.length === 0 && aiResult.issues.length === 0 && (
                <Text style={styles.aiItem}>✅ {isAr ? 'الجدول ممتاز!' : 'Schedule looks great!'}</Text>
              )}
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* ── Day Detail Popup ── */}
      <Modal visible={showPopup} animationType="slide" transparent onRequestClose={() => setShowPopup(false)}>
        <View style={styles.popupOverlay}>
          <View style={styles.popupBox}>
            {popupDay && editingDay && (
              <>
                {/* Header */}
                <View style={styles.popupHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.popupDate}>
                      {(() => {
                        const d = new Date(parseInt(popupDay.date.split('-')[0]), parseInt(popupDay.date.split('-')[1]) - 1, parseInt(popupDay.date.split('-')[2]));
                        return `${isAr ? DOW_AR[d.getDay()] : DOW_EN[d.getDay()]}, ${parseInt(popupDay.date.split('-')[2])} ${isAr ? MONTHS_AR[(currentSchedule?.month ?? 1) - 1] : MONTHS_EN[(currentSchedule?.month ?? 1) - 1]}`;
                      })()}
                    </Text>
                    <Text style={styles.popupDayType}>{dayTypeLabels[popupDay.dayType]}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowPopup(false)} style={styles.popupClose}>
                    <Text style={styles.popupCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* Scrollable body — given explicit flex so it expands properly */}
                <ScrollView style={styles.popupBody} contentContainerStyle={styles.popupBodyContent}>
                  {(editMode ? editingDay : popupDay).shifts.map(shift => (
                    <View key={shift.shiftId} style={styles.shiftSection}>
                      <View style={[styles.shiftHeader, { backgroundColor: shift.shiftId === 'A' ? Colors.shiftA : Colors.shiftABC }]}>
                        <Text style={styles.shiftHeaderText}>
                          {shift.shiftId === 'A' ? (isAr ? 'مناوبة أ' : 'Shift A') : (isAr ? 'مناوبة ب/ج' : 'Shift BC')}
                        </Text>
                      </View>
                      {shift.slots.map((slot, si) => {
                        const isLocked = popupDay.dayType === 'sunday_thu' && shift.shiftId === 'A' && si === 0;
                        return (
                          <View key={si} style={styles.slotBox}>
                            <Text style={styles.slotTime}>
                              🕐 {slot.startTime}–{slot.endTime}  ({slot.hours}h)  {slot.requiredRole === 'primary' ? (isAr ? 'صيدلاني' : 'Pharmacist') : (isAr ? 'مساعد' : 'Assistant')}
                            </Text>
                            {slot.assignedEmployees.map((empId, ei) => {
                              const emp = allEmployees.find(e => e.id === empId);
                              const locked = isLocked && ei === 0;
                              return (
                                <View key={ei} style={styles.empRow}>
                                  <Text style={[styles.empName, locked && { color: Colors.primary, fontWeight: '700' }]}>
                                    {emp ? (isAr ? emp.nameAr : emp.name) : empId} {locked ? '🔒' : ''}
                                  </Text>
                                  {editMode && !locked && (
                                    <TouchableOpacity onPress={() => handleRemoveEmployee(shift.shiftId, si, ei)}>
                                      <Text style={styles.removeBtn}>✕</Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                              );
                            })}
                            {slot.assignedEmployees.length === 0 && (
                              <Text style={styles.emptySlot}>{isAr ? '— فارغ —' : '— empty —'}</Text>
                            )}
                            {editMode && (() => {
                              const available = allEmployees.filter(e => {
                                if (e.role !== slot.requiredRole) return false;
                                if (slot.assignedEmployees.includes(e.id)) return false;
                                for (const s of editingDay.shifts) {
                                  for (const sl of s.slots) {
                                    if (sl.assignedEmployees.includes(e.id)) return false;
                                  }
                                }
                                return true;
                              });
                              if (available.length === 0) return null;
                              return (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.addSection}>
                                  {available.map(e => (
                                    <TouchableOpacity key={e.id} style={styles.addEmpBtn} onPress={() => handleAddEmployee(shift.shiftId, si, e.id)}>
                                      <Text style={styles.addEmpText}>+ {isAr ? e.nameAr : e.name}</Text>
                                    </TouchableOpacity>
                                  ))}
                                </ScrollView>
                              );
                            })()}
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </ScrollView>

                {/* Footer */}
                <View style={styles.popupFooter}>
                  {editMode ? (
                    <>
                      <TouchableOpacity style={styles.saveBtn} onPress={handleSaveEdits}>
                        <Text style={styles.saveBtnText}>{isAr ? 'حفظ' : 'Save'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.cancelBtn} onPress={() => { setEditingDay(JSON.parse(JSON.stringify(popupDay))); setEditMode(false); }}>
                        <Text style={styles.cancelBtnText}>{isAr ? 'إلغاء' : 'Cancel'}</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity style={styles.editBtn} onPress={() => setEditMode(true)}>
                        <Text style={styles.editBtnText}>✏️ {isAr ? 'تعديل' : 'Edit'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowPopup(false)}>
                        <Text style={styles.cancelBtnText}>{isAr ? 'إغلاق' : 'Close'}</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Calendar Generate + Avoid Modal ── */}
      <Modal visible={showCalGenModal} animationType="slide" transparent onRequestClose={() => setShowCalGenModal(false)}>
        <View style={styles.popupOverlay}>
          <View style={[styles.popupBox, { height: '80%' }]}>
            <View style={styles.popupHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.popupDate}>
                  {isAr ? `توليد جدول ${calMonthName} ${calViewYear}` : `Generate ${calMonthName} ${calViewYear}`}
                </Text>
                <Text style={styles.popupDayType}>{isAr ? 'تفضيلات العمل (اختياري)' : 'Work preferences (optional)'}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCalGenModal(false)} style={styles.staffCloseBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={styles.staffCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.popupBody} contentContainerStyle={styles.popupBodyContent}>
              {/* Current avoid pairs */}
              <Text style={[styles.popupDate, { fontSize: 14, marginBottom: 8 }]}>
                {isAr ? 'لا يعمل مع:' : 'Avoid pairing:'}
              </Text>
              {avoidPairs.length === 0 && (
                <Text style={styles.emptySlot}>{isAr ? 'لا توجد تفضيلات — اضغط إضافة' : 'No preferences — tap Add below'}</Text>
              )}
              {avoidPairs.map(p => {
                const nameA = allEmployees.find(e => e.id === p.empA);
                const nameB = allEmployees.find(e => e.id === p.empB);
                return (
                  <View key={p.id} style={styles.calAvoidRow}>
                    <Text style={styles.calAvoidText}>
                      {isAr ? nameA?.nameAr : nameA?.name}  ✕  {isAr ? nameB?.nameAr : nameB?.name}
                    </Text>
                    <TouchableOpacity onPress={() => removeAvoidPair(p.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={{ color: Colors.error, fontSize: 16, paddingHorizontal: 4 }}>🗑</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              {/* Add avoid pair inline */}
              <Text style={[styles.popupDate, { fontSize: 14, marginTop: 16, marginBottom: 8 }]}>
                {isAr ? 'إضافة تفضيل جديد:' : 'Add new preference:'}
              </Text>
              <Text style={styles.slotTime}>{isAr ? 'الموظف:' : 'Employee:'}{calPickA ? `  ${allEmployees.find(e => e.id === calPickA)?.[isAr ? 'nameAr' : 'name']}` : ''}</Text>
              {allEmployees.map(e => (
                <TouchableOpacity key={e.id} style={[styles.addEmpBtn, { marginBottom: 4 }, calPickA === e.id && { backgroundColor: Colors.primary }]} onPress={() => { setCalPickA(e.id); setCalPickBSet(new Set()); }}>
                  <Text style={[styles.addEmpText, calPickA === e.id && { color: '#fff' }]}>{isAr ? e.nameAr : e.name}</Text>
                </TouchableOpacity>
              ))}

              {calPickA && (
                <>
                  <Text style={[styles.slotTime, { marginTop: 12 }]}>{isAr ? 'يتجنب:' : 'Avoids:'}</Text>
                  {allEmployees.filter(e => e.id !== calPickA).map(e => {
                    const sel = calPickBSet.has(e.id);
                    return (
                      <TouchableOpacity key={e.id} style={[styles.addEmpBtn, { marginBottom: 4 }, sel && { backgroundColor: Colors.primaryLight }]}
                        onPress={() => setCalPickBSet(prev => { const n = new Set(prev); n.has(e.id) ? n.delete(e.id) : n.add(e.id); return n; })}>
                        <Text style={[styles.addEmpText, sel && { fontWeight: '700' }]}>{sel ? '✓ ' : ''}{isAr ? e.nameAr : e.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.saveBtn, { marginTop: 8, opacity: calPickBSet.size === 0 ? 0.4 : 1 }]}
                    disabled={calPickBSet.size === 0}
                    onPress={() => {
                      for (const bId of calPickBSet) {
                        const exists = avoidPairs.some(p => (p.empA === calPickA && p.empB === bId) || (p.empA === bId && p.empB === calPickA));
                        if (!exists) addAvoidPair(calPickA, bId);
                      }
                      setCalPickA(null);
                      setCalPickBSet(new Set());
                    }}>
                    <Text style={styles.saveBtnText}>{isAr ? `إضافة (${calPickBSet.size})` : `Add (${calPickBSet.size})`}</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>

            {/* Generate button */}
            <View style={styles.popupFooter}>
              <TouchableOpacity style={styles.saveBtn} onPress={async () => {
                setShowCalGenModal(false);
                const hrs = parseInt(calTargetHours) || targetMonthlyHours;
                setRegenLoading(true);
                await new Promise(r => setTimeout(r, 50));
                const emps = allEmployees.length > 0 ? allEmployees : ALL_EMPLOYEES;
                const schedule = generateSchedule(calViewMonth, calViewYear, hrs, emps, avoidPairs);
                insertSchedule(schedule);
                loadSchedule(calViewMonth, calViewYear);
                setRegenLoading(false);
              }}>
                <Text style={styles.saveBtnText}>
                  {isAr ? `توليد جدول ${calMonthName}` : `Generate ${calMonthName}`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Staff Hours Modal ── */}
      <Modal visible={showStaffModal} animationType="slide" transparent onRequestClose={() => { setShowStaffModal(false); setSelectedEmpId(null); }}>
        <View style={styles.popupOverlay}>
          <View style={styles.popupBox}>
            <View style={styles.popupHeader}>
              <View style={{ flex: 1 }}>
                {selectedEmpId ? (() => {
                  const emp = allEmployees.find(e => e.id === selectedEmpId);
                  const h = hoursMap.get(selectedEmpId) ?? 0;
                  const over = h > (currentSchedule?.targetMonthlyHours ?? 0) + 4;
                  return (
                    <>
                      <Text style={styles.popupDate}>{isAr ? emp?.nameAr : emp?.name}</Text>
                      <Text style={[styles.popupDayType, over && { color: Colors.error }]}>
                        {h.toFixed(0)}h / {currentSchedule?.targetMonthlyHours ?? 0}h
                      </Text>
                    </>
                  );
                })() : (
                  <Text style={styles.popupDate}>{isAr ? 'الموظفون' : 'Staff Hours'}</Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => { if (selectedEmpId) { setSelectedEmpId(null); } else { setShowStaffModal(false); } }}
                style={styles.staffCloseBtn}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              >
                <Text style={styles.staffCloseBtnText}>{selectedEmpId ? '‹' : '✕'}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.popupBody} contentContainerStyle={styles.popupBodyContent}>
              {!selectedEmpId ? (
                // Employee list with hours
                allEmployees.map(emp => {
                  const h = hoursMap.get(emp.id) ?? 0;
                  const target = currentSchedule?.targetMonthlyHours ?? 176;
                  const pct = Math.min((h / target) * 100, 100);
                  const over = h > target + 4;
                  const under = h < target - 4;
                  return (
                    <TouchableOpacity key={emp.id} style={styles.staffRow} onPress={() => setSelectedEmpId(emp.id)}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.staffNameRow}>
                          <Text style={styles.staffName}>{isAr ? emp.nameAr : emp.name}</Text>
                          <Text style={[styles.staffHours, over && { color: Colors.error }, under && { color: Colors.warning }]}>
                            {h.toFixed(0)}h
                          </Text>
                        </View>
                        <View style={styles.staffBarBg}>
                          <View style={[styles.staffBarFill, {
                            width: `${pct}%`,
                            backgroundColor: over ? Colors.error : under ? Colors.warning : Colors.primary,
                          }]} />
                        </View>
                        <Text style={styles.staffTarget}>{target}h target</Text>
                      </View>
                      <Text style={styles.staffArrow}>›</Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                // Employee's shift schedule — sorted: Shift A days first, then BC
                (() => {
                  if (!currentSchedule) return null;

                  // Build flat list of {day, shift} entries for this employee
                  type EmpEntry = { day: typeof currentSchedule.days[0]; shiftId: 'A' | 'BC'; hours: number; coworkers: string[] };
                  const entries: EmpEntry[] = [];

                  for (const day of currentSchedule.days) {
                    for (const sh of day.shifts) {
                      const inShift = sh.slots.some(sl => sl.assignedEmployees.includes(selectedEmpId!));
                      if (!inShift) continue;
                      const shHours = sh.slots
                        .filter(sl => sl.assignedEmployees.includes(selectedEmpId!))
                        .reduce((s, sl) => s + sl.hours, 0);
                      const coworkers = sh.slots
                        .flatMap(sl => sl.assignedEmployees)
                        .filter(id => id !== selectedEmpId)
                        .map(id => {
                          const e = allEmployees.find(x => x.id === id);
                          return e ? (isAr ? e.nameAr : e.name) : id;
                        });
                      entries.push({ day, shiftId: sh.shiftId as 'A' | 'BC', hours: shHours, coworkers });
                    }
                  }

                  // Sort: A first, then BC; within each group keep date order
                  entries.sort((a, b) => {
                    if (a.shiftId !== b.shiftId) return a.shiftId === 'A' ? -1 : 1;
                    return a.day.date.localeCompare(b.day.date);
                  });

                  if (entries.length === 0) return (
                    <Text style={styles.emptySlot}>{isAr ? 'لا يوجد مناوبات' : 'No shifts assigned'}</Text>
                  );

                  let lastShiftId: string | null = null;
                  return entries.map((entry, idx) => {
                    const date = new Date(parseInt(entry.day.date.split('-')[0]), parseInt(entry.day.date.split('-')[1]) - 1, parseInt(entry.day.date.split('-')[2]));
                    const dow = isAr ? DOW_AR[date.getDay()] : DOW_EN[date.getDay()];
                    const dayNum = entry.day.date.split('-')[2];
                    const showHeader = entry.shiftId !== lastShiftId;
                    lastShiftId = entry.shiftId;
                    return (
                      <View key={`${entry.day.date}_${entry.shiftId}`}>
                        {showHeader && (
                          <View style={[styles.empShiftGroupHeader, { backgroundColor: entry.shiftId === 'A' ? Colors.shiftA : Colors.shiftABC }]}>
                            <Text style={styles.empShiftGroupText}>
                              {entry.shiftId === 'A' ? (isAr ? 'مناوبة أ' : 'Shift A') : (isAr ? 'مناوبة ب/ج' : 'Shift BC')}
                            </Text>
                          </View>
                        )}
                        <TouchableOpacity style={styles.empDayRow} onPress={() => {
                          setShowStaffModal(false);
                          setSelectedEmpId(null);
                          openDayPopup(entry.day);
                        }}>
                          <View style={styles.empDayLeft}>
                            <Text style={styles.empDayNum}>{dayNum}</Text>
                            <Text style={styles.empDayDow}>{dow}</Text>
                          </View>
                          <View style={{ flex: 1, paddingHorizontal: Spacing.sm }}>
                            {entry.coworkers.length > 0 && (
                              <Text style={styles.empCoworkers}>{entry.coworkers.join('  •  ')}</Text>
                            )}
                          </View>
                          <Text style={styles.empDayHours}>{entry.hours.toFixed(0)}h  ›</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  });
                })()
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Action bar
  actionBar: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: Colors.surface, paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  actionItem: { alignItems: 'center', flex: 1, paddingVertical: 2 },
  actionIcon: { fontSize: 22 },
  actionLabel: { fontSize: FontSizes.xs, color: Colors.primary, fontWeight: '700', marginTop: 1 },
  actionDisabled: { color: Colors.success },
  actionHint: { fontSize: 9, color: Colors.textSecondary, marginTop: 1, textAlign: 'center' },

  // Hours strip
  hoursScroll: { maxHeight: 58, backgroundColor: Colors.surface, paddingHorizontal: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  hoursChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: Spacing.xs, gap: 4 },
  hoursName: { fontSize: 9, color: Colors.text, width: 50 },
  hoursBarBg: { width: 48, height: 5, backgroundColor: Colors.border, borderRadius: 3, overflow: 'hidden' },
  hoursBarFill: { height: '100%', borderRadius: 3 },
  hoursNum: { fontSize: 9, color: Colors.textSecondary, minWidth: 28 },

  // Toggle
  toggleRow: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  toggleBtn: { flex: 1, paddingVertical: Spacing.sm, alignItems: 'center' },
  toggleActive: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
  toggleText: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  toggleTextActive: { color: Colors.primary, fontWeight: '700' },

  // List
  list: { padding: Spacing.sm },
  dayCard: { backgroundColor: Colors.surface, padding: Spacing.sm, marginVertical: 3, marginHorizontal: 4, borderRadius: BorderRadius.md, borderLeftWidth: 4, borderLeftColor: Colors.primary, elevation: 1 },
  fridayCard: { borderLeftColor: Colors.secondary },
  saturdayCard: { borderLeftColor: Colors.accent },
  dayCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dayCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayCardDate: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.text },
  dayCardDow: { fontSize: FontSizes.xs, color: Colors.textSecondary, fontWeight: '600' },
  dayCardType: { fontSize: FontSizes.xs, color: Colors.textSecondary },
  shiftRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  shiftBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  shiftBadgeText: { color: '#fff', fontSize: FontSizes.xs, fontWeight: '700' },
  empCount: { fontSize: FontSizes.xs, color: Colors.textSecondary, marginLeft: 4 },

  // Calendar
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: 6, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  calNavBtn: { padding: Spacing.sm },
  calNavText: { fontSize: 24, color: Colors.primary, fontWeight: '700' },
  calMonthTitle: { fontSize: FontSizes.lg, fontWeight: '700', color: Colors.text },
  calDowRow: { flexDirection: 'row', backgroundColor: Colors.surface, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: Colors.border },
  calDowCell: { flex: 1, alignItems: 'center' },
  calDowText: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary },
  noScheduleBanner: { backgroundColor: '#FFF8E1', paddingVertical: 6, paddingHorizontal: Spacing.md },
  noScheduleText: { fontSize: FontSizes.xs, color: '#F57F17', textAlign: 'center' },
  calGrid: { padding: 2 },
  calCell: { flex: 1, margin: 1, minHeight: 56, backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, alignItems: 'center', paddingTop: 4, borderWidth: 1, borderColor: Colors.border },
  calCellNoData: { backgroundColor: Colors.background, borderColor: Colors.border, opacity: 0.5 },
  calFriday: { borderColor: Colors.secondary, borderWidth: 1.5 },
  calSaturday: { borderColor: Colors.accent, borderWidth: 1.5 },
  calEmpty: { flex: 1, margin: 1, minHeight: 56 },
  calDayNum: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.text },
  calBadges: { flexDirection: 'column', alignItems: 'center', gap: 2, marginTop: 2 },
  calBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3 },
  calBadgeText: { color: '#fff', fontSize: 8, fontWeight: '700' },

  // AI modal
  modal: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg, paddingTop: 50 },
  aiModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  modalTitle: { fontSize: FontSizes.xl, fontWeight: '700', color: Colors.text },
  aiCloseBtn: { backgroundColor: Colors.surface, borderRadius: 20, width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  aiCloseBtnText: { fontSize: FontSizes.sm, color: Colors.textSecondary, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: Spacing.md },
  aiScore: { fontSize: 48, fontWeight: '800', color: Colors.primary },
  aiScoreOf: { fontSize: FontSizes.lg, color: Colors.textSecondary, marginBottom: 8, marginLeft: 4 },
  aiSection: { backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  aiLabel: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text, marginBottom: 6 },
  aiItem: { fontSize: FontSizes.sm, color: Colors.text, marginVertical: 3, lineHeight: 20 },

  // Day popup — use height (not maxHeight) so ScrollView gets proper container
  popupOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  popupBox: { backgroundColor: Colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, height: '88%' },
  popupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border },
  popupDate: { fontSize: FontSizes.lg, fontWeight: '700', color: Colors.text },
  popupDayType: { fontSize: FontSizes.sm, color: Colors.textSecondary, marginTop: 2 },
  popupClose: { padding: 4 },
  popupCloseText: { fontSize: 20, color: Colors.textSecondary },
  popupBody: { flex: 1 },
  popupBodyContent: { padding: Spacing.md, paddingBottom: 20 },
  popupFooter: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  shiftSection: { borderRadius: BorderRadius.md, overflow: 'hidden', marginBottom: Spacing.sm, backgroundColor: Colors.surface },
  shiftHeader: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  shiftHeaderText: { color: '#fff', fontWeight: '700', fontSize: FontSizes.sm },
  slotBox: { padding: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  slotTime: { fontSize: FontSizes.xs, color: Colors.textSecondary, marginBottom: 4 },
  empRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  empName: { fontSize: FontSizes.md, color: Colors.text },
  removeBtn: { fontSize: FontSizes.lg, color: Colors.error, fontWeight: '700', paddingHorizontal: Spacing.sm },
  emptySlot: { fontSize: FontSizes.sm, color: Colors.disabled, fontStyle: 'italic', paddingVertical: 4 },
  addSection: { marginTop: 4 },
  addEmpBtn: { backgroundColor: Colors.primaryLight, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, borderRadius: BorderRadius.sm, marginRight: Spacing.xs },
  addEmpText: { fontSize: FontSizes.xs, color: Colors.primaryDark },

  // Buttons
  saveBtn: { flex: 1, backgroundColor: Colors.primary, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: FontSizes.md, fontWeight: '700' },
  cancelBtn: { flex: 1, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  cancelBtnText: { color: Colors.textSecondary, fontSize: FontSizes.md },
  editBtn: { flex: 1, backgroundColor: Colors.primaryLight, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  editBtnText: { color: Colors.primaryDark, fontSize: FontSizes.md, fontWeight: '700' },

  // Empty
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: FontSizes.xl, color: Colors.textSecondary },
  emptyHint: { fontSize: FontSizes.md, color: Colors.disabled, marginTop: Spacing.sm },

  // Staff modal
  staffRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  staffNameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  staffName: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text },
  staffHours: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.primary },
  staffBarBg: { height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: 'hidden', marginBottom: 2 },
  staffBarFill: { height: '100%', borderRadius: 3 },
  staffTarget: { fontSize: FontSizes.xs, color: Colors.textSecondary },
  staffArrow: { fontSize: 20, color: Colors.textSecondary, marginLeft: Spacing.sm },
  empDayRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.sm, marginBottom: 6 },
  empDayLeft: { width: 48, alignItems: 'center' },
  empDayNum: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.text },
  empDayDow: { fontSize: FontSizes.xs, color: Colors.textSecondary },
  empDayShifts: { flex: 1, flexDirection: 'row', gap: 4, paddingHorizontal: Spacing.sm },
  empDayBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  empDayBadgeText: { color: '#fff', fontSize: FontSizes.xs, fontWeight: '700' },
  empDayHours: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary, minWidth: 36, textAlign: 'right' },
  // Loading overlay
  loadingOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  loadingBox: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.xl, alignItems: 'center', gap: Spacing.md, minWidth: 200 },
  loadingIcon: { fontSize: 40 },
  loadingText: { fontSize: FontSizes.md, color: Colors.text, fontWeight: '600', textAlign: 'center' },

  // Staff panel close/back button
  staffCloseBtn: { backgroundColor: Colors.background, borderRadius: 24, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  staffCloseBtnText: { fontSize: 22, color: Colors.text, fontWeight: '700', lineHeight: 26 },

  // Calendar generate card
  calGenerateCard: { backgroundColor: Colors.surface, margin: Spacing.sm, borderRadius: BorderRadius.lg, padding: Spacing.lg, gap: Spacing.sm, borderWidth: 1, borderColor: Colors.border },
  calGenerateTitle: { fontSize: FontSizes.md, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  calGenerateRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, justifyContent: 'center' },
  calGenerateLabel: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  calStepBtn: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: 6, minWidth: 44, alignItems: 'center' },
  calStepText: { fontSize: FontSizes.md, color: Colors.primary, fontWeight: '700' },
  calTargetNum: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.text, minWidth: 40, textAlign: 'center' },
  calGenerateBtn: { backgroundColor: Colors.primary, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  calGenerateBtnText: { color: '#fff', fontWeight: '700', fontSize: FontSizes.md },
  calAvoidRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, padding: Spacing.sm, marginBottom: 4 },
  calAvoidText: { fontSize: FontSizes.sm, color: Colors.text, flex: 1 },

  empShiftGroupHeader: { paddingHorizontal: Spacing.md, paddingVertical: 5, marginTop: Spacing.sm, marginBottom: 2, borderRadius: BorderRadius.sm },
  empShiftGroupText: { color: '#fff', fontWeight: '700', fontSize: FontSizes.sm },
  empCoworkers: { fontSize: FontSizes.xs, color: Colors.textSecondary },
});
