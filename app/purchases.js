import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Building2,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  TriangleExclamationPoint,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { useFinanceStore } from '../src/store/financeStore';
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
import { formatCurrency } from '../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

const TYPE_OPTIONS = [
  { value: 'Supplier', label: 'Supplier Purchase', subtitle: 'Link to a registered vendor ledger' },
  { value: 'Shop', label: 'Shop / Market Purchase', subtitle: 'Ad-hoc local purchase' },
];

const MODE_OPTIONS = [
  { value: 'CASH', label: 'Cash', subtitle: 'Paid from shop cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI transfer' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout', subtitle: 'Direct bank transfer' },
  { value: 'CREDIT', label: 'Credit (Pay Later)', subtitle: 'Unpaid / due to supplier' },
];

const MODE_LABELS = {
  CASH: 'Cash',
  GPAY: 'GPay',
  BANK_TRANSFER: 'Bank',
  CREDIT: 'Credit',
};

export default function PurchasesScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const router = useRouter();
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const purchases = useFinanceStore((s) => s.purchases);
  const vendors = useFinanceStore((s) => s.vendors);
  const purchasesLoading = useFinanceStore((s) => s.purchasesLoading);
  const fetchPurchases = useFinanceStore((s) => s.fetchPurchases);
  const createPurchase = useFinanceStore((s) => s.createPurchase);
  const deletePurchase = useFinanceStore((s) => s.deletePurchase);

  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Add Purchase Sheet State (zero pre-selected dropdowns!)
  const [sheetOpen, setSheetOpen] = useState(false);
  const [date, setDate] = useState(getTodayLocalStr());
  const [purchaseType, setPurchaseType] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [purchasedFrom, setPurchasedFrom] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('');
  const [initialPaid, setInitialPaid] = useState('');
  const [addToExpenseChoice, setAddToExpenseChoice] = useState(''); // 'YES' | 'NO' | ''
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const totals = useMemo(() => {
    return purchases.reduce(
      (acc, p) => {
        acc.total += Number(p.amount || 0);
        acc.paid += Number(p.amount_paid || 0);
        acc.due += Number(p.remaining_amount || 0);
        return acc;
      },
      { total: 0, paid: 0, due: 0 }
    );
  }, [purchases]);

  const filtered = useMemo(() => {
    if (statusFilter === 'DUE') {
      return purchases.filter((p) => Number(p.remaining_amount || 0) > 0);
    }
    if (statusFilter === 'PAID') {
      return purchases.filter((p) => Number(p.remaining_amount || 0) <= 0);
    }
    return purchases;
  }, [purchases, statusFilter]);

  const vendorOptions = useMemo(
    () =>
      vendors.map((v) => ({
        value: v.id,
        label: v.name,
        subtitle: v.company_name || v.vendor_type_name || v.phone || null,
      })),
    [vendors]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchPurchases();
    setRefreshing(false);
  };

  const openSheet = () => {
    haptics.light();
    setFormError(null);
    setDate(getTodayLocalStr());
    setPurchaseType('');
    setVendorId('');
    setPurchasedFrom('');
    setDescription('');
    setAmount('');
    setPaymentMode('');
    setInitialPaid('');
    setAddToExpenseChoice('');
    setNote('');
    setSheetOpen(true);
  };

  const amountNum = parseFloat(amount);
  const hasPartialInput = purchaseType === 'Supplier' && paymentMode !== 'CREDIT' && initialPaid.trim() !== '';
  const paidNowNum =
    paymentMode === 'CREDIT'
      ? 0
      : hasPartialInput
        ? parseFloat(initialPaid)
        : amountNum;

  const partialInvalid =
    hasPartialInput &&
    (!Number.isFinite(paidNowNum) || paidNowNum < 0 || paidNowNum > amountNum);

  const needsExpenseChoice =
    paymentMode !== '' && paymentMode !== 'CREDIT' && Number.isFinite(paidNowNum) && paidNowNum > 0;

  const sourceValid =
    (purchaseType === 'Supplier' && String(vendorId).trim() !== '') ||
    (purchaseType === 'Shop' && purchasedFrom.trim().length >= 2);

  const canSubmit =
    date.trim() !== '' &&
    purchaseType !== '' &&
    sourceValid &&
    description.trim().length >= 2 &&
    Number.isFinite(amountNum) &&
    amountNum > 0 &&
    paymentMode !== '' &&
    !partialInvalid &&
    (!needsExpenseChoice || addToExpenseChoice === 'YES' || addToExpenseChoice === 'NO') &&
    !submitting;

  const handleSave = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setFormError(null);

    const payload = {
      date,
      type: purchaseType,
      description: description.trim(),
      amount: amountNum.toFixed(2),
      payment_mode: paymentMode,
      add_to_expense: needsExpenseChoice ? addToExpenseChoice === 'YES' : false,
      note: note.trim(),
    };

    if (purchaseType === 'Supplier') {
      payload.vendor = vendorId;
      if (paymentMode !== 'CREDIT' && initialPaid.trim() !== '') {
        payload.initial_paid_amount = paidNowNum.toFixed(2);
      }
    } else {
      payload.purchased_from = purchasedFrom.trim();
    }

    const res = await createPurchase(payload);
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
      'Delete Purchase',
      `Delete "${item.description}" (${formatCurrency(item.amount)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deletePurchase(item.id);
            if (res.ok) haptics.success();
            else {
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
      {/* Stack Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => {
              haptics.light();
              router.back();
            }}
            style={[
              styles.backBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Purchases</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Suppliers, Stock & Payables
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
        {/* Total Amount Need to Pay Hero Banner */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <Text style={styles.heroLabel}>TOTAL AMOUNT NEED TO PAY</Text>
          <Text style={[styles.heroAmount, TABULAR_NUMS]}>
            {formatCurrency(totals.due)}
          </Text>
          <View style={styles.heroRow}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Purchased</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                {formatCurrency(totals.total)}
              </Text>
            </View>
            <View style={styles.heroSep} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Paid</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                {formatCurrency(totals.paid)}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <SegmentControl
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ALL', label: `All (${purchases.length})` },
            { value: 'DUE', label: 'Pending Due' },
            { value: 'PAID', label: 'Paid' },
          ]}
        />

        {purchasesLoading && purchases.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 36 }} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={24} color={colors.textMuted} />}
            title="No purchases found"
            subtitle="Tap + Log Purchase below to record a supplier or shop purchase."
          />
        ) : (
          filtered.map((item) => {
            const total = Number(item.amount || 0);
            const paid = Number(item.amount_paid || 0);
            const rem = Number(item.remaining_amount || 0);
            const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
            const statusTone =
              item.payment_status === 'PAID'
                ? 'success'
                : item.payment_status === 'PARTIAL'
                  ? 'warning'
                  : 'danger';
            const sourceTitle =
              item.vendor_name || item.supplier_name || item.purchased_from || 'Purchase';

            return (
              <SurfaceCard key={item.id} style={styles.purchaseCard}>
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.iconTile,
                      {
                        backgroundColor:
                          item.type === 'Supplier' ? colors.infoSoft : colors.warningSoft,
                      },
                    ]}
                  >
                    {item.type === 'Supplier' ? (
                      <Building2 size={18} color={colors.info} />
                    ) : (
                      <Store size={18} color={colors.warning} />
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sourceName, { color: colors.text }]} numberOfLines={1}>
                      {sourceTitle}
                    </Text>
                    <Text style={[styles.descText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {item.description}
                    </Text>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {formatReadableDate(item.date)}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[styles.amountVal, TABULAR_NUMS, { color: colors.text }]}>
                      {formatCurrency(total)}
                    </Text>
                    <Badge label={item.payment_status} tone={statusTone} />
                  </View>
                </View>

                {/* Payment Progress Bar */}
                <View style={styles.progressSection}>
                  <View style={[styles.progressTrack, { backgroundColor: colors.surfaceAlt }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor:
                            rem <= 0 ? colors.success : paid > 0 ? colors.warning : colors.danger,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.progressLabels}>
                    <Text style={[styles.progressText, TABULAR_NUMS, { color: colors.textSecondary }]}>
                      Paid {formatCurrency(paid)}
                    </Text>
                    {rem > 0 ? (
                      <Text style={[styles.progressText, TABULAR_NUMS, { color: colors.danger }]}>
                        Due {formatCurrency(rem)}
                      </Text>
                    ) : (
                      <Text style={[styles.progressText, { color: colors.success }]}>
                        Settled
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <View style={styles.badgesRow}>
                    <Badge label={MODE_LABELS[item.payment_mode] || item.payment_mode} tone="neutral" />
                    {item.add_to_expense ? (
                      <Badge label="In Expense" tone="info" />
                    ) : null}
                  </View>
                  {isOwner ? (
                    <Pressable onPress={() => handleDelete(item)} hitSlop={8}>
                      <Trash2 size={15} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              </SurfaceCard>
            );
          })
        )}
      </ScrollView>

      {/* Thumb-Zone FAB */}
      <Pressable
        onPress={openSheet}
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
        <Text style={[styles.fabText, { color: colors.primaryText }]}>Log Purchase</Text>
      </Pressable>

      {/* Log Purchase Bottom Sheet */}
      <BottomSheetModal
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Log Purchase"
        subtitle="Track supplier stock or ad-hoc shop purchases"
      >
        {formError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <DatePickerField label="Purchase Date *" value={date} onChange={setDate} disableFuture />

        <SelectField
          label="Purchase Type *"
          value={purchaseType}
          options={TYPE_OPTIONS}
          placeholder="Choose Supplier or Shop purchase"
          onChange={(val) => {
            setPurchaseType(val);
            setVendorId('');
            setPurchasedFrom('');
            setInitialPaid('');
          }}
        />

        {purchaseType === 'Supplier' ? (
          <SelectField
            label="Vendor *"
            value={vendorId}
            options={vendorOptions}
            placeholder="Select registered vendor"
            searchable
            onChange={setVendorId}
          />
        ) : null}

        {purchaseType === 'Shop' ? (
          <AppInput
            label="Purchased From *"
            value={purchasedFrom}
            onChangeText={setPurchasedFrom}
            placeholder="Local shop or market name"
            autoCapitalize="words"
          />
        ) : null}

        <AppInput
          label="Item / Description *"
          value={description}
          onChangeText={setDescription}
          placeholder="What was purchased?"
          autoCapitalize="sentences"
        />

        <AppInput
          label="Total Amount (₹) *"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <SelectField
          label="Payment Mode *"
          value={paymentMode}
          options={MODE_OPTIONS}
          placeholder="Choose payment mode"
          onChange={(val) => {
            setPaymentMode(val);
            if (val === 'CREDIT') {
              setInitialPaid('');
              setAddToExpenseChoice('');
            }
          }}
        />

        {purchaseType === 'Supplier' && paymentMode !== '' && paymentMode !== 'CREDIT' ? (
          <AppInput
            label="Amount Paid Now (Optional — leave blank for full)"
            value={initialPaid}
            onChangeText={setInitialPaid}
            placeholder={`Full amount (${amount || '0'})`}
            keyboardType="decimal-pad"
            error={partialInvalid ? 'Must be between 0 and total purchase amount' : null}
          />
        ) : null}

        {needsExpenseChoice ? (
          <View style={styles.choiceBlock}>
            <Text style={[styles.choiceLabel, { color: colors.textSecondary }]}>
              Add to Today's Expense? *
            </Text>
            <View style={styles.choiceRow}>
              {[
                { id: 'YES', label: 'Yes, Add to Expense' },
                { id: 'NO', label: 'No, Ledger Only' },
              ].map((opt) => {
                const active = addToExpenseChoice === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      haptics.light();
                      setAddToExpenseChoice(opt.id);
                    }}
                    style={[
                      styles.choiceBtn,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceBtnText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <AppInput
          label="Note (Optional)"
          value={note}
          onChangeText={setNote}
          placeholder="Invoice number or remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Save Purchase"
          onPress={handleSave}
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
    gap: 14,
  },
  heroBanner: {
    borderRadius: RADII.xl,
    padding: 18,
  },
  heroLabel: {
    color: '#bbf7d0',
    fontSize: 11,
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
  purchaseCard: {
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceName: {
    fontSize: 15,
    fontWeight: '800',
  },
  descText: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  amountVal: {
    fontSize: 16,
    fontWeight: '900',
  },
  progressSection: {
    gap: 5,
  },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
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
  choiceBlock: {
    marginBottom: 14,
  },
  choiceLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  choiceBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
