import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Plus,
  SlidersHorizontal,
  TriangleExclamationPoint,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useFinanceStore } from '../src/store/financeStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { DatePickerField } from '../src/components/ui/DatePickerField';
import { BottomSheetModal } from '../src/components/ui/BottomSheetModal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { formatCurrency } from '../src/utils/formatters';
import { formatReadableDate, getTodayLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

export default function CashFlowScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();

  const ledger = useFinanceStore((s) => s.ledger);
  const adjustments = useFinanceStore((s) => s.adjustments);
  const ledgerLoading = useFinanceStore((s) => s.ledgerLoading);
  const fetchLedger = useFinanceStore((s) => s.fetchLedger);
  const createAdjustment = useFinanceStore((s) => s.createAdjustment);

  const [refreshing, setRefreshing] = useState(false);
  const [expandedDate, setExpandedDate] = useState(null);

  // Adjustment Bottom Sheet State
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjDate, setAdjDate] = useState(getTodayLocalStr());
  const [adjDirection, setAdjDirection] = useState(''); // 'ADD' | 'SUB' | ''
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  useFocusEffect(
    useCallback(() => {
      fetchLedger();
    }, [fetchLedger])
  );

  const latest = ledger[0] || null;

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchLedger();
    setRefreshing(false);
  };

  const openAdjustSheet = () => {
    haptics.light();
    setFormError(null);
    setAdjDate(getTodayLocalStr());
    setAdjDirection('');
    setAdjAmount('');
    setAdjReason('');
    setAdjOpen(true);
  };

  const adjAmtNum = parseFloat(adjAmount);
  const canSubmitAdj =
    adjDate.trim() !== '' &&
    (adjDirection === 'ADD' || adjDirection === 'SUB') &&
    Number.isFinite(adjAmtNum) &&
    adjAmtNum > 0 &&
    adjReason.trim().length >= 3 &&
    !submitting;

  const handleSaveAdjustment = async () => {
    if (!canSubmitAdj) return;
    setSubmitting(true);
    setFormError(null);
    const signed = adjDirection === 'SUB' ? -Math.abs(adjAmtNum) : Math.abs(adjAmtNum);
    const res = await createAdjustment({
      date: adjDate,
      amount: signed.toFixed(2),
      reason: adjReason.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      haptics.success();
      setAdjOpen(false);
    } else {
      haptics.error();
      setFormError(res.error);
    }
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
            <Text style={[styles.title, { color: colors.text }]}>Cash Flow</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Daily Running Statement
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
        {/* Hero Closing Balance Card */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <Text style={styles.heroTag}>RUNNING CLOSING BALANCE</Text>
            {latest?.date ? (
              <Text style={styles.heroDate}>{formatReadableDate(latest.date)}</Text>
            ) : null}
          </View>

          <Text style={[styles.heroBalance, TABULAR_NUMS]}>
            {formatCurrency(latest?.closing_balance || 0)}
          </Text>

          <View style={styles.heroActions}>
            <View style={styles.openingChip}>
              <Text style={styles.openingLabel}>Opening</Text>
              <Text style={[styles.openingVal, TABULAR_NUMS]}>
                {formatCurrency(latest?.opening_balance || 0)}
              </Text>
            </View>
            <Pressable
              onPress={openAdjustSheet}
              style={({ pressed }) => [
                styles.adjustBtn,
                { opacity: pressed ? 0.82 : 1 },
              ]}
            >
              <SlidersHorizontal size={15} color="#052e16" />
              <Text style={styles.adjustBtnText}>Adjust Balance</Text>
            </Pressable>
          </View>
        </LinearGradient>

        {/* Bank-Statement Day-by-Day Expandable Ledger */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
          DAILY LEDGER STATEMENT ({ledger.length})
        </Text>

        {ledgerLoading && ledger.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
        ) : ledger.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={24} color={colors.textMuted} />}
            title="No ledger entries yet"
            subtitle="Cash flow updates automatically when you log billing, expenses, purchases, or salaries."
          />
        ) : (
          ledger.map((day) => {
            const isOpen = expandedDate === day.date;
            const inflow =
              Number(day.billing_total || 0) + Number(day.customer_receipts_total || 0);
            const outflow =
              Number(day.purchase_total || 0) +
              Number(day.expense_total || 0) +
              Number(day.salary_total || 0);
            const net =
              Number(day.closing_balance || 0) - Number(day.opening_balance || 0);

            return (
              <SurfaceCard key={day.date} padded={false} style={{ overflow: 'hidden' }}>
                <Pressable
                  onPress={() => {
                    haptics.light();
                    setExpandedDate(isOpen ? null : day.date);
                  }}
                  style={styles.dayHeader}
                >
                  <View
                    style={[
                      styles.netIcon,
                      {
                        backgroundColor: net >= 0 ? colors.successSoft : colors.dangerSoft,
                      },
                    ]}
                  >
                    {net >= 0 ? (
                      <ArrowDownLeft size={17} color={colors.success} />
                    ) : (
                      <ArrowUpRight size={17} color={colors.danger} />
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dayDate, { color: colors.text }]}>
                      {formatReadableDate(day.date)}
                    </Text>
                    <Text style={[styles.daySub, TABULAR_NUMS, { color: colors.textMuted }]}>
                      In {formatCurrency(inflow)} · Out {formatCurrency(outflow)}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', marginRight: 6 }}>
                    <Text style={[styles.dayClosing, TABULAR_NUMS, { color: colors.text }]}>
                      {formatCurrency(day.closing_balance)}
                    </Text>
                    <Text
                      style={[
                        styles.dayNet,
                        TABULAR_NUMS,
                        { color: net >= 0 ? colors.success : colors.danger },
                      ]}
                    >
                      {net >= 0 ? '+' : ''}
                      {formatCurrency(net)}
                    </Text>
                  </View>

                  {isOpen ? (
                    <ChevronUp size={18} color={colors.textMuted} />
                  ) : (
                    <ChevronDown size={18} color={colors.textMuted} />
                  )}
                </Pressable>

                {isOpen ? (
                  <View
                    style={[
                      styles.dayBody,
                      { backgroundColor: colors.surfaceAlt, borderTopColor: colors.border },
                    ]}
                  >
                    <StatementRow label="Opening Balance" val={formatCurrency(day.opening_balance)} colors={colors} />
                    <StatementRow label="+ Daily Billing" val={`+${formatCurrency(day.billing_total)}`} tone="success" colors={colors} />
                    <StatementRow label="+ Customer Receipts" val={`+${formatCurrency(day.customer_receipts_total)}`} tone="success" colors={colors} />
                    <StatementRow label="− Purchases" val={`-${formatCurrency(day.purchase_total)}`} tone="danger" colors={colors} />
                    <StatementRow label="− Expenses" val={`-${formatCurrency(day.expense_total)}`} tone="danger" colors={colors} />
                    <StatementRow label="− Salaries Paid" val={`-${formatCurrency(day.salary_total)}`} tone="danger" colors={colors} />
                    {Number(day.adjustments_total || 0) !== 0 ? (
                      <StatementRow
                        label="± Balance Adjustments"
                        val={`${Number(day.adjustments_total) >= 0 ? '+' : ''}${formatCurrency(day.adjustments_total)}`}
                        tone={Number(day.adjustments_total) >= 0 ? 'info' : 'warning'}
                        colors={colors}
                      />
                    ) : null}
                    <View style={[styles.stmtDivider, { backgroundColor: colors.border }]} />
                    <StatementRow
                      label="Closing Balance"
                      val={formatCurrency(day.closing_balance)}
                      bold
                      colors={colors}
                    />
                  </View>
                ) : null}
              </SurfaceCard>
            );
          })
        )}

        {/* Recent Manual Adjustments */}
        {adjustments.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
              RECENT ADJUSTMENTS ({adjustments.length})
            </Text>
            <SurfaceCard padded={false} style={{ overflow: 'hidden' }}>
              {adjustments.slice(0, 8).map((adj, idx) => {
                const pos = Number(adj.amount || 0) >= 0;
                return (
                  <View
                    key={adj.id}
                    style={[
                      styles.adjRow,
                      idx > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : null,
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.adjReason, { color: colors.text }]}>
                        {adj.reason}
                      </Text>
                      <Text style={[styles.adjDate, { color: colors.textMuted }]}>
                        {formatReadableDate(adj.date)}
                      </Text>
                    </View>
                    <Badge
                      label={`${pos ? '+' : ''}${formatCurrency(adj.amount)}`}
                      tone={pos ? 'success' : 'danger'}
                    />
                  </View>
                );
              })}
            </SurfaceCard>
          </View>
        ) : null}
      </ScrollView>

      {/* Balance Adjustment Bottom Sheet */}
      <BottomSheetModal
        visible={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Balance Adjustment"
        subtitle="Record an owner cash injection or manual withdrawal"
      >
        {formError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <DatePickerField
          label="Adjustment Date *"
          value={adjDate}
          onChange={setAdjDate}
          disableFuture
        />

        <Text style={[styles.dirLabel, { color: colors.textSecondary }]}>
          Adjustment Type *
        </Text>
        <View style={styles.dirRow}>
          {[
            { id: 'ADD', label: '+ Add Cash', tone: colors.success, soft: colors.successSoft },
            { id: 'SUB', label: '− Deduct Cash', tone: colors.danger, soft: colors.dangerSoft },
          ].map((opt) => {
            const active = adjDirection === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  haptics.light();
                  setAdjDirection(opt.id);
                }}
                style={[
                  styles.dirBtn,
                  {
                    backgroundColor: active ? opt.soft : colors.surfaceAlt,
                    borderColor: active ? opt.tone : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dirBtnText,
                    { color: active ? opt.tone : colors.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <AppInput
          label="Amount (₹) *"
          value={adjAmount}
          onChangeText={setAdjAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <AppInput
          label="Reason *"
          value={adjReason}
          onChangeText={setAdjReason}
          placeholder="Owner cash top-up, bank deposit..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Save Adjustment"
          onPress={handleSaveAdjustment}
          disabled={!canSubmitAdj}
          loading={submitting}
          icon={
            <Plus
              size={18}
              color={canSubmitAdj ? colors.primaryText : colors.textMuted}
            />
          }
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>
    </SafeAreaView>
  );
}

function StatementRow({ label, val, tone = null, bold = false, colors }) {
  const color =
    tone === 'success'
      ? colors.success
      : tone === 'danger'
        ? colors.danger
        : tone === 'info'
          ? colors.info
          : tone === 'warning'
            ? colors.warning
            : colors.text;

  return (
    <View style={styles.stmtRow}>
      <Text
        style={[
          styles.stmtLabel,
          { color: bold ? colors.text : colors.textSecondary, fontWeight: bold ? '800' : '600' },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.stmtVal,
          TABULAR_NUMS,
          { color, fontWeight: bold ? '900' : '700' },
        ]}
      >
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
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 20,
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
  heroDate: {
    color: 'rgba(240,253,244,0.8)',
    fontSize: 11,
    fontWeight: '700',
  },
  heroBalance: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.9,
    marginTop: 6,
    marginBottom: 16,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  openingChip: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  openingLabel: {
    color: 'rgba(240,253,244,0.7)',
    fontSize: 10,
    fontWeight: '600',
  },
  openingVal: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#86efac',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.md,
  },
  adjustBtnText: {
    color: '#052e16',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    paddingHorizontal: 2,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  netIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDate: {
    fontSize: 14,
    fontWeight: '800',
  },
  daySub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  dayClosing: {
    fontSize: 15,
    fontWeight: '900',
  },
  dayNet: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
  },
  dayBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  stmtRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stmtLabel: {
    fontSize: 13,
  },
  stmtVal: {
    fontSize: 13,
  },
  stmtDivider: {
    height: 1,
    marginVertical: 4,
  },
  adjRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  adjReason: {
    fontSize: 14,
    fontWeight: '700',
  },
  adjDate: {
    fontSize: 11,
    marginTop: 2,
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
  dirLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  dirRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  dirBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
