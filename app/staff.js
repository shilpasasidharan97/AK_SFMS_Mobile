import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Briefcase,
  ChevronRight,
  Clock,
  Phone,
  Search,
  TriangleExclamationPoint,
  User,
  UserPlus,
  UsersRound,
  X,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { useStaffStore } from '../src/store/staffStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { DatePickerField } from '../src/components/ui/DatePickerField';
import { SelectField } from '../src/components/ui/SelectField';
import { SegmentControl } from '../src/components/ui/SegmentControl';
import { BottomSheetModal } from '../src/components/ui/BottomSheetModal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { formatCurrency, getInitials } from '../src/utils/formatters';
import { getTodayLocalStr } from '../src/utils/dateUtils';
import { isValidIndianPhone, isValidPersonName, normalizeIndianPhone } from '../src/utils/validators';
import { haptics } from '../src/utils/haptics';

export default function StaffListScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const router = useRouter();
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const staffList = useStaffStore((s) => s.staffList);
  const designations = useStaffStore((s) => s.designations);
  const salarySlips = useStaffStore((s) => s.salarySlips);
  const loading = useStaffStore((s) => s.loading);
  const fetchStaffOverview = useStaffStore((s) => s.fetchStaffOverview);
  const createStaff = useStaffStore((s) => s.createStaff);

  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');

  // Add Staff Bottom Sheet (no default designation, no full/half hours preview!)
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [joinDate, setJoinDate] = useState(getTodayLocalStr());
  const [hourlyRate, setHourlyRate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useFocusEffect(
    useCallback(() => {
      fetchStaffOverview();
    }, [fetchStaffOverview])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchStaffOverview();
    setRefreshing(false);
  };

  // Pending salary per staff member across all unpaid/partial slips
  const pendingByStaff = useMemo(() => {
    const map = {};
    for (const slip of salarySlips) {
      if (slip.is_paid) continue;
      const rem = Number(slip.remaining_amount || 0);
      if (rem > 0) {
        map[slip.staff_id] = (map[slip.staff_id] || 0) + rem;
      }
    }
    return map;
  }, [salarySlips]);

  const totalPendingAll = useMemo(
    () => Object.values(pendingByStaff).reduce((sum, v) => sum + v, 0),
    [pendingByStaff]
  );

  const activeCount = useMemo(
    () => staffList.filter((s) => s.is_active !== false).length,
    [staffList]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      if (statusFilter === 'ACTIVE' && !s.is_active) return false;
      if (!q) return true;
      return (
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.phone || '').includes(q) ||
        String(s.designation || '').toLowerCase().includes(q) ||
        String(s.user_username || '').toLowerCase().includes(q)
      );
    });
  }, [staffList, search, statusFilter]);

  const designationOptions = useMemo(
    () =>
      designations.map((d) => ({
        value: d.name,
        label: d.name,
        subtitle: `Access role: ${d.default_role}`,
      })),
    [designations]
  );

  const openAddSheet = () => {
    haptics.light();
    setFormError(null);
    setName('');
    setPhone('');
    setDesignation('');
    setJoinDate(getTodayLocalStr());
    setHourlyRate('');
    setAddOpen(true);
  };

  const nameValid = isValidPersonName(name);
  const phoneValid = isValidIndianPhone(phone);
  const rateNum = parseFloat(hourlyRate);
  const canSubmit =
    nameValid &&
    phoneValid &&
    designation.trim() !== '' &&
    joinDate.trim() !== '' &&
    Number.isFinite(rateNum) &&
    rateNum > 0 &&
    !submitting;

  const handleAddStaff = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setFormError(null);
    const res = await createStaff({
      name: name.trim(),
      phone: normalizeIndianPhone(phone),
      designation,
      join_date: joinDate,
      hourly_rate: rateNum.toFixed(2),
    });
    setSubmitting(false);
    if (res.ok) {
      haptics.success();
      setAddOpen(false);
    } else {
      haptics.error();
      setFormError(res.error);
    }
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
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Staff Directory</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Hourly Rates & Pending Payroll
            </Text>
          </View>
        </View>
        <ThemeTogglePill />
      </View>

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
        {/* Hero Pending Salary Card */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <Text style={styles.heroTag}>TOTAL PENDING STAFF SALARY</Text>
          <Text style={[styles.heroAmount, TABULAR_NUMS]}>
            {formatCurrency(totalPendingAll)}
          </Text>
          <View style={styles.heroRow}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Active Team</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                {activeCount} staff
              </Text>
            </View>
            <View style={styles.heroSep} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Profiles</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                {staffList.length} total
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Search + Filter */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Search size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, designation, phone..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <SegmentControl
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ACTIVE', label: `Active (${activeCount})` },
            { value: 'ALL', label: `All (${staffList.length})` },
          ]}
        />

        {/* Staff Cards */}
        {loading && staffList.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 36 }} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<UsersRound size={24} color={colors.textMuted} />}
            title="No staff members found"
            subtitle="Tap + Add Staff below to register a new hourly team member."
          />
        ) : (
          filtered.map((member) => {
            const pending = pendingByStaff[member.id] || 0;
            return (
              <Pressable
                key={member.id}
                onPress={() => {
                  haptics.light();
                  router.push(`/staff/${member.id}`);
                }}
                style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}
              >
                <SurfaceCard style={styles.staffCard}>
                  <View style={styles.staffTop}>
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: member.is_active
                            ? colors.primarySoft
                            : colors.surfaceAlt,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          { color: member.is_active ? colors.primary : colors.textMuted },
                        ]}
                      >
                        {getInitials(member.name)}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.nameRow}>
                        <Text
                          style={[styles.staffName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {member.name}
                        </Text>
                        {!member.is_active ? <Badge label="Inactive" tone="neutral" /> : null}
                      </View>
                      <View style={styles.metaRow}>
                        <Badge label={member.designation || 'Staff'} tone="info" />
                        {member.user_username ? (
                          <Text style={[styles.handleText, { color: colors.textMuted }]}>
                            @{member.user_username}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.pendingAmt,
                          TABULAR_NUMS,
                          { color: pending > 0 ? colors.danger : colors.success },
                        ]}
                      >
                        {pending > 0 ? formatCurrency(pending) : 'Settled'}
                      </Text>
                      <Text style={[styles.pendingSub, { color: colors.textMuted }]}>
                        {pending > 0 ? 'Pending pay' : 'No due'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.staffBottom, { borderTopColor: colors.border }]}>
                    <View style={styles.bottomStat}>
                      <Clock size={13} color={colors.primary} />
                      <Text style={[styles.rateText, TABULAR_NUMS, { color: colors.text }]}>
                        {formatCurrency(member.hourly_rate)}/hr
                      </Text>
                    </View>
                    <View style={styles.bottomStat}>
                      <Phone size={12} color={colors.textMuted} />
                      <Text style={[styles.phoneText, { color: colors.textSecondary }]}>
                        {member.phone}
                      </Text>
                    </View>
                    <ChevronRight size={17} color={colors.textMuted} />
                  </View>
                </SurfaceCard>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Owner Add Staff FAB */}
      {isOwner ? (
        <Pressable
          onPress={openAddSheet}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: colors.primary,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            },
            shadow.card,
          ]}
        >
          <UserPlus size={19} color={colors.primaryText} strokeWidth={2.5} />
          <Text style={[styles.fabText, { color: colors.primaryText }]}>Add Staff</Text>
        </Pressable>
      ) : null}

      {/* Add Staff Bottom Sheet */}
      <BottomSheetModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Member"
        subtitle="Login username & <firstname>12345 password are generated automatically"
      >
        {formError ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <AppInput
          label="Full Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Shilpa Sasidharan"
          autoCapitalize="words"
          leftIcon={<User size={17} color={colors.textMuted} />}
          error={name.trim().length > 0 && !nameValid ? 'Enter at least 2 letters' : null}
        />

        <AppInput
          label="Mobile Number *"
          value={phone}
          onChangeText={setPhone}
          placeholder="10-digit mobile (starts with 6–9)"
          keyboardType="phone-pad"
          leftIcon={<Phone size={17} color={colors.textMuted} />}
          error={phone.trim().length > 0 && !phoneValid ? 'Enter valid 10-digit mobile' : null}
        />

        <SelectField
          label="Designation *"
          value={designation}
          options={designationOptions}
          placeholder="Select designation"
          leftIcon={<Briefcase size={17} color={colors.textMuted} />}
          onChange={setDesignation}
        />

        <DatePickerField
          label="Join Date *"
          value={joinDate}
          onChange={setJoinDate}
          disableFuture
        />

        <AppInput
          label="Hourly Rate (₹/hr) *"
          value={hourlyRate}
          onChangeText={setHourlyRate}
          placeholder="e.g. 100"
          keyboardType="decimal-pad"
          leftIcon={<Clock size={17} color={colors.textMuted} />}
        />

        <AppButton
          label="Create Staff Profile"
          onPress={handleAddStaff}
          disabled={!canSubmit}
          loading={submitting}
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
    paddingBottom: 96,
    gap: 12,
  },
  heroBanner: {
    borderRadius: RADII.xl,
    padding: 18,
  },
  heroTag: {
    color: '#bbf7d0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 4,
    marginBottom: 14,
  },
  heroRow: {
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
  heroSep: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginHorizontal: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  staffCard: {
    padding: 14,
    gap: 12,
  },
  staffTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '900',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  staffName: {
    fontSize: 16,
    fontWeight: '800',
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  handleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  pendingAmt: {
    fontSize: 15,
    fontWeight: '900',
  },
  pendingSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  staffBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  bottomStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rateText: {
    fontSize: 13,
    fontWeight: '800',
  },
  phoneText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
    height: 52,
    borderRadius: RADII.full,
  },
  fabText: {
    fontSize: 14,
    fontWeight: '800',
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
});
