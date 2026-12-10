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
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  Banknote,
  CircleCheck,
  Clock,
  History,
  Pencil,
  ReceiptText,
  Smartphone,
  Trash2,
  TriangleExclamationPoint,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { useFinanceStore } from '../../src/store/financeStore';
import { SurfaceCard } from '../../src/components/ui/SurfaceCard';
import { Badge } from '../../src/components/ui/Badge';
import { AppInput } from '../../src/components/ui/AppInput';
import { AppButton } from '../../src/components/ui/AppButton';
import { DatePickerField } from '../../src/components/ui/DatePickerField';
import { SegmentControl } from '../../src/components/ui/SegmentControl';
import { BottomSheetModal } from '../../src/components/ui/BottomSheetModal';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../../src/constants/theme';
import { formatCurrency } from '../../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../../src/utils/dateUtils';
import { haptics } from '../../src/utils/haptics';

const toNum = (val) => {
  const n = parseFloat(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const FIELD_LABELS = {
  opening_balance: 'Opening Balance',
  total_bills: 'No. of Bills',
  grand_total: 'Total Sale',
  gpay_amount: 'GPay Amount',
  credit_amount: 'Credit Amount',
  cash_amount: 'Cash Amount',
  due_collection: 'Due Collection',
  expenses_total: 'Expenses',
  after_12am_cash_sale: 'After 12 AM Cash',
  note: 'Note',
};

export default function DailyBillingScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';
  const todayStr = getTodayLocalStr();

  const billings = useFinanceStore((s) => s.billings);
  const daySummary = useFinanceStore((s) => s.daySummary);
  const billingAuditLogs = useFinanceStore((s) => s.billingAuditLogs);
  const billingLoading = useFinanceStore((s) => s.billingLoading);
  const fetchBillings = useFinanceStore((s) => s.fetchBillings);
  const fetchDaySummary = useFinanceStore((s) => s.fetchDaySummary);
  const saveBilling = useFinanceStore((s) => s.saveBilling);
  const deleteBilling = useFinanceStore((s) => s.deleteBilling);
  const fetchBillingAuditLogs = useFinanceStore((s) => s.fetchBillingAuditLogs);

  const [tab, setTab] = useState('register');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [totalBills, setTotalBills] = useState('');
  const [grandTotal, setGrandTotal] = useState('');
  const [gpayAmount, setGpayAmount] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [after12am, setAfter12am] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState(null);
  const [savedNotice, setSavedNotice] = useState(null);

  const [auditModalDate, setAuditModalDate] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchBillings();
      fetchDaySummary(selectedDate);
    }, [fetchBillings, fetchDaySummary, selectedDate])
  );

  const existingRecord = useMemo(
    () => billings.find((b) => b.date === selectedDate) || null,
    [billings, selectedDate]
  );

  // Sync inputs whenever selectedDate or existingRecord changes
  useEffect(() => {
    setFormError(null);
    if (existingRecord) {
      setTotalBills(String(existingRecord.total_bills ?? ''));
      setGrandTotal(String(existingRecord.grand_total ?? ''));
      setGpayAmount(String(existingRecord.gpay_amount ?? ''));
      setOpeningBalance(String(existingRecord.opening_balance ?? ''));
      setAfter12am(String(existingRecord.after_12am_cash_sale ?? ''));
      setNote(existingRecord.note || '');
    } else {
      setTotalBills('');
      setGrandTotal('');
      setGpayAmount('');
      setOpeningBalance('');
      setAfter12am('');
      setNote('');
    }
  }, [selectedDate, existingRecord]);

  const isLockedHistorical = !isOwner && selectedDate < todayStr;

  const creditAmt = toNum(daySummary?.credit_amount);
  const dueCollection = toNum(daySummary?.due_collection);
  const dueCollectionCash = toNum(daySummary?.due_collection_cash ?? daySummary?.due_collection);
  const expensesTotal = toNum(daySummary?.expenses_total);
  const totalSaleNum = toNum(grandTotal);
  const gpayNum = toNum(gpayAmount);
  const openingNum = toNum(openingBalance);
  const after12Num = toNum(after12am);

  const gpayPlusCreditExceeds =
    grandTotal.trim() !== '' && gpayNum + creditAmt > totalSaleNum;
  const computedCash = Math.max(0, totalSaleNum - gpayNum - creditAmt);
  const cashInDrawer =
    openingNum + computedCash + dueCollectionCash + after12Num - expensesTotal;

  const requiredFilled =
    selectedDate.trim() !== '' &&
    totalBills.trim() !== '' &&
    grandTotal.trim() !== '' &&
    gpayAmount.trim() !== '' &&
    openingBalance.trim() !== '' &&
    after12am.trim() !== '';

  const canSubmit = requiredFilled && !gpayPlusCreditExceeds && !isLockedHistorical && !saving;

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await Promise.all([fetchBillings(), fetchDaySummary(selectedDate)]);
    setRefreshing(false);
  };

  const handleSave = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setFormError(null);
    setSavedNotice(null);

    const payload = {
      date: selectedDate,
      total_bills: parseInt(totalBills, 10) || 0,
      grand_total: totalSaleNum.toFixed(2),
      gpay_amount: gpayNum.toFixed(2),
      opening_balance: openingNum.toFixed(2),
      after_12am_cash_sale: after12Num.toFixed(2),
      note: note.trim(),
    };

    const res = await saveBilling(payload, Boolean(existingRecord));
    setSaving(false);

    if (res.ok) {
      haptics.success();
      setSavedNotice(
        existingRecord
          ? `Updated billing for ${formatReadableDate(selectedDate)}`
          : `Saved billing for ${formatReadableDate(selectedDate)}`
      );
      setTimeout(() => setSavedNotice(null), 2800);
    } else {
      haptics.error();
      setFormError(res.error);
    }
  };

  const handleOpenAudit = async (dateStr) => {
    haptics.light();
    setAuditModalDate(dateStr);
    setAuditLoading(true);
    await fetchBillingAuditLogs(dateStr);
    setAuditLoading(false);
  };

  const handleDelete = (record) => {
    haptics.medium();
    Alert.alert(
      'Delete Billing Entry',
      `Remove billing record for ${formatReadableDate(record.date)}? This will also recalculate the Cash Flow Ledger.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteBilling(record.date);
            if (res.ok) {
              haptics.success();
            } else {
              haptics.error();
              Alert.alert('Delete Failed', res.error);
            }
          },
        },
      ]
    );
  };

  const handleSelectHistoryForEdit = (record) => {
    haptics.light();
    setSelectedDate(record.date);
    setTab('register');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Screen Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Daily Billing</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              POS Register & Closing Tape
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => handleOpenAudit(selectedDate)}
              style={[
                styles.iconPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <History size={18} color={colors.textSecondary} />
            </Pressable>
            <ThemeTogglePill />
          </View>
        </View>

        <View style={styles.segmentContainer}>
          <SegmentControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'register', label: 'POS Register' },
              { value: 'history', label: `History (${billings.length})` },
            ]}
          />
        </View>

        {tab === 'register' ? (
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
            {/* Date Picker + Record Status */}
            <SurfaceCard style={styles.dateCard}>
              <View style={styles.dateTopRow}>
                <Badge
                  label={existingRecord ? 'Saved Entry — Editing' : 'New Closing Entry'}
                  tone={existingRecord ? 'success' : 'info'}
                />
                {!isOwner ? (
                  <Text style={[styles.lockHint, { color: colors.textMuted }]}>
                    Today only
                  </Text>
                ) : null}
              </View>
              <DatePickerField
                label="Billing Date"
                value={selectedDate}
                onChange={setSelectedDate}
                disableFuture
                disabled={!isOwner}
                style={{ marginBottom: 0 }}
              />
            </SurfaceCard>

            {savedNotice ? (
              <View style={[styles.successBanner, { backgroundColor: colors.successSoft, borderColor: colors.primaryBorder }]}>
                <CircleCheck size={18} color={colors.success} />
                <Text style={[styles.bannerText, { color: colors.success }]}>{savedNotice}</Text>
              </View>
            ) : null}

            {formError || gpayPlusCreditExceeds ? (
              <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
                <TriangleExclamationPoint size={18} color={colors.danger} />
                <Text style={[styles.bannerText, { color: colors.danger }]}>
                  {formError ||
                    `GPay (${formatCurrency(gpayNum)}) + Credit (${formatCurrency(creditAmt)}) cannot exceed Total Sale (${formatCurrency(totalSaleNum)}).`}
                </Text>
              </View>
            ) : null}

            {/* Manual Register Inputs (Exact Approved Order) */}
            <SurfaceCard>
              <Text style={[styles.cardSectionTitle, { color: colors.text }]}>
                1. Manual Register Inputs
              </Text>

              <View style={styles.twoCol}>
                <AppInput
                  label="No. of Bills *"
                  value={totalBills}
                  onChangeText={setTotalBills}
                  placeholder="0"
                  keyboardType="number-pad"
                  editable={!isLockedHistorical}
                  style={styles.colHalf}
                />
                <AppInput
                  label="Total Sale (₹) *"
                  value={grandTotal}
                  onChangeText={setGrandTotal}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  editable={!isLockedHistorical}
                  style={styles.colHalf}
                />
              </View>

              <View style={styles.twoCol}>
                <AppInput
                  label="GPay Amount (₹) *"
                  value={gpayAmount}
                  onChangeText={setGpayAmount}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  editable={!isLockedHistorical}
                  leftIcon={<Smartphone size={16} color={colors.info} />}
                  style={styles.colHalf}
                />
                <AppInput
                  label="Opening Balance *"
                  value={openingBalance}
                  onChangeText={setOpeningBalance}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  editable={!isLockedHistorical}
                  leftIcon={<Banknote size={16} color={colors.primary} />}
                  style={styles.colHalf}
                />
              </View>

              <AppInput
                label="After 12 AM Cash Sale (₹) *"
                value={after12am}
                onChangeText={setAfter12am}
                placeholder="0.00"
                keyboardType="decimal-pad"
                editable={!isLockedHistorical}
              />

              <AppInput
                label="Note (Optional)"
                value={note}
                onChangeText={setNote}
                placeholder="Closing remarks or variance note..."
                autoCapitalize="sentences"
                editable={!isLockedHistorical}
                style={{ marginBottom: 0 }}
              />
            </SurfaceCard>

            {/* Live Digital Register Tape Card */}
            <LinearGradient
              colors={colors.heroGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.tapeCard}
            >
              <View style={styles.tapeHeader}>
                <View style={styles.tapeTitleRow}>
                  <ReceiptText size={16} color={colors.heroAccent} />
                  <Text style={styles.tapeTitle}>2. Live Register Tape</Text>
                </View>
                <Text style={styles.tapeTag}>AUTO-CALCULATED</Text>
              </View>

              <View style={styles.tapeLines}>
                <TapeRow label="Cash Sale (Total − GPay − Credit)" value={formatCurrency(computedCash)} accent />
                <TapeRow label="+ Opening Balance" value={formatCurrency(openingNum)} />
                <TapeRow label="+ Due Collection (Cash)" value={formatCurrency(dueCollectionCash)} />
                <TapeRow label="+ After 12 AM Cash Sale" value={formatCurrency(after12Num)} />
                <TapeRow label="− Today's Expenses" value={`-${formatCurrency(expensesTotal)}`} negative />
              </View>

              <View style={styles.tapeMetaRow}>
                <View style={styles.tapeMetaChip}>
                  <Text style={styles.tapeMetaLabel}>Credit Sales</Text>
                  <Text style={[styles.tapeMetaVal, TABULAR_NUMS]}>{formatCurrency(creditAmt)}</Text>
                </View>
                <View style={styles.tapeMetaChip}>
                  <Text style={styles.tapeMetaLabel}>Total Due Coll.</Text>
                  <Text style={[styles.tapeMetaVal, TABULAR_NUMS]}>{formatCurrency(dueCollection)}</Text>
                </View>
              </View>

              <View style={styles.tapeDivider} />

              <View style={styles.drawerTotalRow}>
                <View>
                  <Text style={styles.drawerLabel}>CASH IN DRAWER</Text>
                  <Text style={styles.drawerSub}>Expected physical cash at close</Text>
                </View>
                <Text style={[styles.drawerAmount, TABULAR_NUMS]}>
                  {formatCurrency(cashInDrawer)}
                </Text>
              </View>
            </LinearGradient>

            {/* Primary Sticky-Style Submit CTA */}
            <AppButton
              label={existingRecord ? 'Update Billing Entry' : 'Save Daily Billing'}
              onPress={handleSave}
              disabled={!canSubmit}
              loading={saving}
              icon={
                <CircleCheck
                  size={18}
                  color={canSubmit ? colors.primaryText : colors.textMuted}
                />
              }
            />
          </ScrollView>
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
            {billingLoading && billings.length === 0 ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
            ) : billings.length === 0 ? (
              <EmptyState
                icon={<ReceiptText size={24} color={colors.textMuted} />}
                title="No billing records yet"
                subtitle="Record your first daily closing on the POS Register tab."
                action={
                  <AppButton label="Open POS Register" onPress={() => setTab('register')} />
                }
              />
            ) : (
              billings.map((item) => {
                const canEdit = isOwner || item.date === todayStr;
                return (
                  <SurfaceCard key={item.date} style={styles.historyCard}>
                    <View style={styles.historyTop}>
                      <View>
                        <Text style={[styles.historyDate, { color: colors.text }]}>
                          {formatReadableDate(item.date)}
                        </Text>
                        <Text style={[styles.historySub, { color: colors.textMuted }]}>
                          {item.total_bills} bills · By{' '}
                          {item.created_by_detail?.name || item.created_by_detail?.username || 'Staff'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.historyTotal, TABULAR_NUMS, { color: colors.primary }]}>
                          {formatCurrency(item.grand_total)}
                        </Text>
                        <Text style={[styles.historyDrawer, TABULAR_NUMS, { color: colors.textSecondary }]}>
                          Drawer {formatCurrency(item.closing_cash)}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.pillGrid, { backgroundColor: colors.surfaceAlt }]}>
                      <MiniStat label="Cash" val={formatCurrency(item.cash_amount)} colors={colors} />
                      <MiniStat label="GPay" val={formatCurrency(item.gpay_amount)} colors={colors} />
                      <MiniStat label="Credit" val={formatCurrency(item.credit_amount)} colors={colors} />
                      <MiniStat label="Expenses" val={formatCurrency(item.expenses_total)} colors={colors} />
                    </View>

                    <View style={styles.historyActions}>
                      {canEdit ? (
                        <Pressable
                          onPress={() => handleSelectHistoryForEdit(item)}
                          style={[styles.actionChip, { backgroundColor: colors.primarySoft }]}
                        >
                          <Pencil size={13} color={colors.primary} />
                          <Text style={[styles.actionChipText, { color: colors.primary }]}>
                            Edit
                          </Text>
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={() => handleOpenAudit(item.date)}
                        style={[styles.actionChip, { backgroundColor: colors.surfaceAlt }]}
                      >
                        <History size={13} color={colors.textSecondary} />
                        <Text style={[styles.actionChipText, { color: colors.textSecondary }]}>
                          Audit ({item.audit_count || 0})
                        </Text>
                      </Pressable>

                      {isOwner ? (
                        <Pressable
                          onPress={() => handleDelete(item)}
                          style={[styles.actionChip, { backgroundColor: colors.dangerSoft }]}
                        >
                          <Trash2 size={13} color={colors.danger} />
                          <Text style={[styles.actionChipText, { color: colors.danger }]}>
                            Delete
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </SurfaceCard>
                );
              })
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      {/* Audit Trail Bottom Sheet */}
      <BottomSheetModal
        visible={Boolean(auditModalDate)}
        onClose={() => setAuditModalDate(null)}
        title="Billing Audit Trail"
        subtitle={auditModalDate ? formatReadableDate(auditModalDate) : ''}
      >
        {auditLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
        ) : billingAuditLogs.length === 0 ? (
          <Text style={[styles.emptyAudit, { color: colors.textMuted }]}>
            No audit entries recorded for this date.
          </Text>
        ) : (
          <View style={{ gap: 12 }}>
            {billingAuditLogs.map((log) => (
              <View
                key={log.id}
                style={[
                  styles.auditRow,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                ]}
              >
                <View style={styles.auditTop}>
                  <Badge
                    label={log.action}
                    tone={
                      log.action === 'CREATED'
                        ? 'success'
                        : log.action === 'DELETED'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                  <View style={styles.auditTimeRow}>
                    <Clock size={12} color={colors.textMuted} />
                    <Text style={[styles.auditTime, { color: colors.textMuted }]}>
                      {new Date(log.timestamp).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.auditBy, { color: colors.text }]}>
                  By {log.changed_by_name}
                </Text>
                {log.changes && typeof log.changes === 'object' ? (
                  <View style={styles.diffList}>
                    {Object.entries(log.changes).map(([field, diff]) => (
                      <Text key={field} style={[styles.diffLine, { color: colors.textSecondary }]}>
                        • {FIELD_LABELS[field] || field}: {diff?.old ?? '—'} →{' '}
                        <Text style={{ color: colors.text, fontWeight: '700' }}>
                          {diff?.new ?? '—'}
                        </Text>
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </BottomSheetModal>
    </SafeAreaView>
  );
}

function TapeRow({ label, value, accent = false, negative = false }) {
  return (
    <View style={styles.tapeRow}>
      <Text style={styles.tapeRowLabel}>{label}</Text>
      <Text
        style={[
          styles.tapeRowVal,
          TABULAR_NUMS,
          accent ? { color: '#86efac' } : negative ? { color: '#fda4af' } : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function MiniStat({ label, val, colors }) {
  return (
    <View style={styles.miniStat}>
      <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.miniStatVal, TABULAR_NUMS, { color: colors.text }]} numberOfLines={1}>
        {val}
      </Text>
    </View>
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPill: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentContainer: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
  },
  dateCard: {
    gap: 10,
  },
  dateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  cardSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 14,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  colHalf: {
    flex: 1,
  },
  tapeCard: {
    borderRadius: RADII.xl,
    padding: 18,
  },
  tapeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  tapeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tapeTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  tapeTag: {
    color: '#bbf7d0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  tapeLines: {
    gap: 8,
  },
  tapeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tapeRowLabel: {
    color: 'rgba(240, 253, 244, 0.8)',
    fontSize: 13,
    fontWeight: '600',
  },
  tapeRowVal: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  tapeMetaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  tapeMetaChip: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: RADII.sm,
    padding: 10,
  },
  tapeMetaLabel: {
    color: 'rgba(240, 253, 244, 0.68)',
    fontSize: 11,
    fontWeight: '600',
  },
  tapeMetaVal: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  tapeDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 14,
  },
  drawerTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerLabel: {
    color: '#bbf7d0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  drawerSub: {
    color: 'rgba(240,253,244,0.72)',
    fontSize: 11,
    marginTop: 2,
  },
  drawerAmount: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  historyCard: {
    gap: 12,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  historyDate: {
    fontSize: 15,
    fontWeight: '800',
  },
  historySub: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  historyTotal: {
    fontSize: 18,
    fontWeight: '900',
  },
  historyDrawer: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  pillGrid: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    padding: 10,
    gap: 6,
  },
  miniStat: {
    flex: 1,
    alignItems: 'center',
  },
  miniStatLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  miniStatVal: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  historyActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyAudit: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13,
  },
  auditRow: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  auditTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  auditBy: {
    fontSize: 13,
    fontWeight: '700',
  },
  diffList: {
    gap: 3,
    marginTop: 2,
  },
  diffLine: {
    fontSize: 12,
    lineHeight: 17,
  },
});
