import React, { useCallback, useMemo, useState } from 'react';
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowUpRight,
  Building,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  TriangleExclamationPoint,
  User,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { usePartyStore } from '../../src/store/partyStore';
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
import { formatCurrency } from '../../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../../src/utils/dateUtils';
import { isValidIndianPhone, isValidPersonName, normalizeIndianPhone } from '../../src/utils/validators';
import { haptics } from '../../src/utils/haptics';

const PURCHASE_MODES = [
  { value: 'CREDIT', label: 'Credit (Pay Later)', subtitle: 'Unpaid stock added to vendor due' },
  { value: 'CASH', label: 'Cash', subtitle: 'Paid from shop cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Paid via digital UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout', subtitle: 'Direct bank transfer (Cash Ledger)' },
];

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash', subtitle: 'Paid from shop cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI transfer' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout', subtitle: 'Direct bank payout' },
];

export default function VendorDetailScreen() {
  const { id } = useLocalSearchParams();
  const vendorId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { colors } = theme;
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const vendor = usePartyStore((s) => s.activeVendor);
  const purchases = usePartyStore((s) => s.vendorPurchases);
  const payments = usePartyStore((s) => s.vendorPayments);
  const vendorTypes = usePartyStore((s) => s.vendorTypes);
  const loading = usePartyStore((s) => s.vendorDetailLoading);
  const fetchVendorDetail = usePartyStore((s) => s.fetchVendorDetail);
  const fetchPartiesDirectory = usePartyStore((s) => s.fetchPartiesDirectory);
  const createVendorPurchase = usePartyStore((s) => s.createVendorPurchase);
  const deleteVendorPurchase = usePartyStore((s) => s.deleteVendorPurchase);
  const createVendorPayment = usePartyStore((s) => s.createVendorPayment);
  const deleteVendorPayment = usePartyStore((s) => s.deleteVendorPayment);
  const updateVendor = usePartyStore((s) => s.updateVendor);

  const [tab, setTab] = useState('timeline');
  const [refreshing, setRefreshing] = useState(false);

  // Add Purchase Sheet
  const [purOpen, setPurOpen] = useState(false);
  const [purDate, setPurDate] = useState(getTodayLocalStr());
  const [purDesc, setPurDesc] = useState('');
  const [purAmount, setPurAmount] = useState('');
  const [purMode, setPurMode] = useState('');
  const [purInitialPaid, setPurInitialPaid] = useState('');
  const [purExpenseChoice, setPurExpenseChoice] = useState(''); // 'YES'|'NO'|''
  const [purNote, setPurNote] = useState('');
  const [purSubmitting, setPurSubmitting] = useState(false);
  const [purErr, setPurErr] = useState(null);

  // Record Vendor Payment Sheet
  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(getTodayLocalStr());
  const [payPurId, setPayPurId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payExpenseChoice, setPayExpenseChoice] = useState(''); // 'YES'|'NO'|'' (REQUIRED!)
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payErr, setPayErr] = useState(null);

  // Edit Vendor Sheet
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editTypeId, setEditTypeId] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editErr, setEditErr] = useState(null);

  useFocusEffect(
    useCallback(() => {
      if (vendorId) {
        fetchVendorDetail(vendorId);
        if (vendorTypes.length === 0) {
          fetchPartiesDirectory();
        }
      }
    }, [vendorId, fetchVendorDetail, fetchPartiesDirectory, vendorTypes.length])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchVendorDetail(vendorId);
    setRefreshing(false);
  };

  const timeline = useMemo(() => {
    const items = [
      ...purchases.map((p) => ({
        key: `pur-${p.id}`,
        kind: 'PURCHASE',
        date: p.date,
        sortKey: `${p.date}-${p.id}`,
        raw: p,
      })),
      ...payments.map((p) => ({
        key: `pay-${p.id}`,
        kind: 'PAYMENT',
        date: p.date,
        sortKey: p.created_at || p.date,
        raw: p,
      })),
    ];
    return items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [purchases, payments]);

  const unpaidPurchaseOptions = useMemo(() => {
    const unpaid = purchases.filter((p) => Number(p.remaining_amount || 0) > 0);
    return [
      { value: '', label: 'General Vendor Balance', subtitle: 'Apply against overall balance' },
      ...unpaid.map((p) => ({
        value: p.id,
        label: `${p.description} (${formatReadableDate(p.date)})`,
        subtitle: `Due ${formatCurrency(p.remaining_amount)} of ${formatCurrency(p.amount)}`,
        remaining: Number(p.remaining_amount || 0),
      })),
    ];
  }, [purchases]);

  const vendorTypeOptions = useMemo(
    () => vendorTypes.map((t) => ({ value: t.id, label: t.name })),
    [vendorTypes]
  );

  const remainingBalance = Number(vendor?.remaining_balance || 0);

  // Purchase Validation
  const purAmtNum = parseFloat(purAmount);
  const hasPurPartial = purMode !== '' && purMode !== 'CREDIT' && purInitialPaid.trim() !== '';
  const purPaidNow = purMode === 'CREDIT' ? 0 : hasPurPartial ? parseFloat(purInitialPaid) : purAmtNum;
  const purPartialInvalid =
    hasPurPartial && (!Number.isFinite(purPaidNow) || purPaidNow < 0 || purPaidNow > purAmtNum);
  const purNeedsExpenseChoice =
    purMode !== '' && purMode !== 'CREDIT' && Number.isFinite(purPaidNow) && purPaidNow > 0;
  const canSavePur =
    purDate.trim() !== '' &&
    purDesc.trim().length >= 2 &&
    Number.isFinite(purAmtNum) &&
    purAmtNum > 0 &&
    purMode !== '' &&
    !purPartialInvalid &&
    (!purNeedsExpenseChoice || purExpenseChoice === 'YES' || purExpenseChoice === 'NO') &&
    !purSubmitting;

  const openPurSheet = () => {
    haptics.light();
    setPurErr(null);
    setPurDate(getTodayLocalStr());
    setPurDesc('');
    setPurAmount('');
    setPurMode('');
    setPurInitialPaid('');
    setPurExpenseChoice('');
    setPurNote('');
    setPurOpen(true);
  };

  const handleSavePur = async () => {
    if (!canSavePur) return;
    setPurSubmitting(true);
    setPurErr(null);
    const payload = {
      date: purDate,
      type: 'Supplier',
      vendor: vendorId,
      description: purDesc.trim(),
      amount: purAmtNum.toFixed(2),
      payment_mode: purMode,
      add_to_expense: purNeedsExpenseChoice ? purExpenseChoice === 'YES' : false,
      note: purNote.trim(),
    };
    if (purMode !== 'CREDIT' && purInitialPaid.trim() !== '') {
      payload.initial_paid_amount = purPaidNow.toFixed(2);
    }
    const res = await createVendorPurchase(payload);
    setPurSubmitting(false);
    if (res.ok) {
      haptics.success();
      setPurOpen(false);
    } else {
      haptics.error();
      setPurErr(res.error);
    }
  };

  // Vendor Payment Validation
  const selectedPur = unpaidPurchaseOptions.find((o) => String(o.value) === String(payPurId));
  const maxPay = selectedPur?.remaining ?? remainingBalance;
  const payAmtNum = parseFloat(payAmount);
  const payExceeds = Number.isFinite(payAmtNum) && payAmtNum > maxPay;
  const canSavePay =
    payDate.trim() !== '' &&
    Number.isFinite(payAmtNum) &&
    payAmtNum > 0 &&
    !payExceeds &&
    payMode !== '' &&
    (payExpenseChoice === 'YES' || payExpenseChoice === 'NO') &&
    !paySubmitting;

  const openPaySheet = () => {
    haptics.light();
    setPayErr(null);
    setPayDate(getTodayLocalStr());
    setPayPurId('');
    setPayAmount('');
    setPayMode('');
    setPayExpenseChoice('');
    setPayNotes('');
    setPayOpen(true);
  };

  const handleSavePay = async () => {
    if (!canSavePay) return;
    setPaySubmitting(true);
    setPayErr(null);
    const payload = {
      vendor: vendorId,
      date: payDate,
      amount: payAmtNum.toFixed(2),
      payment_mode: payMode,
      add_to_expense: payExpenseChoice === 'YES',
      notes: payNotes.trim(),
    };
    if (payPurId) {
      payload.purchase = payPurId;
    }
    const res = await createVendorPayment(payload);
    setPaySubmitting(false);
    if (res.ok) {
      haptics.success();
      setPayOpen(false);
    } else {
      haptics.error();
      setPayErr(res.error);
    }
  };

  // Edit Vendor
  const openEditSheet = () => {
    if (!vendor) return;
    haptics.light();
    setEditErr(null);
    setEditName(vendor.name || '');
    setEditPhone(vendor.phone || '');
    setEditTypeId(vendor.vendor_type || '');
    setEditCompany(vendor.company_name || '');
    setEditAddress(vendor.address || '');
    setEditNotes(vendor.notes || '');
    setEditOpen(true);
  };

  const canSaveEdit =
    isValidPersonName(editName) &&
    isValidIndianPhone(editPhone) &&
    String(editTypeId).trim() !== '' &&
    !editSubmitting;

  const handleSaveEdit = async () => {
    if (!canSaveEdit) return;
    setEditSubmitting(true);
    setEditErr(null);
    const res = await updateVendor(vendorId, {
      name: editName.trim(),
      phone: normalizeIndianPhone(editPhone),
      vendor_type: editTypeId,
      company_name: editCompany.trim(),
      address: editAddress.trim(),
      notes: editNotes.trim(),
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

  const confirmDeletePur = (pur) => {
    haptics.medium();
    Alert.alert('Delete Purchase', `Delete "${pur.description}" (${formatCurrency(pur.amount)})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteVendorPurchase(pur.id, vendorId);
          if (res.ok) haptics.success();
          else Alert.alert('Error', res.error);
        },
      },
    ]);
  };

  const confirmDeletePay = (pay) => {
    haptics.medium();
    Alert.alert('Delete Payment', `Delete vendor payment of ${formatCurrency(pay.amount)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteVendorPayment(pay.id, vendorId);
          if (res.ok) haptics.success();
          else Alert.alert('Error', res.error);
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
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vendor?.name || 'Vendor'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {vendor?.vendor_type_name || vendor?.company_name || vendor?.phone || 'Vendor Ledger'}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {isOwner && vendor ? (
            <Pressable
              onPress={openEditSheet}
              style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Pencil size={17} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <ThemeTogglePill />
        </View>
      </View>

      {loading && !vendor ? (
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
          {/* Hero Vendor Payable Card */}
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroTop}>
              <Text style={styles.heroTag}>REMAINING BALANCE TO PAY</Text>
              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>
                  {remainingBalance > 0 ? 'Payable' : 'Settled'}
                </Text>
              </View>
            </View>
            <Text style={[styles.heroAmount, TABULAR_NUMS]}>
              {formatCurrency(remainingBalance)}
            </Text>
            <View style={styles.heroSplit}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Total Purchased</Text>
                <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                  {formatCurrency(vendor?.total_purchased || 0)}
                </Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Total Paid</Text>
                <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                  {formatCurrency(vendor?.total_paid || 0)}
                </Text>
              </View>
            </View>

            <View style={styles.metaStrip}>
              {vendor?.phone ? (
                <View style={styles.metaItem}>
                  <Phone size={12} color="#bbf7d0" />
                  <Text style={styles.metaText}>{vendor.phone}</Text>
                </View>
              ) : null}
              {vendor?.address ? (
                <View style={styles.metaItem}>
                  <MapPin size={12} color="#bbf7d0" />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {vendor.address}
                  </Text>
                </View>
              ) : null}
            </View>
          </LinearGradient>

          <SegmentControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'timeline', label: 'Full Ledger' },
              { value: 'purchases', label: `Bills (${purchases.length})` },
              { value: 'payments', label: `Paid (${payments.length})` },
            ]}
          />

          {/* Full All-Dates Ledger Feed */}
          {tab === 'timeline' ? (
            timeline.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag size={24} color={colors.textMuted} />}
                title="No ledger history yet"
                subtitle="Log a stock purchase or payment using the sticky bar below."
              />
            ) : (
              timeline.map((entry) =>
                entry.kind === 'PURCHASE' ? (
                  <VendorPurchaseCard
                    key={entry.key}
                    purchase={entry.raw}
                    colors={colors}
                    isOwner={isOwner}
                    onDelete={() => confirmDeletePur(entry.raw)}
                  />
                ) : (
                  <VendorPaymentCard
                    key={entry.key}
                    payment={entry.raw}
                    colors={colors}
                    isOwner={isOwner}
                    onDelete={() => confirmDeletePay(entry.raw)}
                  />
                )
              )
            )
          ) : tab === 'purchases' ? (
            purchases.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag size={24} color={colors.textMuted} />}
                title="No purchases recorded"
                subtitle="Tap + Purchase below to log stock supplied by this vendor."
              />
            ) : (
              purchases.map((p) => (
                <VendorPurchaseCard
                  key={p.id}
                  purchase={p}
                  colors={colors}
                  isOwner={isOwner}
                  onDelete={() => confirmDeletePur(p)}
                />
              ))
            )
          ) : payments.length === 0 ? (
            <EmptyState
              icon={<ArrowUpRight size={24} color={colors.textMuted} />}
              title="No payments made yet"
              subtitle="Tap Pay Vendor below to record a Cash, GPay, or Bank payout."
            />
          ) : (
            payments.map((p) => (
              <VendorPaymentCard
                key={p.id}
                payment={p}
                colors={colors}
                isOwner={isOwner}
                onDelete={() => confirmDeletePay(p)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Sticky Bottom Dual CTA Bar */}
      <View
        style={[
          styles.stickyBar,
          {
            backgroundColor: colors.tabBarBg,
            borderTopColor: colors.tabBarBorder,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <AppButton
          label="+ Purchase"
          variant="secondary"
          onPress={openPurSheet}
          style={{ flex: 1 }}
        />
        <AppButton
          label="Pay Vendor"
          onPress={openPaySheet}
          disabled={remainingBalance <= 0}
          icon={
            <ArrowUpRight
              size={18}
              color={remainingBalance > 0 ? colors.primaryText : colors.textMuted}
            />
          }
          style={{ flex: 1 }}
        />
      </View>

      {/* Log Vendor Purchase Bottom Sheet */}
      <BottomSheetModal
        visible={purOpen}
        onClose={() => setPurOpen(false)}
        title="Log Vendor Purchase"
        subtitle={`Supplier: ${vendor?.name || ''}`}
      >
        {purErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{purErr}</Text>
          </View>
        ) : null}

        <DatePickerField label="Purchase Date *" value={purDate} onChange={setPurDate} disableFuture />
        <AppInput
          label="Items / Description *"
          value={purDesc}
          onChangeText={setPurDesc}
          placeholder="Stock items supplied"
          autoCapitalize="sentences"
        />
        <AppInput
          label="Total Amount (₹) *"
          value={purAmount}
          onChangeText={setPurAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
        <SelectField
          label="Payment Mode *"
          value={purMode}
          options={PURCHASE_MODES}
          placeholder="Choose payment mode"
          onChange={(val) => {
            setPurMode(val);
            if (val === 'CREDIT') {
              setPurInitialPaid('');
              setPurExpenseChoice('');
            }
          }}
        />

        {purMode !== '' && purMode !== 'CREDIT' ? (
          <AppInput
            label="Paid Now (Optional — blank = full amount)"
            value={purInitialPaid}
            onChangeText={setPurInitialPaid}
            placeholder={`Full (${purAmount || '0'})`}
            keyboardType="decimal-pad"
            error={purPartialInvalid ? 'Must be between 0 and total amount' : null}
          />
        ) : null}

        {purNeedsExpenseChoice ? (
          <ExpenseChoiceField
            value={purExpenseChoice}
            onChange={setPurExpenseChoice}
            colors={colors}
          />
        ) : null}

        <AppInput
          label="Note (Optional)"
          value={purNote}
          onChangeText={setPurNote}
          placeholder="Bill no. or remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Save Purchase"
          onPress={handleSavePur}
          disabled={!canSavePur}
          loading={purSubmitting}
          icon={<Plus size={18} color={canSavePur ? colors.primaryText : colors.textMuted} />}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Record Vendor Payment Bottom Sheet */}
      <BottomSheetModal
        visible={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record Vendor Payment"
        subtitle={`Remaining balance: ${formatCurrency(remainingBalance)}`}
      >
        {payErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{payErr}</Text>
          </View>
        ) : null}

        <DatePickerField label="Payment Date *" value={payDate} onChange={setPayDate} disableFuture />

        {unpaidPurchaseOptions.length > 1 ? (
          <SelectField
            label="Apply Against Purchase (Optional)"
            value={payPurId}
            options={unpaidPurchaseOptions}
            placeholder="General vendor balance"
            onChange={(val) => {
              setPayPurId(val);
              setPayAmount('');
            }}
          />
        ) : null}

        <View style={styles.amtLabelRow}>
          <Text style={[styles.amtLabel, { color: colors.textSecondary }]}>Amount Paid (₹) *</Text>
          <Pressable
            onPress={() => {
              haptics.light();
              setPayAmount(String(maxPay));
            }}
            style={[styles.fillPill, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.fillPillText, { color: colors.primary }]}>
              Fill {formatCurrency(maxPay)}
            </Text>
          </Pressable>
        </View>
        <AppInput
          value={payAmount}
          onChangeText={setPayAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
          error={payExceeds ? `Exceeds remaining ${formatCurrency(maxPay)}` : null}
        />

        <SelectField
          label="Payment Mode *"
          value={payMode}
          options={PAYMENT_MODES}
          placeholder="Select Cash, GPay, or Bank Payout"
          onChange={setPayMode}
        />

        <ExpenseChoiceField
          value={payExpenseChoice}
          onChange={setPayExpenseChoice}
          colors={colors}
        />

        <AppInput
          label="Notes (Optional)"
          value={payNotes}
          onChangeText={setPayNotes}
          placeholder="Reference / UTR number..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Record Payment"
          onPress={handleSavePay}
          disabled={!canSavePay}
          loading={paySubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Edit Vendor Bottom Sheet */}
      <BottomSheetModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Vendor"
      >
        {editErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{editErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Vendor Name *"
          value={editName}
          onChangeText={setEditName}
          leftIcon={<User size={17} color={colors.textMuted} />}
          autoCapitalize="words"
          error={editName.trim() && !isValidPersonName(editName) ? 'Min 2 letters required' : null}
        />
        <AppInput
          label="Mobile Number *"
          value={editPhone}
          onChangeText={setEditPhone}
          keyboardType="phone-pad"
          leftIcon={<Phone size={17} color={colors.textMuted} />}
          error={editPhone.trim() && !isValidIndianPhone(editPhone) ? 'Valid 10-digit mobile required' : null}
        />
        <SelectField
          label="Vendor Type *"
          value={editTypeId}
          options={vendorTypeOptions}
          placeholder="Select vendor type"
          leftIcon={<Tag size={17} color={colors.textMuted} />}
          onChange={setEditTypeId}
        />
        <AppInput
          label="Company Name"
          value={editCompany}
          onChangeText={setEditCompany}
          leftIcon={<Building size={17} color={colors.textMuted} />}
          autoCapitalize="words"
        />
        <AppInput
          label="Address"
          value={editAddress}
          onChangeText={setEditAddress}
          autoCapitalize="sentences"
        />
        <AppInput
          label="Notes"
          value={editNotes}
          onChangeText={setEditNotes}
          autoCapitalize="sentences"
        />
        <AppButton
          label="Save Changes"
          onPress={handleSaveEdit}
          disabled={!canSaveEdit}
          loading={editSubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>
    </SafeAreaView>
  );
}

function ExpenseChoiceField({ value, onChange, colors }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[styles.choiceLabel, { color: colors.textSecondary }]}>
        Add to Today's Expense? *
      </Text>
      <View style={styles.choiceRow}>
        {[
          { id: 'YES', label: 'Yes, Add to Expense' },
          { id: 'NO', label: 'No, Ledger Only' },
        ].map((opt) => {
          const active = value === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => {
                haptics.light();
                onChange(opt.id);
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
  );
}

function VendorPurchaseCard({ purchase, colors, isOwner, onDelete }) {
  const rem = Number(purchase.remaining_amount || 0);
  const tone =
    purchase.payment_status === 'PAID'
      ? 'success'
      : purchase.payment_status === 'PARTIAL'
        ? 'warning'
        : 'danger';

  return (
    <SurfaceCard style={styles.txCard}>
      <View style={styles.txRow}>
        <View style={[styles.txIcon, { backgroundColor: colors.infoSoft }]}>
          <ShoppingBag size={17} color={colors.info} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { color: colors.text }]}>{purchase.description}</Text>
          <Text style={[styles.txDate, { color: colors.textMuted }]}>
            {formatReadableDate(purchase.date)} · Stock Purchase
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={[styles.txAmt, TABULAR_NUMS, { color: colors.text }]}>
            {formatCurrency(purchase.amount)}
          </Text>
          <Badge label={purchase.payment_status} tone={tone} />
        </View>
      </View>
      <View style={[styles.txFoot, { borderTopColor: colors.border }]}>
        <Text style={[styles.txFootText, TABULAR_NUMS, { color: colors.textSecondary }]}>
          Paid {formatCurrency(purchase.amount_paid)} · Due {formatCurrency(rem)}
        </Text>
        {isOwner ? (
          <Pressable onPress={onDelete} hitSlop={8}>
            <Trash2 size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </SurfaceCard>
  );
}

function VendorPaymentCard({ payment, colors, isOwner, onDelete }) {
  return (
    <SurfaceCard style={styles.txCard}>
      <View style={styles.txRow}>
        <View style={[styles.txIcon, { backgroundColor: colors.dangerSoft }]}>
          <ArrowUpRight size={17} color={colors.danger} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { color: colors.text }]}>Payment Made</Text>
          <Text style={[styles.txDate, { color: colors.textMuted }]}>
            {formatReadableDate(payment.date)}
            {payment.notes ? ` · ${payment.notes}` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={[styles.txAmt, TABULAR_NUMS, { color: colors.danger }]}>
            -{formatCurrency(payment.amount)}
          </Text>
          <Badge label={payment.payment_mode} tone="neutral" />
        </View>
      </View>
      <View style={[styles.txFoot, { borderTopColor: colors.border }]}>
        <Badge
          label={payment.add_to_expense ? 'Added to Expense' : 'Ledger Only'}
          tone={payment.add_to_expense ? 'info' : 'neutral'}
        />
        {isOwner ? (
          <Pressable onPress={onDelete} hitSlop={8}>
            <Trash2 size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </SurfaceCard>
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
    paddingBottom: 110,
    gap: 12,
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 18,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroTag: {
    color: '#bbf7d0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statusChip: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  statusChipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 4,
    marginBottom: 14,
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
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    color: 'rgba(240,253,244,0.84)',
    fontSize: 12,
    fontWeight: '600',
  },
  txCard: {
    padding: 14,
    gap: 10,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  txDate: {
    fontSize: 12,
    marginTop: 2,
  },
  txAmt: {
    fontSize: 15,
    fontWeight: '900',
  },
  txFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  txFootText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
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
  amtLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  amtLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fillPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  fillPillText: {
    fontSize: 11,
    fontWeight: '800',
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
