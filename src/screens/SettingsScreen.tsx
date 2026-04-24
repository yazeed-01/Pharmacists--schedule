import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, TouchableOpacity, Modal, TextInput } from 'react-native';
import { useSettingsStore } from '../stores/settingsStore';
import { useScheduleStore } from '../stores/scheduleStore';
import { useEmployeeStore } from '../stores/employeeStore';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, FontSizes, BorderRadius } from '../constants/theme';
import { Employee } from '../types';

function generateId(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now().toString(36);
}

export function SettingsScreen() {
  const { i18n } = useTranslation();
  const { targetMonthlyHours, language, setLanguage } = useSettingsStore();
  const { currentSchedule } = useScheduleStore();
  const { employees, loadEmployees, addEmployee, removeEmployee, updateEmployee } = useEmployeeStore();
  const isAr = language === 'ar';

  // Load employees from DB on mount
  useEffect(() => { loadEmployees(); }, []);

  // Hours map from current schedule
  const hoursMap = new Map<string, number>();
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

  // Edit existing employee
  const [editEmp, setEditEmp] = useState<Employee | null>(null);
  const [editName, setEditName] = useState('');
  const [editNameAr, setEditNameAr] = useState('');
  const [editHours, setEditHours] = useState('');

  // Add new employee
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newRole, setNewRole] = useState<'primary' | 'assistant'>('primary');
  const [newHours, setNewHours] = useState('176');

  const primaries = employees.filter(e => e.role === 'primary');
  const assistants = employees.filter(e => e.role === 'assistant');

  const handleSaveEdit = () => {
    if (!editEmp) return;
    const h = parseInt(editHours, 10);
    const name = editName.trim() || editEmp.name;
    const nameAr = editNameAr.trim() || editEmp.nameAr;
    updateEmployee({ ...editEmp, name, nameAr, targetMonthlyHours: isNaN(h) || h <= 0 ? editEmp.targetMonthlyHours : h });
    setEditEmp(null);
  };

  const handleDelete = (emp: Employee) => {
    if (emp.isLocked) {
      Alert.alert(isAr ? 'لا يمكن الحذف' : 'Cannot delete', isAr ? 'هذا الموظف محمي' : 'This employee is locked');
      return;
    }
    Alert.alert(
      isAr ? 'حذف موظف' : 'Delete Employee',
      isAr ? `هل تريد حذف ${emp.nameAr}؟` : `Delete ${emp.name}?`,
      [
        { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
        { text: isAr ? 'حذف' : 'Delete', style: 'destructive', onPress: () => removeEmployee(emp.id) },
      ]
    );
  };

  const handleAddEmployee = () => {
    if (!newName.trim() || !newNameAr.trim()) {
      Alert.alert(isAr ? 'خطأ' : 'Error', isAr ? 'أدخل الاسم بالعربي والإنجليزي' : 'Enter both English and Arabic names');
      return;
    }
    const h = parseInt(newHours, 10);
    addEmployee({
      id: generateId(newName),
      name: newName.trim(),
      nameAr: newNameAr.trim(),
      role: newRole,
      targetMonthlyHours: isNaN(h) ? 176 : h,
    });
    setNewName('');
    setNewNameAr('');
    setNewRole('primary');
    setNewHours('176');
    setShowAddModal(false);
    Alert.alert(isAr ? '✓ تمت الإضافة' : '✓ Added', isAr ? 'سيُضمَّن الموظف في الجدولة القادمة' : 'Employee will be included in next schedule generation');
  };

  const openEdit = (emp: Employee) => {
    setEditEmp(emp);
    setEditName(emp.name);
    setEditNameAr(emp.nameAr);
    setEditHours(String(emp.targetMonthlyHours));
  };

  const renderEmployee = (emp: Employee) => {
    const h = hoursMap.get(emp.id) ?? 0;
    const over = currentSchedule && h > targetMonthlyHours + 4;
    return (
      <View key={emp.id} style={styles.empRow}>
        <TouchableOpacity style={styles.empInfo} onPress={() => openEdit(emp)}>
          <View style={styles.empLeft}>
            <Text style={styles.empName}>{isAr ? emp.nameAr : emp.name}</Text>
            {emp.isLocked && <Text style={styles.lockBadge}>🔒</Text>}
          </View>
          {currentSchedule ? (
            <Text style={[styles.empHours, over && { color: Colors.error }]}>
              {h.toFixed(0)} / {targetMonthlyHours}h
            </Text>
          ) : (
            <Text style={styles.empHours}>{emp.targetMonthlyHours}h</Text>
          )}
        </TouchableOpacity>
        {!emp.isLocked && (
          <TouchableOpacity onPress={() => handleDelete(emp)} style={styles.deleteBtn}>
            <Text style={styles.deleteBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Language */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{isAr ? 'اللغة' : 'Language'}</Text>
        <View style={styles.langRow}>
          <TouchableOpacity
            style={[styles.langBtn, !isAr && styles.langBtnActive]}
            onPress={() => { setLanguage('en'); i18n.changeLanguage('en'); }}
          >
            <Text style={[styles.langText, !isAr && styles.langTextActive]}>English</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.langBtn, isAr && styles.langBtnActive]}
            onPress={() => { setLanguage('ar'); i18n.changeLanguage('ar'); }}
          >
            <Text style={[styles.langText, isAr && styles.langTextActive]}>العربية</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Hours summary note */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          {isAr
            ? `الهدف الشهري: ${targetMonthlyHours} ساعة لكل موظف. الخوارزم يوزّع المناوبات ليصل كل موظف لهذا الهدف تقريباً.`
            : `Monthly target: ${targetMonthlyHours}h per employee. The algorithm distributes shifts so everyone reaches this target.`}
        </Text>
      </View>

      {/* Primary pharmacists */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{isAr ? 'الصيادلة الأساسيون' : 'Primary Pharmacists'} ({primaries.length})</Text>
        </View>
        {primaries.map(renderEmployee)}
      </View>

      {/* Assistants */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{isAr ? 'المساعدون' : 'Assistants'} ({assistants.length})</Text>
        </View>
        {assistants.map(renderEmployee)}
      </View>

      {/* Add employee button */}
      <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
        <Text style={styles.addBtnText}>+ {isAr ? 'إضافة موظف جديد' : 'Add New Employee'}</Text>
      </TouchableOpacity>

      {/* ── Edit Employee Modal ── */}
      <Modal visible={!!editEmp} animationType="slide" transparent onRequestClose={() => setEditEmp(null)}>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{isAr ? 'تعديل الموظف' : 'Edit Employee'}</Text>
            {editEmp && (
              <>
                {editEmp.isLocked && (
                  <Text style={styles.lockedNote}>🔒 {isAr ? 'جدول هذا الموظف ثابت' : 'Fixed schedule employee'}</Text>
                )}
                <Text style={styles.label}>{isAr ? 'الاسم (إنجليزي)' : 'Name (English)'}</Text>
                <TextInput
                  style={styles.input}
                  value={editName}
                  onChangeText={setEditName}
                  editable={!editEmp.isLocked}
                  placeholder="English name"
                  placeholderTextColor={Colors.disabled}
                />
                <Text style={styles.label}>{isAr ? 'الاسم (عربي)' : 'Name (Arabic)'}</Text>
                <TextInput
                  style={styles.input}
                  value={editNameAr}
                  onChangeText={setEditNameAr}
                  editable={!editEmp.isLocked}
                  placeholder="الاسم بالعربي"
                  placeholderTextColor={Colors.disabled}
                />
                <Text style={styles.label}>{isAr ? 'الساعات الشهرية المستهدفة' : 'Monthly Target Hours'}</Text>
                <TextInput
                  style={styles.input}
                  value={editHours}
                  onChangeText={setEditHours}
                  keyboardType="numeric"
                  editable={!editEmp.isLocked}
                />
              </>
            )}
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveEdit}>
                <Text style={styles.saveBtnText}>{isAr ? 'حفظ' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditEmp(null)}>
                <Text style={styles.cancelBtnText}>{isAr ? 'إلغاء' : 'Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Add Employee Modal ── */}
      <Modal visible={showAddModal} animationType="slide" transparent onRequestClose={() => setShowAddModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{isAr ? 'إضافة موظف جديد' : 'Add New Employee'}</Text>

            <Text style={styles.label}>{isAr ? 'الاسم (إنجليزي)' : 'Name (English)'}</Text>
            <TextInput style={styles.input} value={newName} onChangeText={setNewName} placeholder="e.g. Sara" placeholderTextColor={Colors.disabled} />

            <Text style={styles.label}>{isAr ? 'الاسم (عربي)' : 'Name (Arabic)'}</Text>
            <TextInput style={styles.input} value={newNameAr} onChangeText={setNewNameAr} placeholder="مثال: سارة" placeholderTextColor={Colors.disabled} />

            <Text style={styles.label}>{isAr ? 'الدور' : 'Role'}</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[styles.roleBtn, newRole === 'primary' && styles.roleBtnActive]}
                onPress={() => setNewRole('primary')}
              >
                <Text style={[styles.roleBtnText, newRole === 'primary' && styles.roleBtnTextActive]}>
                  {isAr ? 'صيدلاني أساسي' : 'Primary Pharmacist'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roleBtn, newRole === 'assistant' && styles.roleBtnActive]}
                onPress={() => setNewRole('assistant')}
              >
                <Text style={[styles.roleBtnText, newRole === 'assistant' && styles.roleBtnTextActive]}>
                  {isAr ? 'مساعد' : 'Assistant'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>{isAr ? 'الساعات الشهرية المستهدفة' : 'Monthly Target Hours'}</Text>
            <TextInput style={styles.input} value={newHours} onChangeText={setNewHours} keyboardType="numeric" />

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddEmployee}>
                <Text style={styles.saveBtnText}>{isAr ? 'إضافة' : 'Add'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddModal(false)}>
                <Text style={styles.cancelBtnText}>{isAr ? 'إلغاء' : 'Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, gap: Spacing.md },

  section: { backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  sectionTitle: { fontSize: FontSizes.lg, fontWeight: '700', color: Colors.text },

  infoBox: { backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.md, padding: Spacing.md },
  infoText: { fontSize: FontSizes.sm, color: Colors.primaryDark, lineHeight: 20 },

  langRow: { flexDirection: 'row', gap: Spacing.sm },
  langBtn: { flex: 1, paddingVertical: Spacing.md, alignItems: 'center', borderRadius: BorderRadius.md, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },
  langBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  langText: { fontSize: FontSizes.md, color: Colors.textSecondary },
  langTextActive: { color: '#fff', fontWeight: '700' },

  empRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: Spacing.sm },
  empInfo: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  empLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empName: { fontSize: FontSizes.md, color: Colors.text, fontWeight: '500' },
  lockBadge: { fontSize: 12 },
  empHours: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  deleteBtn: { paddingLeft: Spacing.md, paddingVertical: 4 },
  deleteBtnText: { fontSize: FontSizes.lg, color: Colors.error, fontWeight: '700' },

  addBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.md, paddingVertical: Spacing.md, alignItems: 'center' },
  addBtnText: { color: '#fff', fontSize: FontSizes.lg, fontWeight: '700' },


  // Modals
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: Spacing.lg },
  modalBox: { backgroundColor: Colors.background, borderRadius: BorderRadius.lg, padding: Spacing.lg },
  modalTitle: { fontSize: FontSizes.xl, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
  modalEmpName: { fontSize: FontSizes.lg, color: Colors.primary, fontWeight: '600', marginBottom: Spacing.sm },
  label: { fontSize: FontSizes.sm, fontWeight: '600', color: Colors.text, marginTop: Spacing.sm, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    fontSize: FontSizes.lg, color: Colors.text, backgroundColor: Colors.surface,
  },
  lockedNote: { fontSize: FontSizes.sm, color: Colors.textSecondary, marginTop: 4 },
  roleRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: 4 },
  roleBtn: { flex: 1, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, alignItems: 'center', borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.background },
  roleBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  roleBtnText: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  roleBtnTextActive: { color: '#fff', fontWeight: '700' },
  modalFooter: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg },
  saveBtn: { flex: 1, backgroundColor: Colors.primary, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: FontSizes.md, fontWeight: '700' },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: Colors.border, paddingVertical: Spacing.md, borderRadius: BorderRadius.md, alignItems: 'center' },
  cancelBtnText: { color: Colors.textSecondary, fontSize: FontSizes.md },
});
