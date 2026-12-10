import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Briefcase,
  Clock,
  History,
  Plus,
  Shield,
  Tag,
  Trash2,
  TriangleExclamationPoint,
  User,
  UserPlus,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { useOpsStore } from '../src/store/opsStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { SelectField } from '../src/components/ui/SelectField';
import { SegmentControl } from '../src/components/ui/SegmentControl';
import { BottomSheetModal } from '../src/components/ui/BottomSheetModal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { formatCurrency, getInitials } from '../src/utils/formatters';
import { isValidPersonName } from '../src/utils/validators';
import { haptics } from '../src/utils/haptics';

export default function SettingsScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isOwner = currentUser?.role === 'OWNER';

  const users = useOpsStore((s) => s.users);
  const designations = useOpsStore((s) => s.designations);
  const categories = useOpsStore((s) => s.categories);
  const auditLogs = useOpsStore((s) => s.auditLogs);
  const loading = useOpsStore((s) => s.adminLoading);
  const fetchAdminSettings = useOpsStore((s) => s.fetchAdminSettings);
  const createUserAccount = useOpsStore((s) => s.createUserAccount);
  const toggleUserActive = useOpsStore((s) => s.toggleUserActive);
  const createCategory = useOpsStore((s) => s.createCategory);
  const deleteCategory = useOpsStore((s) => s.deleteCategory);

  const [tab, setTab] = useState('users'); // 'users' | 'categories' | 'audit'
  const [refreshing, setRefreshing] = useState(false);

  // Add User Sheet
  const [userSheetOpen, setUserSheetOpen] = useState(false);
  const [uName, setUName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uDesignationId, setUDesignationId] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uSubmitting, setUSubmitting] = useState(false);
  const [uErr, setUErr] = useState(null);

  // Add Category Sheet
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catFixed, setCatFixed] = useState(false);
  const [catFixedAmt, setCatFixedAmt] = useState('');
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catErr, setCatErr] = useState(null);

  useFocusEffect(
    useCallback(() => {
      if (isOwner) {
        fetchAdminSettings();
      }
    }, [isOwner, fetchAdminSettings])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchAdminSettings();
    setRefreshing(false);
  };

  const designationOptions = useMemo(
    () =>
      designations.map((d) => ({
        value: d.id,
        label: d.name,
        subtitle: `Access role: ${d.default_role}`,
      })),
    [designations]
  );

  // Add User
  const openUserSheet = () => {
    haptics.light();
    setUErr(null);
    setUName('');
    setUUsername('');
    setUDesignationId('');
    setUEmail('');
    setUserSheetOpen(true);
  };

  const canSaveUser =
    isValidPersonName(uName) &&
    uUsername.trim().length >= 3 &&
    String(uDesignationId).trim() !== '' &&
    !uSubmitting;

  const handleCreateUser = async () => {
    if (!canSaveUser) return;
    setUSubmitting(true);
    setUErr(null);
    const res = await createUserAccount({
      name: uName.trim(),
      username: uUsername.trim(),
      designation: uDesignationId,
      email: uEmail.trim(),
    });
    setUSubmitting(false);
    if (res.ok) {
      haptics.success();
      setUserSheetOpen(false);
      const firstToken = uName.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      Alert.alert(
        'User Created',
        `Account @${uUsername.trim()} is ready.\nInitial password: ${firstToken || uUsername.trim().toLowerCase()}12345`
      );
    } else {
      haptics.error();
      setUErr(res.error);
    }
  };

  const handleToggleUser = async (u) => {
    haptics.light();
    const res = await toggleUserActive(u.id, !u.is_active);
    if (!res.ok) {
      haptics.error();
      Alert.alert('Update Failed', res.error);
    }
  };

  // Add Category
  const openCatSheet = () => {
    haptics.light();
    setCatErr(null);
    setCatName('');
    setCatFixed(false);
    setCatFixedAmt('');
    setCatSheetOpen(true);
  };

  const catAmtNum = parseFloat(catFixedAmt);
  const canSaveCat =
    catName.trim().length >= 2 &&
    (!catFixed || (Number.isFinite(catAmtNum) && catAmtNum > 0)) &&
    !catSubmitting;

  const handleCreateCat = async () => {
    if (!canSaveCat) return;
    setCatSubmitting(true);
    setCatErr(null);
    const res = await createCategory({
      name: catName.trim(),
      is_fixed: catFixed,
      fixed_amount: catFixed ? catAmtNum : 0,
    });
    setCatSubmitting(false);
    if (res.ok) {
      haptics.success();
      setCatSheetOpen(false);
    } else {
      haptics.error();
      setCatErr(res.error);
    }
  };

  const confirmDeleteCat = (cat) => {
    haptics.medium();
    Alert.alert('Delete Category', `Delete "${cat.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteCategory(cat.id);
          if (res.ok) haptics.success();
          else Alert.alert('Cannot Delete', res.error);
        },
      },
    ]);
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
            <Text style={[styles.title, { color: colors.text }]}>Shop Admin</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Users, Categories & Audit Trail
            </Text>
          </View>
        </View>
        <ThemeTogglePill />
      </View>

      {!isOwner ? (
        <View style={{ padding: 20 }}>
          <EmptyState
            icon={<Shield size={24} color={colors.warning} />}
            title="Owner Access Required"
            subtitle="User accounts, expense categories, and audit logs are managed by Shop Owners."
          />
        </View>
      ) : (
        <>
          <View style={styles.segWrap}>
            <SegmentControl
              value={tab}
              onChange={setTab}
              options={[
                { value: 'users', label: `Users (${users.length})` },
                { value: 'categories', label: `Categories (${categories.length})` },
                { value: 'audit', label: 'Audit Log' },
              ]}
            />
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
            {loading && users.length === 0 ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 36 }} />
            ) : tab === 'users' ? (
              users.map((u) => {
                const isOwnerRow = u.role === 'OWNER';
                const canToggle = !isOwnerRow && u.id !== currentUser?.id;
                return (
                  <SurfaceCard key={u.id} style={styles.rowCard}>
                    <View style={styles.rowTop}>
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor: isOwnerRow
                              ? colors.primarySoft
                              : colors.infoSoft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.avatarText,
                            { color: isOwnerRow ? colors.primary : colors.info },
                          ]}
                        >
                          {getInitials(u.name || u.username)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>
                          {u.name || u.username}
                        </Text>
                        <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                          @{u.username}
                        </Text>
                        <Badge
                          label={u.designation_name || u.role}
                          tone={isOwnerRow ? 'primary' : 'info'}
                          style={{ marginTop: 5 }}
                        />
                      </View>

                      {canToggle ? (
                        <Switch
                          value={Boolean(u.is_active)}
                          onValueChange={() => handleToggleUser(u)}
                          trackColor={{ false: colors.borderStrong, true: colors.primary }}
                          thumbColor="#ffffff"
                        />
                      ) : (
                        <Badge
                          label={isOwnerRow ? 'Super Admin' : 'Active'}
                          tone="neutral"
                        />
                      )}
                    </View>
                  </SurfaceCard>
                );
              })
            ) : tab === 'categories' ? (
              categories.map((cat) => (
                <SurfaceCard key={cat.id} style={styles.rowCard}>
                  <View style={styles.catRow}>
                    <View style={[styles.catIcon, { backgroundColor: colors.primarySoft }]}>
                      <Tag size={16} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: colors.text }]}>{cat.name}</Text>
                      <View style={styles.catBadges}>
                        {cat.is_system ? <Badge label="System Locked" tone="warning" /> : null}
                        {cat.show_in_quick_expense ? <Badge label="Quick Chip" tone="info" /> : null}
                        {cat.is_fixed ? (
                          <Badge label={`Fixed ${formatCurrency(cat.fixed_amount)}`} tone="success" />
                        ) : null}
                      </View>
                    </View>
                    {!cat.is_system ? (
                      <Pressable onPress={() => confirmDeleteCat(cat)} hitSlop={8}>
                        <Trash2 size={16} color={colors.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>
                </SurfaceCard>
              ))
            ) : auditLogs.length === 0 ? (
              <EmptyState
                icon={<History size={24} color={colors.textMuted} />}
                title="No audit activity yet"
                subtitle="Actions across Billing, Expenses, Purchases, Staff, and Users appear here."
              />
            ) : (
              auditLogs.map((log) => (
                <SurfaceCard key={log.id} style={styles.auditCard}>
                  <View style={styles.auditTop}>
                    <Badge label={log.model_name || 'System'} tone="neutral" />
                    <View style={styles.auditTimeRow}>
                      <Clock size={11} color={colors.textMuted} />
                      <Text style={[styles.auditTime, TABULAR_NUMS, { color: colors.textMuted }]}>
                        {new Date(log.timestamp).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.auditAction, { color: colors.text }]}>{log.action}</Text>
                  <Text style={[styles.auditActor, { color: colors.textSecondary }]}>
                    {log.user_name || 'System'} ({log.user_role || 'SYSTEM'})
                  </Text>
                </SurfaceCard>
              ))
            )}
          </ScrollView>

          {/* Context FAB for Users / Categories */}
          {tab === 'users' || tab === 'categories' ? (
            <Pressable
              onPress={tab === 'users' ? openUserSheet : openCatSheet}
              style={({ pressed }) => [
                styles.fab,
                {
                  backgroundColor: colors.primary,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                },
                shadow.card,
              ]}
            >
              {tab === 'users' ? (
                <UserPlus size={19} color={colors.primaryText} />
              ) : (
                <Plus size={20} color={colors.primaryText} strokeWidth={2.8} />
              )}
              <Text style={[styles.fabText, { color: colors.primaryText }]}>
                {tab === 'users' ? 'Add User' : 'Add Category'}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}

      {/* Create User Account Bottom Sheet */}
      <BottomSheetModal
        visible={userSheetOpen}
        onClose={() => setUserSheetOpen(false)}
        title="Create Staff Login"
        subtitle="Password auto-generates as <firstname>12345 (stored securely as hash)"
      >
        {uErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{uErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Full Name *"
          value={uName}
          onChangeText={setUName}
          placeholder="e.g. Shilpa Sasidharan"
          autoCapitalize="words"
          leftIcon={<User size={17} color={colors.textMuted} />}
        />
        <AppInput
          label="Username *"
          value={uUsername}
          onChangeText={setUUsername}
          placeholder="Login username (min 3 chars)"
          autoCapitalize="none"
        />
        <SelectField
          label="Designation (Role) *"
          value={uDesignationId}
          options={designationOptions}
          placeholder="Select designation"
          leftIcon={<Briefcase size={17} color={colors.textMuted} />}
          onChange={setUDesignationId}
        />
        <AppInput
          label="Email (Optional)"
          value={uEmail}
          onChangeText={setUEmail}
          placeholder="Optional email address"
          keyboardType="email-address"
        />
        <AppButton
          label="Create Account"
          onPress={handleCreateUser}
          disabled={!canSaveUser}
          loading={uSubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Create Expense Category Bottom Sheet */}
      <BottomSheetModal
        visible={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        title="New Expense Category"
      >
        {catErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{catErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Category Name *"
          value={catName}
          onChangeText={setCatName}
          placeholder="e.g. Tea & Snacks, Packaging..."
          autoCapitalize="words"
          leftIcon={<Tag size={17} color={colors.textMuted} />}
        />

        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>
            Fixed Default Amount?
          </Text>
          <Switch
            value={catFixed}
            onValueChange={setCatFixed}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        {catFixed ? (
          <AppInput
            label="Fixed Amount (₹) *"
            value={catFixedAmt}
            onChangeText={setCatFixedAmt}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        ) : null}

        <AppButton
          label="Save Category"
          onPress={handleCreateCat}
          disabled={!canSaveCat}
          loading={catSubmitting}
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
  segWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 96,
    gap: 10,
  },
  rowCard: {
    padding: 14,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '900',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  auditCard: {
    padding: 14,
    gap: 6,
  },
  auditTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  auditTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  auditTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  auditAction: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  auditActor: {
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
