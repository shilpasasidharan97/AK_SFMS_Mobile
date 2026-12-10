import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowLeft,
  Banknote,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Landmark,
  RefreshCw,
  TriangleExclamationPoint,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useStaffStore } from '../src/store/staffStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { BottomSheetModal } from '../src/components/ui/BottomSheetModal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { formatCurrency, getInitials } from '../src/utils/formatters';
import { getCurrentMonthLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const formatMonthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[(m || 1) - 1]} ${y}`;
};

const shiftYearMonth = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function SalaryScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const currentMonth = getCurrentMonthLocalStr();

  const staffList = useStaffStore((s) => s.staffList);
  const salarySlips = useStaffStore((s) => s.salarySlips);
  const loading = useStaffStore((s) => s.loading);
  const fetchStaffOverview = useStaffStore((s) => s.fetchStaffOverview);
  const generateSalaries = useStaffStore((s) => s.generateSalaries);
  const disburseSalary = useStaffStore((s) => s.disburseSalary);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [computing, setComputing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const autoComputedRef = useRef(false);

  // Pay Salary Bottom Sheet
  const [paySlip, setPaySlip] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState(''); // 'CASH' | 'BANK_TRANSFER' | ''
  const [payNotes, setPayNotes] = useState('');
  const [disbursing, setDisbursing] = useState(false);
  const [payErr, setPayErr] = useState(null);

  // Auto-compute current month on mount & refresh slips whenever screen gains focus
  useEffect(() => {
    const boot = async () => {
      if (!autoComputedRef.current) {
        autoComputedRef.current = true;
        setComputing(true);
        await generateSalaries(currentMonth);
        setComputing(false);
      }
    };
    boot();
  }, [currentMonth, generateSalaries]);

  useFocusEffect(
    useCallback(() => {
      if (autoComputedRef.current) {
        fetchStaffOverview();
      }
    }, [fetchStaffOverview])
  );

  const staffMap = useMemo(() => {
    const m = {};
    for (const s of staffList) {
      m[s.id] = s;
    }
    return m;
  }, [staffList]);

  const monthSlips = useMemo(
    () => salarySlips.filter((s) => s.month === selectedMonth),
    [salarySlips, selectedMonth]
  );

  const summary = useMemo(() => {
    return monthSlips.reduce(
      (acc, s) => {
        acc.net += Number(s.net || 0);
        acc.paid += Number(s.amount_paid || 0);
        acc.remaining += Number(s.remaining_amount || 0);
        if (s.is_paid) acc.settledCount += 1;
        return acc;
      },
      { net: 0, paid: 0, remaining: 0, settledCount: 0 }
    );
  }, [monthSlips]);

  const handleComputeMonth = async (monthStr = selectedMonth) => {
    haptics.light();
    setComputing(true);
    const res = await generateSalaries(monthStr);
    setComputing(false);
    if (res.ok) haptics.success();
    else haptics.error();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchStaffOverview();
    setRefreshing(false);
  };

  const openPaySheet = (slip) => {
    haptics.light();
    setPayErr(null);
    setPaySlip(slip);
    setPayAmount('');
    setPayMode('');
    setPayNotes('');
  };

  const maxPay = Number(paySlip?.remaining_amount || 0);
  const payNum = parseFloat(payAmount);
  const payExceeds = Number.isFinite(payNum) && payNum > maxPay;
  const canDisburse =
    Boolean(paySlip) &&
    Number.isFinite(payNum) &&
    payNum > 0 &&
    !payExceeds &&
    (payMode === 'CASH' || payMode === 'BANK_TRANSFER') &&
    !disbursing;

  const handleDisburse = async () => {
    if (!canDisburse) return;
    setDisbursing(true);
    setPayErr(null);
    const res = await disburseSalary(paySlip.id, {
      amount: payNum.toFixed(2),
      payment_mode: payMode,
      notes: payNotes.trim(),
    });
    setDisbursing(false);
    if (res.ok) {
      haptics.success();
      setPaySlip(null);
    } else {
      haptics.error();
      setPayErr(res.error);
    }
  };

  const progressPct =
    summary.net > 0 ? Math.min(100, Math.round((summary.paid / summary.net) * 100)) : 0;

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
            <Text style={[styles.title, { color: colors.text }]}>Salary Payroll</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Hourly Compute & Partial Payouts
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
        {/* Month Switcher + Compute Action */}
        <SurfaceCard style={styles.monthCard}>
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => {
                haptics.light();
                setSelectedMonth((m) => shiftYearMonth(m, -1));
              }}
              style={[styles.navBtn, { backgroundColor: colors.surfaceAlt }]}
            >
              <ChevronLeft size={18} color={colors.text} />
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <Text style={[styles.monthTitle, { color: colors.text }]}>
                {formatMonthLabel(selectedMonth)}
              </Text>
              {selectedMonth === currentMonth ? (
                <Text style={[styles.monthTag, { color: colors.primary }]}>Current Month</Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                haptics.light();
                setSelectedMonth((m) => shiftYearMonth(m, 1));
              }}
              disabled={selectedMonth >= currentMonth}
              style={[
                styles.navBtn,
                {
                  backgroundColor: colors.surfaceAlt,
                  opacity: selectedMonth >= currentMonth ? 0.4 : 1,
                },
              ]}
            >
              <ChevronRight size={18} color={colors.text} />
            </Pressable>
          </View>

          <Pressable
            onPress={() => handleComputeMonth(selectedMonth)}
            disabled={computing}
            style={[
              styles.computeBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
            ]}
          >
            {computing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <RefreshCw size={15} color={colors.primary} />
            )}
            <Text style={[styles.computeText, { color: colors.primary }]}>
              {computing
                ? 'Computing Hourly Sheet...'
                : `Compute ${formatMonthLabel(selectedMonth)} Sheet`}
            </Text>
          </Pressable>
        </SurfaceCard>

        {/* Hero Payroll Summary */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <Text style={styles.heroTag}>REMAINING PAYROLL TO PAY</Text>
            <View style={styles.settledPill}>
              <Text style={styles.settledText}>
                {summary.settledCount}/{monthSlips.length} settled
              </Text>
            </View>
          </View>
          <Text style={[styles.heroAmount, TABULAR_NUMS]}>
            {formatCurrency(summary.remaining)}
          </Text>

          <View style={styles.heroTrack}>
            <View style={[styles.heroFill, { width: `${progressPct}%` }]} />
          </View>

          <View style={styles.heroSplit}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Total Net</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                {formatCurrency(summary.net)}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>Paid So Far</Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                {formatCurrency(summary.paid)}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Employee Salary Cards */}
        {(loading || computing) && monthSlips.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
        ) : monthSlips.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={24} color={colors.textMuted} />}
            title={`No salary slips for ${formatMonthLabel(selectedMonth)}`}
            subtitle="Ensure attendance is approved for this month, then tap Compute Sheet above."
          />
        ) : (
          monthSlips.map((slip) => {
            const staff = staffMap[slip.staff_id];
            const net = Number(slip.net || 0);
            const paid = Number(slip.amount_paid || 0);
            const rem = Number(slip.remaining_amount || 0);
            const pct = net > 0 ? Math.min(100, Math.round((paid / net) * 100)) : 0;
            const tone =
              slip.payment_status === 'PAID'
                ? 'success'
                : slip.payment_status === 'PARTIAL'
                  ? 'warning'
                  : 'danger';

            return (
              <SurfaceCard key={slip.id} style={styles.slipCard}>
                <View style={styles.slipTop}>
                  <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[styles.avatarText, { color: colors.primary }]}>
                      {getInitials(staff?.name || 'ST')}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.staffName, { color: colors.text }]}>
                      {staff?.name || 'Staff Member'}
                    </Text>
                    <Text style={[styles.rateLine, TABULAR_NUMS, { color: colors.textMuted }]}>
                      {Number(slip.total_hours || 0)} hrs × {formatCurrency(slip.hourly_rate_snapshot)}/hr
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[styles.netAmt, TABULAR_NUMS, { color: colors.text }]}>
                      {formatCurrency(net)}
                    </Text>
                    <Badge label={slip.payment_status} tone={tone} />
                  </View>
                </View>

                {/* Deductions & Progress */}
                <View style={[styles.calcBox, { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[styles.calcText, TABULAR_NUMS, { color: colors.textSecondary }]}>
                    Gross {formatCurrency(slip.gross)}
                    {Number(slip.advance_deduction || 0) > 0
                      ? ` − Adv ${formatCurrency(slip.advance_deduction)}`
                      : ''}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: slip.is_paid ? colors.success : colors.warning,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.barMeta}>
                    <Text style={[styles.barMetaText, TABULAR_NUMS, { color: colors.success }]}>
                      Paid {formatCurrency(paid)}
                    </Text>
                    <Text
                      style={[
                        styles.barMetaText,
                        TABULAR_NUMS,
                        { color: rem > 0 ? colors.danger : colors.textMuted },
                      ]}
                    >
                      {rem > 0 ? `Rem ${formatCurrency(rem)}` : 'Settled'}
                    </Text>
                  </View>
                </View>

                {/* Installment History Pills (if any partial/full payments exist) */}
                {Array.isArray(slip.payments) && slip.payments.length > 0 ? (
                  <View style={styles.installmentWrap}>
                    {slip.payments.map((p) => (
                      <View
                        key={p.id}
                        style={[
                          styles.installmentPill,
                          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.installmentText, TABULAR_NUMS, { color: colors.text }]}>
                          {formatCurrency(p.amount)} · {p.payment_mode === 'BANK_TRANSFER' ? 'Bank' : 'Cash'}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {!slip.is_paid && rem > 0 ? (
                  <AppButton
                    label={paid > 0 ? `Pay Remaining (${formatCurrency(rem)})` : 'Pay Salary'}
                    onPress={() => openPaySheet(slip)}
                    style={{ height: 44 }}
                  />
                ) : null}
              </SurfaceCard>
            );
          })
        )}
      </ScrollView>

      {/* Partial / Full Salary Payout Bottom Sheet */}
      <BottomSheetModal
        visible={Boolean(paySlip)}
        onClose={() => setPaySlip(null)}
        title={`Pay ${staffMap[paySlip?.staff_id]?.name || 'Staff'}`}
        subtitle={`${paySlip?.month || ''} · Remaining: ${formatCurrency(maxPay)}`}
      >
        {payErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{payErr}</Text>
          </View>
        ) : null}

        <View style={styles.amtRow}>
          <Text style={[styles.amtLabel, { color: colors.textSecondary }]}>
            Payout Amount (₹) *
          </Text>
          <Pressable
            onPress={() => {
              haptics.light();
              setPayAmount(String(maxPay));
            }}
            style={[styles.fillPill, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.fillPillText, { color: colors.primary }]}>
              Fill Full ({formatCurrency(maxPay)})
            </Text>
          </Pressable>
        </View>

        <AppInput
          value={payAmount}
          onChangeText={setPayAmount}
          placeholder="Enter full or partial payout amount"
          keyboardType="decimal-pad"
          error={payExceeds ? `Cannot exceed remaining ${formatCurrency(maxPay)}` : null}
        />

        <Text style={[styles.modeHeading, { color: colors.textSecondary }]}>
          Payment Mode *
        </Text>
        <View style={styles.modeCards}>
          <Pressable
            onPress={() => {
              haptics.light();
              setPayMode('CASH');
            }}
            style={[
              styles.modeCard,
              {
                backgroundColor: payMode === 'CASH' ? colors.primarySoft : colors.surfaceAlt,
                borderColor: payMode === 'CASH' ? colors.primary : colors.border,
              },
            ]}
          >
            <Banknote size={20} color={payMode === 'CASH' ? colors.primary : colors.textSecondary} />
            <Text
              style={[
                styles.modeCardTitle,
                { color: payMode === 'CASH' ? colors.primary : colors.text },
              ]}
            >
              Cash
            </Text>
            <Text style={[styles.modeCardSub, { color: colors.textMuted }]}>
              Adds to Today's Expense + Cash Ledger
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              haptics.light();
              setPayMode('BANK_TRANSFER');
            }}
            style={[
              styles.modeCard,
              {
                backgroundColor: payMode === 'BANK_TRANSFER' ? colors.infoSoft : colors.surfaceAlt,
                borderColor: payMode === 'BANK_TRANSFER' ? colors.info : colors.border,
              },
            ]}
          >
            <Landmark
              size={20}
              color={payMode === 'BANK_TRANSFER' ? colors.info : colors.textSecondary}
            />
            <Text
              style={[
                styles.modeCardTitle,
                { color: payMode === 'BANK_TRANSFER' ? colors.info : colors.text },
              ]}
            >
              Bank Payout
            </Text>
            <Text style={[styles.modeCardSub, { color: colors.textMuted }]}>
              Cash Ledger only (not Today's Expense)
            </Text>
          </Pressable>
        </View>

        <AppInput
          label="Notes (Optional)"
          value={payNotes}
          onChangeText={setPayNotes}
          placeholder="Part 1 salary, UTR ref..."
          autoCapitalize="sentences"
        />

        <AppButton
          label="Confirm Salary Payout"
          onPress={handleDisburse}
          disabled={!canDisburse}
          loading={disbursing}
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
    paddingBottom: 32,
    gap: 14,
  },
  monthCard: {
    gap: 12,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  monthTag: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  computeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  computeText: {
    fontSize: 13,
    fontWeight: '800',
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
  settledPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  settledText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 5,
    marginBottom: 12,
  },
  heroTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
    marginBottom: 14,
  },
  heroFill: {
    height: '100%',
    backgroundColor: '#86efac',
    borderRadius: 99,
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
  slipCard: {
    padding: 15,
    gap: 12,
  },
  slipTop: {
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
  staffName: {
    fontSize: 16,
    fontWeight: '800',
  },
  rateLine: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  netAmt: {
    fontSize: 17,
    fontWeight: '900',
  },
  calcBox: {
    borderRadius: RADII.md,
    padding: 11,
    gap: 7,
  },
  calcText: {
    fontSize: 12,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
  barMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barMetaText: {
    fontSize: 11,
    fontWeight: '800',
  },
  installmentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  installmentPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  installmentText: {
    fontSize: 11,
    fontWeight: '700',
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
  amtRow: {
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
  modeHeading: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  modeCards: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  modeCard: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    padding: 12,
    gap: 5,
  },
  modeCardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  modeCardSub: {
    fontSize: 11,
    lineHeight: 15,
  },
});
