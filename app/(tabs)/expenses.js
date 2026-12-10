import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  ImageIcon,
  Paperclip,
  Plus,
  Search,
  Trash2,
  TriangleExclamationPoint,
  Wallet,
  X,
  Zap,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { useFinanceStore } from '../../src/store/financeStore';
import { appConfig } from '../../src/constants/appConfig';
import { SurfaceCard } from '../../src/components/ui/SurfaceCard';
import { Badge } from '../../src/components/ui/Badge';
import { AppInput } from '../../src/components/ui/AppInput';
import { AppButton } from '../../src/components/ui/AppButton';
import { DatePickerField } from '../../src/components/ui/DatePickerField';
import { SelectField } from '../../src/components/ui/SelectField';
import { BottomSheetModal } from '../../src/components/ui/BottomSheetModal';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../../src/constants/theme';
import { formatCurrency } from '../../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../../src/utils/dateUtils';
import { haptics } from '../../src/utils/haptics';

const resolveMediaUrl = (receiptPath) => {
  if (!receiptPath) return null;
  if (/^https?:\/\//i.test(receiptPath)) return receiptPath;
  const origin = appConfig.API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  return `${origin}${receiptPath.startsWith('/') ? '' : '/'}${receiptPath}`;
};

export default function ExpensesScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';
  const todayStr = getTodayLocalStr();

  const expenses = useFinanceStore((s) => s.expenses);
  const categories = useFinanceStore((s) => s.categories);
  const expensesLoading = useFinanceStore((s) => s.expensesLoading);
  const fetchExpenses = useFinanceStore((s) => s.fetchExpenses);
  const createExpense = useFinanceStore((s) => s.createExpense);
  const deleteExpense = useFinanceStore((s) => s.deleteExpense);

  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCatId, setFilterCatId] = useState('ALL');

  // Add Expense Bottom Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [date, setDate] = useState(todayStr);
  const [categoryId, setCategoryId] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [receiptAsset, setReceiptAsset] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Full-screen Receipt Preview Modal
  const [viewerUrl, setViewerUrl] = useState(null);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const quickCategories = useMemo(
    () => categories.filter((c) => c.show_in_quick_expense),
    [categories]
  );

  // Exclude auto-only system categories (Salaries / Vendor Payments) when adding manual expense
  const selectableCategories = useMemo(
    () =>
      categories
        .filter((c) => !['SALARIES', 'VENDOR_PAYMENTS'].includes(c.system_code || ''))
        .map((c) => ({
          value: c.id,
          label: c.name,
          subtitle: c.is_fixed && Number(c.fixed_amount) > 0
            ? `Fixed default: ${formatCurrency(c.fixed_amount)}`
            : null,
          raw: c,
        })),
    [categories]
  );

  const todayTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.date === todayStr)
        .reduce((acc, e) => acc + Number(e.amount || 0), 0),
    [expenses, todayStr]
  );

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (filterCatId !== 'ALL' && String(e.category) !== String(filterCatId)) {
        return false;
      }
      if (!q) return true;
      return (
        String(e.paid_to || '').toLowerCase().includes(q) ||
        String(e.category_name || '').toLowerCase().includes(q) ||
        String(e.description || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, filterCatId, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const item of filteredExpenses) {
      if (!map.has(item.date)) {
        map.set(item.date, { date: item.date, total: 0, items: [] });
      }
      const bucket = map.get(item.date);
      bucket.total += Number(item.amount || 0);
      bucket.items.push(item);
    }
    return Array.from(map.values());
  }, [filteredExpenses]);

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchExpenses();
    setRefreshing(false);
  };

  const openNewSheet = (quickCategory = null) => {
    haptics.light();
    setFormError(null);
    setDate(getTodayLocalStr());
    setPaidTo('');
    setDescription('');
    setReceiptAsset(null);
    if (quickCategory) {
      setCategoryId(quickCategory.id);
      setAmount(
        quickCategory.is_fixed && Number(quickCategory.fixed_amount) > 0
          ? String(quickCategory.fixed_amount)
          : ''
      );
    } else {
      setCategoryId('');
      setAmount('');
    }
    setSheetOpen(true);
  };

  const handleCaptureCamera = async () => {
    haptics.light();
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Permission Needed', 'Please allow camera access in phone settings to snap receipts.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.72,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets?.[0]) {
      setReceiptAsset(result.assets[0]);
      haptics.success();
    }
  };

  const handlePickGallery = async () => {
    haptics.light();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Gallery Permission Needed', 'Please allow photo library access to attach receipts.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.72,
    });
    if (!result.canceled && result.assets?.[0]) {
      setReceiptAsset(result.assets[0]);
      haptics.success();
    }
  };

  const amountNum = parseFloat(amount);
  const canSubmit =
    date.trim() !== '' &&
    String(categoryId).trim() !== '' &&
    paidTo.trim().length >= 2 &&
    Number.isFinite(amountNum) &&
    amountNum > 0 &&
    !submitting;

  const handleSaveExpense = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setFormError(null);
    const res = await createExpense(
      {
        date,
        category: categoryId,
        paid_to: paidTo.trim(),
        amount: amountNum.toFixed(2),
        description: description.trim(),
      },
      receiptAsset
    );
    setSubmitting(false);
    if (res.ok) {
      haptics.success();
      setSheetOpen(false);
    } else {
      haptics.error();
      setFormError(res.error);
    }
  };

  const handleDelete = (item) => {
    haptics.medium();
    Alert.alert(
      'Delete Expense',
      `Delete ${formatCurrency(item.amount)} paid to "${item.paid_to}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteExpense(item.id);
            if (res.ok) {
              haptics.success();
            } else {
              haptics.error();
              Alert.alert('Cannot Delete', res.error);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Expenses</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Quick entries & receipt capture
          </Text>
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
        {/* Top Summary Strip */}
        <SurfaceCard style={styles.summaryStrip}>
          <View style={styles.summaryBlock}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
              Today's Spend
            </Text>
            <Text style={[styles.summaryVal, TABULAR_NUMS, { color: colors.danger }]}>
              {formatCurrency(todayTotal)}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryBlock}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
              Filtered Records
            </Text>
            <Text style={[styles.summaryVal, TABULAR_NUMS, { color: colors.text }]}>
              {filteredExpenses.length}
            </Text>
          </View>
        </SurfaceCard>

        {/* 1-Tap Quick Expense Carousel */}
        {quickCategories.length > 0 ? (
          <View>
            <View style={styles.quickHeader}>
              <Zap size={14} color={colors.warning} />
              <Text style={[styles.quickTitle, { color: colors.textSecondary }]}>
                1-TAP QUICK EXPENSE
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickChipsRow}
            >
              {quickCategories.map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => openNewSheet(cat)}
                  style={({ pressed }) => [
                    styles.quickChip,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.primaryBorder,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Plus size={14} color={colors.primary} />
                  <Text style={[styles.quickChipText, { color: colors.text }]}>
                    {cat.name}
                  </Text>
                  {cat.is_fixed && Number(cat.fixed_amount) > 0 ? (
                    <Text style={[styles.quickChipAmt, TABULAR_NUMS, { color: colors.primary }]}>
                      {formatCurrency(cat.fixed_amount)}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Search + Category Filter Pills */}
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
            placeholder="Search payee, category, note..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <FilterPill
            label="All"
            active={filterCatId === 'ALL'}
            onPress={() => setFilterCatId('ALL')}
            colors={colors}
          />
          {categories.map((cat) => (
            <FilterPill
              key={cat.id}
              label={cat.name}
              active={String(filterCatId) === String(cat.id)}
              onPress={() => setFilterCatId(cat.id)}
              colors={colors}
            />
          ))}
        </ScrollView>

        {/* Daily-Grouped Banking-Style Expense Feed */}
        {expensesLoading && expenses.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
        ) : groupedByDate.length === 0 ? (
          <EmptyState
            icon={<Wallet size={24} color={colors.textMuted} />}
            title="No expenses found"
            subtitle="Tap the + button below to record an expense or snap a receipt photo."
          />
        ) : (
          groupedByDate.map((group) => (
            <View key={group.date} style={styles.dateGroup}>
              <View style={styles.groupHeader}>
                <Text style={[styles.groupDate, { color: colors.textSecondary }]}>
                  {group.date === todayStr ? 'Today' : formatReadableDate(group.date)}
                </Text>
                <Text style={[styles.groupTotal, TABULAR_NUMS, { color: colors.danger }]}>
                  -{formatCurrency(group.total)}
                </Text>
              </View>

              <SurfaceCard padded={false} style={{ overflow: 'hidden' }}>
                {group.items.map((item, idx) => {
                  const receiptUrl = resolveMediaUrl(item.receipt);
                  const isLinked = Boolean(item.vendor_payment || item.purchase);
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.txRow,
                        idx > 0
                          ? { borderTopWidth: 1, borderTopColor: colors.border }
                          : null,
                      ]}
                    >
                      <View
                        style={[
                          styles.txAvatar,
                          { backgroundColor: colors.dangerSoft },
                        ]}
                      >
                        <Wallet size={17} color={colors.danger} />
                      </View>

                      <View style={styles.txBody}>
                        <Text
                          style={[styles.txTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {item.paid_to}
                        </Text>
                        <View style={styles.txMetaRow}>
                          <Badge label={item.category_name || 'Expense'} tone="neutral" />
                          {receiptUrl ? (
                            <Pressable
                              onPress={() => {
                                haptics.light();
                                setViewerUrl(receiptUrl);
                              }}
                              style={[
                                styles.receiptPill,
                                { backgroundColor: colors.infoSoft },
                              ]}
                            >
                              <Paperclip size={11} color={colors.info} />
                              <Text style={[styles.receiptPillText, { color: colors.info }]}>
                                Receipt
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                        {item.description ? (
                          <Text
                            style={[styles.txDesc, { color: colors.textMuted }]}
                            numberOfLines={1}
                          >
                            {item.description}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.txRight}>
                        <Text
                          style={[
                            styles.txAmount,
                            TABULAR_NUMS,
                            { color: colors.danger },
                          ]}
                        >
                          -{formatCurrency(item.amount)}
                        </Text>
                        {isOwner && !isLinked ? (
                          <Pressable
                            onPress={() => handleDelete(item)}
                            hitSlop={8}
                            style={styles.txDeleteBtn}
                          >
                            <Trash2 size={14} color={colors.textMuted} />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </SurfaceCard>
            </View>
          ))
        )}
      </ScrollView>

      {/* Thumb-Zone Floating Action Button */}
      <Pressable
        onPress={() => openNewSheet(null)}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.primary,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
          shadow.card,
        ]}
      >
        <Plus size={20} color={colors.primaryText} strokeWidth={2.8} />
        <Text style={[styles.fabText, { color: colors.primaryText }]}>Add Expense</Text>
      </Pressable>

      {/* Add Expense Slide-Up Bottom Sheet */}
      <BottomSheetModal
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Record Expense"
        subtitle="Attach a receipt photo directly from your camera"
      >
        {formError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <DatePickerField
          label="Expense Date *"
          value={date}
          onChange={setDate}
          disableFuture
        />

        <SelectField
          label="Category *"
          value={categoryId}
          options={selectableCategories}
          placeholder="Select expense category"
          searchable
          onChange={(val, opt) => {
            setCategoryId(val);
            if (opt?.raw?.is_fixed && Number(opt.raw.fixed_amount) > 0 && !amount) {
              setAmount(String(opt.raw.fixed_amount));
            }
          }}
        />

        <AppInput
          label="Paid To *"
          value={paidTo}
          onChangeText={setPaidTo}
          placeholder="Shop, electricity board, person..."
          autoCapitalize="words"
        />

        <AppInput
          label="Amount (₹) *"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <AppInput
          label="Description (Optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="Short note about this expense..."
          autoCapitalize="sentences"
        />

        {/* Camera-First Receipt Attachment */}
        <Text style={[styles.receiptLabel, { color: colors.textSecondary }]}>
          Receipt Photo (Optional)
        </Text>
        {receiptAsset ? (
          <View
            style={[
              styles.previewCard,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.primaryBorder },
            ]}
          >
            <Image
              source={{ uri: receiptAsset.uri }}
              style={styles.previewThumb}
              resizeMode="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.previewTitle, { color: colors.text }]}>
                Receipt attached
              </Text>
              <Text style={[styles.previewSub, { color: colors.textMuted }]} numberOfLines={1}>
                {receiptAsset.fileName || 'Camera photo ready'}
              </Text>
            </View>
            <Pressable
              onPress={() => setReceiptAsset(null)}
              style={[styles.removeReceiptBtn, { backgroundColor: colors.dangerSoft }]}
            >
              <X size={16} color={colors.danger} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.cameraRow}>
            <Pressable
              onPress={handleCaptureCamera}
              style={[
                styles.cameraBtn,
                { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
              ]}
            >
              <Camera size={18} color={colors.primary} />
              <Text style={[styles.cameraBtnText, { color: colors.primary }]}>
                Snap Camera
              </Text>
            </Pressable>
            <Pressable
              onPress={handlePickGallery}
              style={[
                styles.cameraBtn,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <ImageIcon size={18} color={colors.textSecondary} />
              <Text style={[styles.cameraBtnText, { color: colors.text }]}>
                Pick Gallery
              </Text>
            </Pressable>
          </View>
        )}

        <AppButton
          label="Save Expense"
          onPress={handleSaveExpense}
          disabled={!canSubmit}
          loading={submitting}
          style={{ marginTop: 18 }}
        />
      </BottomSheetModal>

      {/* Full-Screen Receipt Viewer */}
      <Modal
        visible={Boolean(viewerUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerUrl(null)}
      >
        <View style={styles.viewerBackdrop}>
          <SafeAreaView style={styles.viewerSafe}>
            <Pressable
              onPress={() => setViewerUrl(null)}
              style={styles.viewerClose}
            >
              <X size={22} color="#ffffff" />
            </Pressable>
            {viewerUrl ? (
              <Image
                source={{ uri: viewerUrl }}
                style={styles.viewerImage}
                resizeMode="contain"
              />
            ) : null}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function FilterPill({ label, active, onPress, colors }) {
  return (
    <Pressable
      onPress={() => {
        haptics.light();
        onPress();
      }}
      style={[
        styles.filterPill,
        {
          backgroundColor: active ? colors.primary : colors.surface,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.filterPillText,
          { color: active ? colors.primaryText : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
  title: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 96,
    gap: 14,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  summaryBlock: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  summaryVal: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 3,
  },
  summaryDivider: {
    width: 1,
    height: 34,
  },
  quickHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  quickTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  quickChipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickChipAmt: {
    fontSize: 12,
    fontWeight: '800',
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
  filterRow: {
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  dateGroup: {
    gap: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  groupDate: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  groupTotal: {
    fontSize: 12,
    fontWeight: '800',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  txAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txBody: {
    flex: 1,
    gap: 4,
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  txMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receiptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  receiptPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  txDesc: {
    fontSize: 12,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '900',
  },
  txDeleteBtn: {
    padding: 4,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  receiptLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  cameraRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cameraBtn: {
    flex: 1,
    height: 50,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cameraBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  previewThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 12,
    marginTop: 2,
  },
  removeReceiptBtn: {
    width: 34,
    height: 34,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
  },
  viewerSafe: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerClose: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '94%',
    height: '76%',
  },
});
