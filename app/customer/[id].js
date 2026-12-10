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
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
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

const SALE_MODES = [
  { value: 'CREDIT', label: 'Credit (Unpaid)', subtitle: 'Full amount added to due balance' },
  { value: 'CASH', label: 'Cash (Full / Partial)', subtitle: 'Cash received now' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI received now' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', subtitle: 'Direct bank transfer received' },
];

const COLLECT_MODES = [
  { value: 'CASH', label: 'Cash', subtitle: 'Received in cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI transfer' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', subtitle: 'Direct bank credit' },
];

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams();
  const customerId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { colors } = theme;
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const customer = usePartyStore((s) => s.activeCustomer);
  const sales = usePartyStore((s) => s.customerSales);
  const payments = usePartyStore((s) => s.customerPayments);
  const loading = usePartyStore((s) => s.customerDetailLoading);
  const fetchCustomerDetail = usePartyStore((s) => s.fetchCustomerDetail);
  const createCustomerSale = usePartyStore((s) => s.createCustomerSale);
  const deleteCustomerSale = usePartyStore((s) => s.deleteCustomerSale);
  const createCustomerPayment = usePartyStore((s) => s.createCustomerPayment);
  const deleteCustomerPayment = usePartyStore((s) => s.deleteCustomerPayment);
  const updateCustomer = usePartyStore((s) => s.updateCustomer);

  const [tab, setTab] = useState('timeline');
  const [refreshing, setRefreshing] = useState(false);

  // Record Sale Sheet
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleDate, setSaleDate] = useState(getTodayLocalStr());
  const [saleDesc, setSaleDesc] = useState('');
  const [saleTotal, setSaleTotal] = useState('');
  const [saleMode, setSaleMode] = useState('');
  const [saleInitialPaid, setSaleInitialPaid] = useState('');
  const [saleIncludeLedger, setSaleIncludeLedger] = useState(false);
  const [saleNotes, setSaleNotes] = useState('');
  const [saleSubmitting, setSaleSubmitting] = useState(false);
  const [saleErr, setSaleErr] = useState(null);

  // Collect Payment Sheet
  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(getTodayLocalStr());
  const [paySaleId, setPaySaleId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payErr, setPayErr] = useState(null);

  // Edit Customer Sheet
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editErr, setEditErr] = useState(null);

  useFocusEffect(
    useCallback(() => {
      if (customerId) {
        fetchCustomerDetail(customerId);
      }
    }, [customerId, fetchCustomerDetail])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchCustomerDetail(customerId);
    setRefreshing(false);
  };

  const timeline = useMemo(() => {
    const items = [
      ...sales.map((s) => ({
        key: `sale-${s.id}`,
        kind: 'SALE',
        date: s.date,
        createdAt: s.created_at || s.date,
        raw: s,
      })),
      ...payments.map((p) => ({
        key: `pay-${p.id}`,
        kind: 'PAYMENT',
        date: p.date,
        createdAt: p.created_at || p.date,
        raw: p,
      })),
    ];
    return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [sales, payments]);

  const unpaidSalesOptions = useMemo(() => {
    const unpaid = sales.filter((s) => Number(s.remaining_amount || 0) > 0);
    return [
      { value: '', label: 'General Account Balance', subtitle: 'Apply to overall customer balance' },
      ...unpaid.map((s) => ({
        value: s.id,
        label: `${s.description} (${formatReadableDate(s.date)})`,
        subtitle: `Due ${formatCurrency(s.remaining_amount)} of ${formatCurrency(s.total_amount)}`,
        remaining: Number(s.remaining_amount || 0),
      })),
    ];
  }, [sales]);

  const remainingBalance = Number(customer?.remaining_balance || 0);

  // Sale validation
  const saleTotalNum = parseFloat(saleTotal);
  const hasUpfront = saleMode !== '' && saleMode !== 'CREDIT' && saleInitialPaid.trim() !== '';
  const upfrontNum = hasUpfront ? parseFloat(saleInitialPaid) : saleTotalNum;
  const upfrontInvalid =
    hasUpfront && (!Number.isFinite(upfrontNum) || upfrontNum < 0 || upfrontNum > saleTotalNum);
  const canSaveSale =
    saleDate.trim() !== '' &&
    saleDesc.trim().length >= 2 &&
    Number.isFinite(saleTotalNum) &&
    saleTotalNum > 0 &&
    saleMode !== '' &&
    !upfrontInvalid &&
    !saleSubmitting;

  const openSaleSheet = () => {
    haptics.light();
    setSaleErr(null);
    setSaleDate(getTodayLocalStr());
    setSaleDesc('');
    setSaleTotal('');
    setSaleMode('');
    setSaleInitialPaid('');
    setSaleIncludeLedger(false);
    setSaleNotes('');
    setSaleOpen(true);
  };

  const handleSaveSale = async () => {
    if (!canSaveSale) return;
    setSaleSubmitting(true);
    setSaleErr(null);
    const payload = {
      customer: customerId,
      date: saleDate,
      description: saleDesc.trim(),
      total_amount: saleTotalNum.toFixed(2),
      payment_mode: saleMode,
      include_in_ledger: saleMode !== 'CREDIT' ? saleIncludeLedger : false,
      notes: saleNotes.trim(),
    };
    if (saleMode !== 'CREDIT' && saleInitialPaid.trim() !== '') {
      payload.initial_paid_amount = upfrontNum.toFixed(2);
    }
    const res = await createCustomerSale(payload);
    setSaleSubmitting(false);
    if (res.ok) {
      haptics.success();
      setSaleOpen(false);
    } else {
      haptics.error();
      setSaleErr(res.error);
    }
  };

  // Payment validation
  const selectedBill = unpaidSalesOptions.find((o) => String(o.value) === String(paySaleId));
  const maxCollect = selectedBill?.remaining ?? remainingBalance;
  const payAmtNum = parseFloat(payAmount);
  const payExceeds = Number.isFinite(payAmtNum) && payAmtNum > maxCollect;
  const canSavePay =
    payDate.trim() !== '' &&
    Number.isFinite(payAmtNum) &&
    payAmtNum > 0 &&
    !payExceeds &&
    payMode !== '' &&
    !paySubmitting;

  const openPaySheet = () => {
    haptics.light();
    setPayErr(null);
    setPayDate(getTodayLocalStr());
    setPaySaleId('');
    setPayAmount('');
    setPayMode('');
    setPayNotes('');
    setPayOpen(true);
  };

  const handleSavePay = async () => {
    if (!canSavePay) return;
    setPaySubmitting(true);
    setPayErr(null);
    const payload = {
      customer: customerId,
      date: payDate,
      amount: payAmtNum.toFixed(2),
      payment_mode: payMode,
      include_in_ledger: true,
      notes: payNotes.trim(),
    };
    if (paySaleId) {
      payload.sale = paySaleId;
    }
    const res = await createCustomerPayment(payload);
    setPaySubmitting(false);
    if (res.ok) {
      haptics.success();
      setPayOpen(false);
    } else {
      haptics.error();
      setPayErr(res.error);
    }
  };

  // Edit Customer
  const openEditSheet = () => {
    if (!customer) return;
    haptics.light();
    setEditErr(null);
    setEditName(customer.name || '');
    setEditPhone(customer.phone || '');
    setEditAddress(customer.address || '');
    setEditNotes(customer.notes || '');
    setEditOpen(true);
  };

  const canSaveEdit =
    isValidPersonName(editName) && isValidIndianPhone(editPhone) && !editSubmitting;

  const handleSaveEdit = async () => {
    if (!canSaveEdit) return;
    setEditSubmitting(true);
    setEditErr(null);
    const res = await updateCustomer(customerId, {
      name: editName.trim(),
      phone: normalizeIndianPhone(editPhone),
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

  const confirmDeleteSale = (sale) => {
    haptics.medium();
    Alert.alert('Delete Sale', `Delete "${sale.description}" (${formatCurrency(sale.total_amount)})?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteCustomerSale(sale.id, customerId);
          if (res.ok) haptics.success();
          else Alert.alert('Error', res.error);
        },
      },
    ]);
  };

  const confirmDeletePayment = (payment) => {
    haptics.medium();
    Alert.alert('Delete Collection', `Remove payment of ${formatCurrency(payment.amount)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteCustomerPayment(payment.id, customerId);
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
              {customer?.name || 'Customer'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {customer?.phone || 'Customer Khata'}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {isOwner && customer ? (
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

      {loading && !customer ? (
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
          {/* Hero Customer Balance Card */}
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroTop}>
              <Text style={styles.heroTag}>REMAINING DUE TO COLLECT</Text>
              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>
                  {remainingBalance > 0 ? 'Pending' : 'Settled'}
                </Text>
              </View>
            </View>
            <Text style={[styles.heroAmount, TABULAR_NUMS]}>
              {formatCurrency(remainingBalance)}
            </Text>
            <View style={styles.heroSplit}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Total Credit Sales</Text>
                <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                  {formatCurrency(customer?.total_purchased || 0)}
                </Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatLabel}>Total Collected</Text>
                <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                  {formatCurrency(customer?.total_paid || 0)}
                </Text>
              </View>
            </View>
            {customer?.address ? (
              <View style={styles.addressRow}>
                <MapPin size={12} color="#bbf7d0" />
                <Text style={styles.addressText} numberOfLines={1}>
                  {customer.address}
                </Text>
              </View>
            ) : null}
          </LinearGradient>

          <SegmentControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'timeline', label: 'Timeline' },
              { value: 'sales', label: `Sales (${sales.length})` },
              { value: 'payments', label: `Paid (${payments.length})` },
            ]}
          />

          {/* Statement Feed */}
          {tab === 'timeline' ? (
            timeline.length === 0 ? (
              <EmptyState
                icon={<ReceiptText size={24} color={colors.textMuted} />}
                title="No transactions yet"
                subtitle="Record a credit sale or payment using the buttons below."
              />
            ) : (
              timeline.map((entry) =>
                entry.kind === 'SALE' ? (
                  <SaleCard
                    key={entry.key}
                    sale={entry.raw}
                    colors={colors}
                    isOwner={isOwner}
                    onDelete={() => confirmDeleteSale(entry.raw)}
                  />
                ) : (
                  <PaymentCard
                    key={entry.key}
                    payment={entry.raw}
                    colors={colors}
                    isOwner={isOwner}
                    onDelete={() => confirmDeletePayment(entry.raw)}
                  />
                )
              )
            )
          ) : tab === 'sales' ? (
            sales.length === 0 ? (
              <EmptyState
                icon={<ReceiptText size={24} color={colors.textMuted} />}
                title="No sales logged"
                subtitle="Tap + Credit Sale below to log items purchased on credit."
              />
            ) : (
              sales.map((s) => (
                <SaleCard
                  key={s.id}
                  sale={s}
                  colors={colors}
                  isOwner={isOwner}
                  onDelete={() => confirmDeleteSale(s)}
                />
              ))
            )
          ) : payments.length === 0 ? (
            <EmptyState
              icon={<ArrowDownLeft size={24} color={colors.textMuted} />}
              title="No collections recorded"
              subtitle="Tap Collect Due below when this customer makes a payment."
            />
          ) : (
            payments.map((p) => (
              <PaymentCard
                key={p.id}
                payment={p}
                colors={colors}
                isOwner={isOwner}
                onDelete={() => confirmDeletePayment(p)}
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
          label="+ Credit Sale"
          variant="secondary"
          onPress={openSaleSheet}
          style={{ flex: 1 }}
        />
        <AppButton
          label="Collect Due"
          onPress={openPaySheet}
          disabled={remainingBalance <= 0}
          icon={
            <ArrowDownLeft
              size={18}
              color={remainingBalance > 0 ? colors.primaryText : colors.textMuted}
            />
          }
          style={{ flex: 1 }}
        />
      </View>

      {/* Record Sale Bottom Sheet */}
      <BottomSheetModal
        visible={saleOpen}
        onClose={() => setSaleOpen(false)}
        title="Record Credit Sale"
        subtitle={`Customer: ${customer?.name || ''}`}
      >
        {saleErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{saleErr}</Text>
          </View>
        ) : null}

        <DatePickerField label="Sale Date *" value={saleDate} onChange={setSaleDate} disableFuture />
        <AppInput
          label="Items / Description *"
          value={saleDesc}
          onChangeText={setSaleDesc}
          placeholder="Products purchased by customer"
          autoCapitalize="sentences"
        />
        <AppInput
          label="Total Bill Amount (₹) *"
          value={saleTotal}
          onChangeText={setSaleTotal}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
        <SelectField
          label="Payment Status / Mode *"
          value={saleMode}
          options={SALE_MODES}
          placeholder="Select credit or upfront payment mode"
          onChange={(val) => {
            setSaleMode(val);
            if (val === 'CREDIT') {
              setSaleInitialPaid('');
              setSaleIncludeLedger(false);
            }
          }}
        />

        {saleMode !== '' && saleMode !== 'CREDIT' ? (
          <>
            <AppInput
              label="Upfront Paid Now (Optional — blank = full paid)"
              value={saleInitialPaid}
              onChangeText={setSaleInitialPaid}
              placeholder={`Full (${saleTotal || '0'})`}
              keyboardType="decimal-pad"
              error={upfrontInvalid ? 'Must be between 0 and total amount' : null}
            />
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  Include upfront payment in Cash Ledger
                </Text>
                <Text style={[styles.switchHint, { color: colors.textMuted }]}>
                  Keep off if already counted in Today's Daily Billing
                </Text>
              </View>
              <Switch
                value={saleIncludeLedger}
                onValueChange={setSaleIncludeLedger}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor="#ffffff"
              />
            </View>
          </>
        ) : null}

        <AppInput
          label="Notes (Optional)"
          value={saleNotes}
          onChangeText={setSaleNotes}
          placeholder="Bill reference or remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Save Sale"
          onPress={handleSaveSale}
          disabled={!canSaveSale}
          loading={saleSubmitting}
          icon={<Plus size={18} color={canSaveSale ? colors.primaryText : colors.textMuted} />}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Collect Due Payment Bottom Sheet */}
      <BottomSheetModal
        visible={payOpen}
        onClose={() => setPayOpen(false)}
        title="Collect Due Payment"
        subtitle={`Remaining balance: ${formatCurrency(remainingBalance)}`}
      >
        {payErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{payErr}</Text>
          </View>
        ) : null}

        <DatePickerField label="Collection Date *" value={payDate} onChange={setPayDate} disableFuture />

        {unpaidSalesOptions.length > 1 ? (
          <SelectField
            label="Apply Against Bill (Optional)"
            value={paySaleId}
            options={unpaidSalesOptions}
            placeholder="General account balance"
            onChange={(val) => {
              setPaySaleId(val);
              setPayAmount('');
            }}
          />
        ) : null}

        <View style={styles.amtLabelRow}>
          <Text style={[styles.amtLabel, { color: colors.textSecondary }]}>Amount Received (₹) *</Text>
          <Pressable
            onPress={() => {
              haptics.light();
              setPayAmount(String(maxCollect));
            }}
            style={[styles.fillPill, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.fillPillText, { color: colors.primary }]}>
              Fill {formatCurrency(maxCollect)}
            </Text>
          </Pressable>
        </View>
        <AppInput
          value={payAmount}
          onChangeText={setPayAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
          error={payExceeds ? `Exceeds remaining ${formatCurrency(maxCollect)}` : null}
        />

        <SelectField
          label="Payment Mode *"
          value={payMode}
          options={COLLECT_MODES}
          placeholder="Select Cash, GPay, or Bank"
          onChange={setPayMode}
        />

        <AppInput
          label="Notes (Optional)"
          value={payNotes}
          onChangeText={setPayNotes}
          placeholder="UPI ref or remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Record Collection"
          onPress={handleSavePay}
          disabled={!canSavePay}
          loading={paySubmitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Edit Customer Bottom Sheet */}
      <BottomSheetModal
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Customer"
      >
        {editErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{editErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Customer Name *"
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

function SaleCard({ sale, colors, isOwner, onDelete }) {
  const rem = Number(sale.remaining_amount || 0);
  const tone =
    sale.payment_status === 'PAID'
      ? 'success'
      : sale.payment_status === 'PARTIAL'
        ? 'warning'
        : 'danger';

  return (
    <SurfaceCard style={styles.txCard}>
      <View style={styles.txRow}>
        <View style={[styles.txIcon, { backgroundColor: colors.warningSoft }]}>
          <ArrowUpRight size={17} color={colors.warning} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { color: colors.text }]}>{sale.description}</Text>
          <Text style={[styles.txDate, { color: colors.textMuted }]}>
            {formatReadableDate(sale.date)} · Bill
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={[styles.txAmt, TABULAR_NUMS, { color: colors.text }]}>
            {formatCurrency(sale.total_amount)}
          </Text>
          <Badge label={sale.payment_status} tone={tone} />
        </View>
      </View>
      <View style={[styles.txFoot, { borderTopColor: colors.border }]}>
        <Text style={[styles.txFootText, TABULAR_NUMS, { color: colors.textSecondary }]}>
          Paid {formatCurrency(sale.amount_paid)} · Due {formatCurrency(rem)}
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

function PaymentCard({ payment, colors, isOwner, onDelete }) {
  return (
    <SurfaceCard style={styles.txCard}>
      <View style={styles.txRow}>
        <View style={[styles.txIcon, { backgroundColor: colors.successSoft }]}>
          <ArrowDownLeft size={17} color={colors.success} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { color: colors.text }]}>
            Payment Received
          </Text>
          <Text style={[styles.txDate, { color: colors.textMuted }]}>
            {formatReadableDate(payment.date)}
            {payment.notes ? ` · ${payment.notes}` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={[styles.txAmt, TABULAR_NUMS, { color: colors.success }]}>
            +{formatCurrency(payment.amount)}
          </Text>
          <Badge label={payment.payment_mode} tone="neutral" />
        </View>
      </View>
      <View style={[styles.txFoot, { borderTopColor: colors.border }]}>
        <Badge
          label={payment.include_in_ledger ? 'In Cash Ledger' : 'Khata Only'}
          tone={payment.include_in_ledger ? 'info' : 'neutral'}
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
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  addressText: {
    color: 'rgba(240,253,244,0.84)',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  switchHint: {
    fontSize: 11,
    marginTop: 2,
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
});
