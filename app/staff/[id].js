import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  HandCoins,
  Pencil,
  Phone,
  Plus,
  TriangleExclamationPoint,
  User,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { useStaffStore } from '../../src/store/staffStore';
import { SurfaceCard } from '../../src/components/ui/SurfaceCard';
import { Badge } from '../../src/components/ui/Badge';
import { AppInput } from '../../src/components/ui/AppInput';
import { AppButton } from '../../src/components/ui/AppButton';
import { DatePickerField } from '../../src/components/ui/DatePickerField';
import { SelectField } from '../../src/components/ui/SelectField';
import { SegmentControl } from '../../src/components/ui/SegmentControl';
import { BottomSheetModal } from '../../src/components/ui/BottomSheetModal';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../../src/constants/theme';
import { formatCurrency, getInitials } from '../../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../../src/utils/dateUtils';
import { isValidIndianPhone, isValidPersonName, normalizeIndianPhone } from '../../src/utils/validators';
import { haptics } from '../../src/utils/haptics';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ADVANCE_MODES = [
  { value: 'CASH', label: 'Cash', subtitle: 'Logs in Cash Ledger + Daily Expense' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout', subtitle: 'Logs in Cash Ledger only' },
];

export default function StaffDetailScreen() {
  const { id } = useLocalSearchParams();
  const staffId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { theme } = useTheme();
  const { colors } = theme;
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const staffList = useStaffStore((s) => s.staffList);
  const designations = useStaffStore((s) => s.designations);
  const attendance = useStaffStore((s) => s.attendance);
  const advances = useStaffStore((s) => s.advances);
  const salarySlips = useStaffStore((s) => s.salarySlips);
  const loading = useStaffStore((s) => s.loading);
  const fetchStaffOverview = useStaffStore((s) => s.fetchStaffOverview);
  const updateStaff = useStaffStore((s) => s.updateStaff);
  const createAdvance = useStaffStore((s) => s.createAdvance);

  const [tab, setTab] = useState('calendar');
  const [refreshing, setRefreshing] = useState(false);

  // Calendar Month State
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDayRec, setSelectedDayRec] = useState(null);

  // Edit Staff Sheet
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDes, setEditDes] = useState('');
  const [editJoin, setEditJoin] = useState('');
  const [editRate, setEditRate] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editErr, setEditErr] = useState(null);

  // Issue Advance Sheet
  const [advOpen, setAdvOpen] = useState(false);
  const [advDate, setAdvDate] = useState(getTodayLocalStr());
  const [advAmount, setAdvAmount] = useState('');
  const [advMonthly, setAdvMonthly] = useState('');
  const [advMode, setAdvMode] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [advSubmitting, setAdvSubmitting] = useState(false);
  const [advErr, setAdvErr] = useState(null);

  useFocusEffect(
    useCallback(() => {
      fetchStaffOverview();
    }, [fetchStaffOverview])
  );

  const member = useMemo(
    () => staffList.find((s) => String(s.id) === String(staffId)) || null,
    [staffList, staffId]
  );

  const memberAttendance = useMemo(
    () => attendance.filter((a) => String(a.staff_id) === String(staffId)),
    [attendance, staffId]
  );

  const memberSlips = useMemo(
    () => salarySlips.filter((s) => String(s.staff_id) === String(staffId)),
    [salarySlips, staffId]
  );

  const memberAdvances = useMemo(
    () => advances.filter((a) => String(a.staff_id) === String(staffId)),
    [advances, staffId]
  );

  const totalPendingSalary = useMemo(
    () =>
      memberSlips
        .filter((s) => !s.is_paid)
        .reduce((acc, s) => acc + Number(s.remaining_amount || 0), 0),
    [memberSlips]
  );

  // Build Calendar Grid for (calYear, calMonth)
  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
  const monthAttendanceMap = useMemo(() => {
    const map = {};
    for (const rec of memberAttendance) {
      if (String(rec.date || '').startsWith(monthPrefix)) {
        map[rec.date] = rec;
      }
    }
    return map;
  }, [memberAttendance, monthPrefix]);

  const monthStats = useMemo(() => {
    let hours = 0;
    let workedDays = 0;
    let pendingCount = 0;
    for (const rec of Object.values(monthAttendanceMap)) {
      if (rec.approval_status === 'PENDING' || rec.approval_status === 'PENDING_EDIT') {
        pendingCount += 1;
      }
      if (rec.approval_status === 'APPROVED' || rec.approval_status === 'PENDING_EDIT') {
        const h = Number(rec.hours_worked || 0);
        if (rec.status !== 'ABSENT' && rec.status !== 'LEAVE' && h > 0) {
          hours += h;
          workedDays += 1;
        }
      }
    }
    const estPay = hours * Number(member?.hourly_rate || 0);
    return { hours, workedDays, pendingCount, estPay };
  }, [monthAttendanceMap, member]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true, key: `e-${i}` });
    }
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        empty: false,
        key: iso,
        day: d,
        iso,
        rec: monthAttendanceMap[iso] || null,
      });
    }
    return cells;
  }, [calYear, calMonth, monthAttendanceMap]);

  const shiftMonth = (delta) => {
    haptics.light();
    setSelectedDayRec(null);
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchStaffOverview();
    setRefreshing(false);
  };

  const designationOptions = useMemo(
    () =>
      designations.map((d) => ({
        value: d.name,
        label: d.name,
        subtitle: `Access role: ${d.default_role}`,
      })),
    [designations]
  );

  // Edit Staff
  const openEdit = () => {
    if (!member) return;
    haptics.light();
    setEditErr(null);
    setEditName(member.name || '');
    setEditPhone(member.phone || '');
    setEditDes(member.designation || '');
    setEditJoin(member.join_date || getTodayLocalStr());
    setEditRate(String(member.hourly_rate ?? ''));
    setEditActive(member.is_active !== false);
    setEditOpen(true);
  };

  const editRateNum = parseFloat(editRate);
  const canSaveEdit =
    isValidPersonName(editName) &&
    isValidIndianPhone(editPhone) &&
    editDes.trim() !== '' &&
    editJoin.trim() !== '' &&
    Number.isFinite(editRateNum) &&
    editRateNum > 0 &&
    !editSubmitting;

  const handleSaveEdit = async () => {
    if (!canSaveEdit) return;
    setEditSubmitting(true);
    setEditErr(null);
    const res = await updateStaff(staffId, {
      name: editName.trim(),
      phone: normalizeIndianPhone(editPhone),
      designation: editDes,
      join_date: editJoin,
      hourly_rate: editRateNum.toFixed(2),
      is_active: editActive,
    });
    setEditSubmitting(false);
    if (res.ok) {
      haptics.success();
      setEditOpen(false);
    } else {
      haptics.error();
      setEditErr(res.error);
    }
  };

  // Issue Advance
  const openAdvSheet = () => {
    haptics.light();
    setAdvErr(null);
    setAdvDate(getTodayLocalStr());
    setAdvAmount('');
    setAdvMonthly('');
    setAdvMode('');
    setAdvReason('');
    setAdvOpen(true);
  };

  const advAmtNum = parseFloat(advAmount);
  const advMonthlyNum = parseFloat(advMonthly);
  const canSaveAdv =
    advDate.trim() !== '' &&
    Number.isFinite(advAmtNum) &&
    advAmtNum > 0 &&
    Number.isFinite(advMonthlyNum) &&
    advMonthlyNum > 0 &&
    advMonthlyNum <= advAmtNum &&
    advMode !== '' &&
    advReason.trim().length >= 2 &&
    !advSubmitting;

  const handleSaveAdv = async () => {
    if (!canSaveAdv) return;
    setAdvSubmitting(true);
    setAdvErr(null);
    const res = await createAdvance({
      staff_id: staffId,
      given_on: advDate,
      amount: advAmtNum.toFixed(2),
      monthly_deduction: advMonthlyNum.toFixed(2),
      payment_mode: advMode,
      reason: advReason.trim(),
    });
    setAdvSubmitting(false);
    if (res.ok) {
      haptics.success();
      setAdvOpen(false);
    } else {
      haptics.error();
      setAdvErr(res.error);
    }
  };

  const getCellVisual = (rec) => {
    if (!rec) return { bg: colors.surfaceAlt, fg: colors.textMuted, tag: '' };
    if (rec.approval_status === 'REJECTED') {
      return { bg: colors.surfaceAlt, fg: colors.textMuted, tag: 'Rej' };
    }
    const hrs = Number(rec.hours_worked || 0);
    if (rec.status === 'PRESENT') return { bg: colors.successSoft, fg: colors.success, tag: `${hrs}h` };
    if (rec.status === 'HALF') return { bg: colors.infoSoft, fg: colors.info, tag: `${hrs}h` };
    if (rec.status === 'CUSTOM') return { bg: colors.warningSoft, fg: colors.warning, tag: `${hrs}h` };
    return { bg: colors.dangerSoft, fg: colors.danger, tag: rec.status === 'LEAVE' ? 'L' : 'A' };
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => {
              haptics.light();
              router.back();
            }}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {member?.name || 'Staff Profile'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {member?.designation || 'Employee'}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {isOwner && member ? (
            <Pressable
              onPress={openEdit}
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Pencil size={17} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <ThemeTogglePill />
        </View>
      </View>

      {loading && !member ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 48 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* Profile Hero Card */}
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroTop}>
              <View style={styles.heroAvatar}>
                <Text style={styles.heroAvatarText}>{getInitials(member?.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroName}>{member?.name}</Text>
                <Text style={styles.heroMeta}>
                  {member?.designation} · @{member?.user_username || 'staff'}
                </Text>
              </View>
              <View style={styles.ratePill}>
                <Text style={[styles.ratePillText, TABULAR_NUMS]}>
                  {formatCurrency(member?.hourly_rate || 0)}/hr
                </Text>
              </View>
            </View>

            <View style={styles.heroSplit}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Pending Salary</Text>
                <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                  {formatCurrency(totalPendingSalary)}
                </Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Joined</Text>
                <Text style={styles.heroStatVal}>
                  {member?.join_date ? formatReadableDate(member.join_date) : '—'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <SegmentControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'calendar', label: 'Calendar' },
              { value: 'salary', label: `Salary (${memberSlips.length})` },
              { value: 'advances', label: `Advances (${memberAdvances.length})` },
            ]}
          />

          {/* TAB 1: MONTHLY ATTENDANCE CALENDAR */}
          {tab === 'calendar' ? (
            <>
              <SurfaceCard style={styles.calCard}>
                <View style={styles.calMonthBar}>
                  <Pressable
                    onPress={() => shiftMonth(-1)}
                    style={[styles.calNavBtn, { backgroundColor: colors.surfaceAlt }]}
                  >
                    <ChevronLeft size={18} color={colors.text} />
                  </Pressable>
                  <Text style={[styles.calMonthTitle, { color: colors.text }]}>
                    {MONTH_NAMES[calMonth]} {calYear}
                  </Text>
                  <Pressable
                    onPress={() => shiftMonth(1)}
                    style={[styles.calNavBtn, { backgroundColor: colors.surfaceAlt }]}
                  >
                    <ChevronRight size={18} color={colors.text} />
                  </Pressable>
                </View>

                {/* Monthly Hours & Est Pay Strip */}
                <View style={[styles.monthSummary, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={styles.monthStatItem}>
                    <Text style={[styles.monthStatLabel, { color: colors.textMuted }]}>Hours</Text>
                    <Text style={[styles.monthStatVal, TABULAR_NUMS, { color: colors.primary }]}>
                      {monthStats.hours.toFixed(1)}h
                    </Text>
                  </View>
                  <View style={styles.monthStatItem}>
                    <Text style={[styles.monthStatLabel, { color: colors.textMuted }]}>Days</Text>
                    <Text style={[styles.monthStatVal, TABULAR_NUMS, { color: colors.text }]}>
                      {monthStats.workedDays}
                    </Text>
                  </View>
                  <View style={styles.monthStatItem}>
                    <Text style={[styles.monthStatLabel, { color: colors.textMuted }]}>Est. Gross</Text>
                    <Text style={[styles.monthStatVal, TABULAR_NUMS, { color: colors.text }]}>
                      {formatCurrency(monthStats.estPay)}
                    </Text>
                  </View>
                </View>

                {/* Weekday Headers */}
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((w) => (
                    <Text key={w} style={[styles.weekLabel, { color: colors.textMuted }]}>
                      {w}
                    </Text>
                  ))}
                </View>

                {/* 7-Column Calendar Cells */}
                <View style={styles.gridWrap}>
                  {calendarCells.map((cell) => {
                    if (cell.empty) {
                      return <View key={cell.key} style={styles.dayCellSlot} />;
                    }
                    const vis = getCellVisual(cell.rec);
                    const isPending =
                      cell.rec?.approval_status === 'PENDING' ||
                      cell.rec?.approval_status === 'PENDING_EDIT';
                    const isSelected = selectedDayRec?.iso === cell.iso;

                    return (
                      <Pressable
                        key={cell.key}
                        onPress={() => {
                          haptics.light();
                          setSelectedDayRec({ iso: cell.iso, rec: cell.rec });
                        }}
                        style={styles.dayCellSlot}
                      >
                        <View
                          style={[
                            styles.dayCell,
                            {
                              backgroundColor: vis.bg,
                              borderColor: isSelected
                                ? colors.primary
                                : isPending
                                  ? colors.warning
                                  : 'transparent',
                              borderWidth: isSelected || isPending ? 1.5 : 0,
                            },
                          ]}
                        >
                          <Text style={[styles.dayNum, { color: vis.fg }]}>{cell.day}</Text>
                          {vis.tag ? (
                            <Text style={[styles.dayTag, { color: vis.fg }]}>{vis.tag}</Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Selected Day Inspector */}
                {selectedDayRec ? (
                  <View
                    style={[
                      styles.inspectorBox,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.inspectorDate, { color: colors.text }]}>
                      {formatReadableDate(selectedDayRec.iso)}
                    </Text>
                    {selectedDayRec.rec ? (
                      <View style={styles.inspectorRow}>
                        <Badge label={selectedDayRec.rec.status} tone="primary" />
                        <Text style={[styles.inspectorHours, TABULAR_NUMS, { color: colors.text }]}>
                          {Number(selectedDayRec.rec.hours_worked || 0)} hrs
                        </Text>
                        <Badge
                          label={selectedDayRec.rec.approval_status}
                          tone={
                            selectedDayRec.rec.approval_status === 'APPROVED'
                              ? 'success'
                              : selectedDayRec.rec.approval_status === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                          }
                        />
                      </View>
                    ) : (
                      <Text style={[styles.inspectorEmpty, { color: colors.textMuted }]}>
                        No attendance recorded for this date.
                      </Text>
                    )}
                  </View>
                ) : null}
              </SurfaceCard>
            </>
          ) : tab === 'salary' ? (
            /* TAB 2: SALARY HISTORY WITH UNDERLINED PENDING TOTAL FOOTER */
            memberSlips.length === 0 ? (
              <EmptyState
                icon={<CreditCard size={24} color={colors.textMuted} />}
                title="No computed salary slips yet"
                subtitle="Salary history appears here once payroll is computed for a month."
              />
            ) : (
              <SurfaceCard style={styles.salaryHistoryCard}>
                {memberSlips.map((slip, idx) => {
                  const tone =
                    slip.payment_status === 'PAID'
                      ? 'success'
                      : slip.payment_status === 'PARTIAL'
                        ? 'warning'
                        : 'danger';
                  return (
                    <View
                      key={slip.id}
                      style={[
                        styles.slipRow,
                        idx > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : null,
                      ]}
                    >
                      <View style={styles.slipTop}>
                        <View>
                          <Text style={[styles.slipMonth, { color: colors.text }]}>
                            {slip.month}
                          </Text>
                          <Text style={[styles.slipSub, TABULAR_NUMS, { color: colors.textMuted }]}>
                            {Number(slip.total_hours || 0)}h × {formatCurrency(slip.hourly_rate_snapshot)}/hr
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Text style={[styles.slipNet, TABULAR_NUMS, { color: colors.text }]}>
                            {formatCurrency(slip.net)}
                          </Text>
                          <Badge label={slip.payment_status} tone={tone} />
                        </View>
                      </View>

                      <View style={styles.slipMeta}>
                        <Text style={[styles.slipMetaText, TABULAR_NUMS, { color: colors.textSecondary }]}>
                          Paid {formatCurrency(slip.amount_paid)} · Due {formatCurrency(slip.remaining_amount)}
                        </Text>
                        {slip.mode ? <Badge label={slip.mode} tone="neutral" /> : null}
                      </View>
                    </View>
                  );
                })}

                {/* Underlined Total Pending Salary Footer */}
                <View style={[styles.pendingFooter, { borderTopColor: colors.borderStrong }]}>
                  <Text style={[styles.pendingFooterLabel, { color: colors.textSecondary }]}>
                    Total Pending Salary
                  </Text>
                  <Text
                    style={[
                      styles.pendingFooterAmt,
                      TABULAR_NUMS,
                      { color: totalPendingSalary > 0 ? colors.danger : colors.success },
                    ]}
                  >
                    {formatCurrency(totalPendingSalary)}
                  </Text>
                </View>
              </SurfaceCard>
            )
          ) : (
            /* TAB 3: ADVANCES */
            <>
              {isOwner ? (
                <AppButton
                  label="Issue Salary Advance"
                  onPress={openAdvSheet}
                  icon={<Plus size={18} color={colors.primaryText} />}
                />
              ) : null}

              {memberAdvances.length === 0 ? (
                <EmptyState
                  icon={<HandCoins size={24} color={colors.textMuted} />}
                  title="No advances recorded"
                  subtitle="Advance loans issued to this employee will appear here."
                />
              ) : (
                memberAdvances.map((adv) => (
                  <SurfaceCard key={adv.id} style={styles.advCard}>
                    <View style={styles.slipTop}>
                      <View>
                        <Text style={[styles.slipMonth, TABULAR_NUMS, { color: colors.text }]}>
                          {formatCurrency(adv.amount)}
                        </Text>
                        <Text style={[styles.slipSub, { color: colors.textMuted }]}>
                          {formatReadableDate(adv.given_on)} · {adv.reason || 'Advance'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Badge
                          label={adv.is_deducted ? 'Repaid' : 'Active'}
                          tone={adv.is_deducted ? 'success' : 'warning'}
                        />
                        <Badge label={adv.payment_mode} tone="neutral" />
                      </View>
                    </View>
                    <View style={[styles.advFoot, { borderTopColor: colors.border }]}>
                      <Text style={[styles.slipMetaText, TABULAR_NUMS, { color: colors.textSecondary }]}>
                        Monthly Ded: {formatCurrency(adv.monthly_deduction)}
                      </Text>
                      <Text style={[styles.slipMetaText, TABULAR_NUMS, { color: colors.danger }]}>
                        Rem: {formatCurrency(adv.remaining_balance)}
                      </Text>
                    </View>
                  </SurfaceCard>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Edit Staff Bottom Sheet */}
      <BottomSheetModal visible={editOpen} onClose={() => setEditOpen(false)} title="Edit Staff Profile">
        {editErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{editErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Full Name *"
          value={editName}
          onChangeText={setEditName}
          leftIcon={<User size={17} color={colors.textMuted} />}
          autoCapitalize="words"
        />
        <AppInput
          label="Mobile Number *"
          value={editPhone}
          onChangeText={setEditPhone}
          keyboardType="phone-pad"
          leftIcon={<Phone size={17} color={colors.textMuted} />}
        />
        <SelectField
          label="Designation *"
          value={editDes}
          options={designationOptions}
          placeholder="Select designation"
          leftIcon={<Briefcase size={17} color={colors.textMuted} />}
          onChange={setEditDes}
        />
        <DatePickerField label="Join Date *" value={editJoin} onChange={setEditJoin} disableFuture />
        <AppInput
          label="Hourly Rate (₹/hr) *"
          value={editRate}
          onChangeText={setEditRate}
          keyboardType="decimal-pad"
          leftIcon={<Clock size={17} color={colors.textMuted} />}
        />

        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>Active Employee</Text>
          <Switch
            value={editActive}
            onValueChange={setEditActive}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <AppButton
          label="Save Changes"
          onPress={handleSaveEdit}
          disabled={!canSaveEdit}
          loading={editSubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Issue Advance Bottom Sheet */}
      <BottomSheetModal
        visible={advOpen}
        onClose={() => setAdvOpen(false)}
        title="Issue Salary Advance"
        subtitle={`For ${member?.name || ''}`}
      >
        {advErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{advErr}</Text>
          </View>
        ) : null}

        <DatePickerField label="Date *" value={advDate} onChange={setAdvDate} disableFuture />
        <AppInput
          label="Advance Amount (₹) *"
          value={advAmount}
          onChangeText={setAdvAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
        <AppInput
          label="Monthly Deduction (₹) *"
          value={advMonthly}
          onChangeText={setAdvMonthly}
          placeholder="Amount to deduct per salary slip"
          keyboardType="decimal-pad"
          error={
            Number.isFinite(advMonthlyNum) && Number.isFinite(advAmtNum) && advMonthlyNum > advAmtNum
              ? 'Cannot exceed total advance amount'
              : null
          }
        />
        <SelectField
          label="Payment Mode *"
          value={advMode}
          options={ADVANCE_MODES}
          placeholder="Select Cash or Bank Payout"
          onChange={setAdvMode}
        />
        <AppInput
          label="Reason *"
          value={advReason}
          onChangeText={setAdvReason}
          placeholder="Medical, personal emergency..."
          autoCapitalize="sentences"
        />
        <AppButton
          label="Disburse Advance"
          onPress={handleSaveAdv}
          disabled={!canSaveAdv}
          loading={advSubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 18,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroAvatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  heroName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  heroMeta: {
    color: 'rgba(240,253,244,0.78)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  ratePill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  ratePillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  heroSplit: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: RADII.md,
    padding: 12,
  },
  heroStat: { flex: 1 },
  heroStatLabel: {
    color: 'rgba(240,253,244,0.72)',
    fontSize: 11,
    fontWeight: '600',
  },
  heroStatVal: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  heroDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginHorizontal: 12,
  },
  calCard: {
    gap: 12,
  },
  calMonthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  monthSummary: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    padding: 10,
  },
  monthStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  monthStatLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  monthStatVal: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.285%',
    padding: 2,
  },
  dayCell: {
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 12,
    fontWeight: '800',
  },
  dayTag: {
    fontSize: 9,
    fontWeight: '800',
    marginTop: 1,
  },
  inspectorBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  inspectorDate: {
    fontSize: 13,
    fontWeight: '800',
  },
  inspectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inspectorHours: {
    fontSize: 14,
    fontWeight: '800',
  },
  inspectorEmpty: {
    fontSize: 12,
  },
  salaryHistoryCard: {
    padding: 16,
  },
  slipRow: {
    paddingVertical: 12,
    gap: 8,
  },
  slipTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  slipMonth: {
    fontSize: 15,
    fontWeight: '800',
  },
  slipSub: {
    fontSize: 12,
    marginTop: 2,
  },
  slipNet: {
    fontSize: 16,
    fontWeight: '900',
  },
  slipMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slipMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pendingFooter: {
    borderTopWidth: 2,
    marginTop: 8,
    paddingTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pendingFooterLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  pendingFooterAmt: {
    fontSize: 20,
    fontWeight: '900',
  },
  advCard: {
    gap: 10,
  },
  advFoot: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 12,
  },
  errText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
});
