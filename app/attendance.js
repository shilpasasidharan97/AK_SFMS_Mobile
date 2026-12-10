import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarCheck2,
  CircleCheck,
  CircleX,
  Clock,
  TriangleExclamationPoint,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { useStaffStore } from '../src/store/staffStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppButton } from '../src/components/ui/AppButton';
import { DatePickerField } from '../src/components/ui/DatePickerField';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { getInitials } from '../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

const STATUS_PILLS = [
  { id: 'PRESENT', label: 'Full 12h', tone: 'success' },
  { id: 'HALF', label: 'Half 6h', tone: 'info' },
  { id: 'CUSTOM', label: 'Custom', tone: 'warning' },
  { id: 'ABSENT', label: 'Absent', tone: 'danger' },
  { id: 'LEAVE', label: 'Leave', tone: 'neutral' },
];

export default function AttendanceScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const staffList = useStaffStore((s) => s.staffList);
  const attendance = useStaffStore((s) => s.attendance);
  const loading = useStaffStore((s) => s.loading);
  const fetchStaffOverview = useStaffStore((s) => s.fetchStaffOverview);
  const bulkSaveAttendance = useStaffStore((s) => s.bulkSaveAttendance);
  const approveAttendance = useStaffStore((s) => s.approveAttendance);
  const rejectAttendance = useStaffStore((s) => s.rejectAttendance);

  const [selectedDate, setSelectedDate] = useState(getTodayLocalStr());
  const [entries, setEntries] = useState({}); // { [staffId]: { status: '', customHours: '' } }
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'ok'|'err', msg }

  useFocusEffect(
    useCallback(() => {
      fetchStaffOverview();
    }, [fetchStaffOverview])
  );

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.is_active !== false),
    [staffList]
  );

  // Records already saved for selectedDate
  const existingForDate = useMemo(() => {
    const map = {};
    for (const rec of attendance) {
      if (rec.date === selectedDate) {
        map[rec.staff_id] = rec;
      }
    }
    return map;
  }, [attendance, selectedDate]);

  // Pending approvals across ALL dates (for Owner review)
  const pendingApprovals = useMemo(() => {
    if (!isOwner) return [];
    return attendance.filter(
      (a) => a.approval_status === 'PENDING' || a.approval_status === 'PENDING_EDIT'
    );
  }, [attendance, isOwner]);

  // Re-initialize roll-call selections when date or saved records change
  // STRICT RULE: No default selection for unsaved rows!
  useEffect(() => {
    const next = {};
    for (const member of activeStaff) {
      const rec = existingForDate[member.id];
      if (rec) {
        const effectiveStatus =
          rec.approval_status === 'PENDING_EDIT' && rec.pending_status
            ? rec.pending_status
            : rec.status;
        const effectiveHours =
          rec.approval_status === 'PENDING_EDIT' && rec.pending_hours_worked !== null
            ? rec.pending_hours_worked
            : rec.hours_worked;
        next[member.id] = {
          status: effectiveStatus || '',
          customHours:
            effectiveStatus === 'CUSTOM' && effectiveHours != null
              ? String(effectiveHours)
              : '',
        };
      } else {
        next[member.id] = { status: '', customHours: '' };
      }
    }
    setEntries(next);
  }, [activeStaff, existingForDate]);

  const handleSelectStatus = (staffId, statusId) => {
    haptics.light();
    setEntries((prev) => ({
      ...prev,
      [staffId]: {
        status: statusId,
        // Never add a default value when clicking Custom!
        customHours: statusId === 'CUSTOM' ? prev[staffId]?.customHours || '' : '',
      },
    }));
  };

  const handleCustomHoursChange = (staffId, text) => {
    setEntries((prev) => ({
      ...prev,
      [staffId]: {
        ...(prev[staffId] || { status: 'CUSTOM' }),
        customHours: text,
      },
    }));
  };

  const completionStats = useMemo(() => {
    let validCount = 0;
    for (const member of activeStaff) {
      const e = entries[member.id];
      if (!e || !e.status) continue;
      if (e.status === 'CUSTOM') {
        const hrs = parseFloat(e.customHours);
        if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 24) continue;
      }
      validCount += 1;
    }
    return { validCount, total: activeStaff.length };
  }, [activeStaff, entries]);

  const canSubmit =
    activeStaff.length > 0 &&
    completionStats.validCount === completionStats.total &&
    !saving;

  const handleSave = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setBanner(null);

    const gridRecords = activeStaff.map((member) => {
      const e = entries[member.id];
      let hours = 0;
      if (e.status === 'PRESENT') {
        hours = Number(member.full_day_hours || 12);
      } else if (e.status === 'HALF') {
        hours = Number(member.half_day_hours || 6);
      } else if (e.status === 'CUSTOM') {
        hours = parseFloat(e.customHours);
      }
      return {
        staff_id: member.id,
        status: e.status,
        hours_worked: hours,
      };
    });

    const res = await bulkSaveAttendance(selectedDate, gridRecords);
    setSaving(false);
    if (res.ok) {
      haptics.success();
      setBanner({
        type: 'ok',
        msg:
          res.data?.detail ||
          (isOwner ? 'Attendance saved and approved.' : 'Submitted for Admin approval.'),
      });
    } else {
      haptics.error();
      setBanner({ type: 'err', msg: res.error });
    }
  };

  const handleApproveOne = async (rec) => {
    haptics.light();
    const res = await approveAttendance(rec.date, rec.staff_id);
    if (res.ok) haptics.success();
    else Alert.alert('Approve Failed', res.error);
  };

  const handleRejectOne = async (rec) => {
    haptics.medium();
    const res = await rejectAttendance(rec.date, rec.staff_id);
    if (res.ok) haptics.success();
    else Alert.alert('Reject Failed', res.error);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchStaffOverview();
    setRefreshing(false);
  };

  const getToneColors = (tone) => {
    if (tone === 'success') return { fg: colors.success, bg: colors.successSoft };
    if (tone === 'info') return { fg: colors.info, bg: colors.infoSoft };
    if (tone === 'warning') return { fg: colors.warning, bg: colors.warningSoft };
    if (tone === 'danger') return { fg: colors.danger, bg: colors.dangerSoft };
    return { fg: colors.textSecondary, bg: colors.surfaceAlt };
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => {
                haptics.light();
                router.back();
              }}
              style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <ArrowLeft size={20} color={colors.text} />
            </Pressable>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>Attendance</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Fast Roll-Call & Hourly Tracking
              </Text>
            </View>
          </View>
          <ThemeTogglePill />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
          {/* Owner Approval Queue */}
          {isOwner && pendingApprovals.length > 0 ? (
            <SurfaceCard style={[styles.approvalCard, { borderColor: colors.warning }]}>
              <View style={styles.approvalHead}>
                <BadgeCheck size={18} color={colors.warning} />
                <Text style={[styles.approvalTitle, { color: colors.text }]}>
                  Pending Approvals ({pendingApprovals.length})
                </Text>
              </View>
              <View style={{ gap: 10 }}>
                {pendingApprovals.slice(0, 6).map((rec) => {
                  const isEdit = rec.approval_status === 'PENDING_EDIT';
                  return (
                    <View
                      key={rec.id}
                      style={[
                        styles.pendingRow,
                        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pendingName, { color: colors.text }]}>
                          {rec.staff_name} · {formatReadableDate(rec.date)}
                        </Text>
                        <Text style={[styles.pendingDetail, { color: colors.textSecondary }]}>
                          {isEdit
                            ? `Edit: ${rec.status} (${rec.hours_worked}h) → ${rec.pending_status} (${rec.pending_hours_worked}h)`
                            : `New: ${rec.status} (${rec.hours_worked}h)`}
                        </Text>
                      </View>
                      <View style={styles.pendingBtns}>
                        <Pressable
                          onPress={() => handleApproveOne(rec)}
                          style={[styles.miniBtn, { backgroundColor: colors.successSoft }]}
                        >
                          <CircleCheck size={18} color={colors.success} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleRejectOne(rec)}
                          style={[styles.miniBtn, { backgroundColor: colors.dangerSoft }]}
                        >
                          <CircleX size={18} color={colors.danger} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            </SurfaceCard>
          ) : null}

          {/* Date Selector + Completion Counter */}
          <SurfaceCard style={styles.dateCard}>
            <View style={styles.dateTop}>
              <Badge
                label={`${completionStats.validCount} / ${completionStats.total} marked`}
                tone={
                  completionStats.validCount === completionStats.total && completionStats.total > 0
                    ? 'success'
                    : 'warning'
                }
              />
              <Text style={[styles.roleNote, { color: colors.textMuted }]}>
                {isOwner ? 'Direct Owner Save' : 'Requires Owner Approval'}
              </Text>
            </View>
            <DatePickerField
              label="Attendance Date (Future dates disabled)"
              value={selectedDate}
              onChange={(d) => {
                setBanner(null);
                setSelectedDate(d);
              }}
              disableFuture
              style={{ marginBottom: 0 }}
            />
          </SurfaceCard>

          {banner ? (
            <View
              style={[
                styles.bannerBox,
                {
                  backgroundColor:
                    banner.type === 'ok' ? colors.successSoft : colors.dangerSoft,
                  borderColor: banner.type === 'ok' ? colors.primaryBorder : colors.danger,
                },
              ]}
            >
              {banner.type === 'ok' ? (
                <CircleCheck size={18} color={colors.success} />
              ) : (
                <TriangleExclamationPoint size={18} color={colors.danger} />
              )}
              <Text
                style={[
                  styles.bannerText,
                  { color: banner.type === 'ok' ? colors.success : colors.danger },
                ]}
              >
                {banner.msg}
              </Text>
            </View>
          ) : null}

          {/* Roll-Call Staff Cards */}
          {loading && activeStaff.length === 0 ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : activeStaff.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck2 size={24} color={colors.textMuted} />}
              title="No active staff members"
              subtitle="Add active staff members in Staff Profiles to mark daily attendance."
            />
          ) : (
            activeStaff.map((member) => {
              const entry = entries[member.id] || { status: '', customHours: '' };
              const savedRec = existingForDate[member.id];
              const customNum = parseFloat(entry.customHours);
              const customInvalid =
                entry.status === 'CUSTOM' &&
                entry.customHours.trim() !== '' &&
                (!Number.isFinite(customNum) || customNum <= 0 || customNum > 24);

              return (
                <SurfaceCard key={member.id} style={styles.rollCard}>
                  <View style={styles.rollHead}>
                    <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.avatarText, { color: colors.primary }]}>
                        {getInitials(member.name)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.memberName, { color: colors.text }]}>
                        {member.name}
                      </Text>
                      <Text style={[styles.memberSub, { color: colors.textMuted }]}>
                        {member.designation}
                      </Text>
                    </View>
                    {savedRec ? (
                      <Badge
                        label={savedRec.approval_status}
                        tone={
                          savedRec.approval_status === 'APPROVED'
                            ? 'success'
                            : savedRec.approval_status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    ) : (
                      <Badge label="Not saved" tone="neutral" />
                    )}
                  </View>

                  {/* 1-Tap Status Pill Row */}
                  <View style={styles.pillsWrap}>
                    {STATUS_PILLS.map((pill) => {
                      const active = entry.status === pill.id;
                      const pal = getToneColors(pill.tone);
                      return (
                        <Pressable
                          key={pill.id}
                          onPress={() => handleSelectStatus(member.id, pill.id)}
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: active ? pal.bg : colors.surfaceAlt,
                              borderColor: active ? pal.fg : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              { color: active ? pal.fg : colors.textSecondary },
                            ]}
                          >
                            {pill.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* Inline Custom Hours Input (No default value!) */}
                  {entry.status === 'CUSTOM' ? (
                    <View style={styles.customBox}>
                      <View
                        style={[
                          styles.customInputWrap,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: customInvalid ? colors.danger : colors.warning,
                          },
                        ]}
                      >
                        <Clock size={16} color={colors.warning} />
                        <TextInput
                          value={entry.customHours}
                          onChangeText={(t) => handleCustomHoursChange(member.id, t)}
                          placeholder="Enter exact hours (e.g. 13 or 8.5)"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="decimal-pad"
                          style={[styles.customInput, TABULAR_NUMS, { color: colors.text }]}
                        />
                        <Text style={[styles.hrsUnit, { color: colors.textMuted }]}>hrs</Text>
                      </View>
                      {customInvalid ? (
                        <Text style={[styles.customErr, { color: colors.danger }]}>
                          Enter hours between 0.5 and 24
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </SurfaceCard>
              );
            })
          )}
        </ScrollView>

        {/* Sticky Bottom Save Button */}
        <View
          style={[
            styles.stickyFooter,
            {
              backgroundColor: colors.tabBarBg,
              borderTopColor: colors.tabBarBorder,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <AppButton
            label={isOwner ? 'Save & Approve Attendance' : 'Submit for Admin Approval'}
            onPress={handleSave}
            disabled={!canSubmit}
            loading={saving}
            icon={
              <CalendarCheck2
                size={18}
                color={canSubmit ? colors.primaryText : colors.textMuted}
              />
            }
          />
        </View>
      </KeyboardAvoidingView>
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
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 110,
    gap: 12,
  },
  approvalCard: {
    gap: 10,
  },
  approvalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  approvalTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
  },
  pendingName: {
    fontSize: 13,
    fontWeight: '800',
  },
  pendingDetail: {
    fontSize: 11,
    marginTop: 2,
  },
  pendingBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCard: {
    gap: 10,
  },
  dateTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleNote: {
    fontSize: 11,
    fontWeight: '700',
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  rollCard: {
    padding: 14,
    gap: 12,
  },
  rollHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '900',
  },
  memberName: {
    fontSize: 15,
    fontWeight: '800',
  },
  memberSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1.5,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  customBox: {
    gap: 4,
  },
  customInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    gap: 8,
  },
  customInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  hrsUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  customErr: {
    fontSize: 11,
    fontWeight: '700',
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
