import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
  TriangleExclamationPoint,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  KeyRound,
  LayoutGrid,
  Pin,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { useDashboardStore } from '../../src/store/dashboardStore';
import { SurfaceCard } from '../../src/components/ui/SurfaceCard';
import { Badge } from '../../src/components/ui/Badge';
import { ThemeTogglePill } from '../../src/components/ui/ThemeTogglePill';
import { ChangePasswordSheet } from '../../src/components/ChangePasswordSheet';
import { RADII, TABULAR_NUMS } from '../../src/constants/theme';
import { formatCompactCurrency, formatCurrency } from '../../src/utils/formatters';
import { formatReadableDate, getTimeGreeting, getTodayLocalStr } from '../../src/utils/dateUtils';
import { haptics } from '../../src/utils/haptics';

function MiniBarChart({ data, colors }) {
  if (!Array.isArray(data) || data.length === 0) return null;
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [Number(d.Revenue || 0), Number(d.Expenses || 0)])
  );

  return (
    <SurfaceCard style={styles.sectionCard}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleGroup}>
          <TrendingUp size={17} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            7-Day Cash Pulse
          </Text>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>In</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.danger }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>Out</Text>
          </View>
        </View>
      </View>

      <View style={styles.chartRow}>
        {data.map((day) => {
          const revH = Math.max(4, Math.round((Number(day.Revenue || 0) / maxVal) * 86));
          const expH = Math.max(4, Math.round((Number(day.Expenses || 0) / maxVal) * 86));
          return (
            <View key={day.date} style={styles.barCol}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { height: revH, backgroundColor: colors.primary },
                  ]}
                />
                <View
                  style={[
                    styles.barFill,
                    { height: expH, backgroundColor: colors.danger, opacity: 0.85 },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, { color: colors.textMuted }]}>
                {day.name}
              </Text>
            </View>
          );
        })}
      </View>
    </SurfaceCard>
  );
}

export default function DashboardScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();

  const user = useAuthStore((s) => s.currentUser);
  const summary = useDashboardStore((s) => s.summary);
  const isLoading = useDashboardStore((s) => s.isLoading);
  const isRefreshing = useDashboardStore((s) => s.isRefreshing);
  const error = useDashboardStore((s) => s.error);
  const fetchSummary = useDashboardStore((s) => s.fetchSummary);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const role = user?.role || 'STAFF';
  const isOwner = role === 'OWNER';
  const isManagerOrOwner = role === 'OWNER' || role === 'MANAGER';
  const displayRole = user?.designation_name || (isOwner ? 'Owner' : role);
  const firstName = (user?.name || user?.username || 'Team').split(' ')[0];

  useEffect(() => {
    if (user?.id) {
      fetchSummary();
    }
  }, [user?.id, fetchSummary]);

  const handleRefresh = () => {
    haptics.light();
    fetchSummary({ refresh: true });
  };

  const dailyRevenue = Number(summary?.daily_revenue || 0);
  const dailyExpense = Number(summary?.daily_expense || 0);
  const billsCount = Number(summary?.bills_count || 0);
  const expenseCount = Number(summary?.daily_expense_count || 0);
  const customerCredit = Number(summary?.total_customer_credit || 0);
  const dueCustomers = Number(summary?.due_customers_count || 0);
  const totalToPay = Number(summary?.total_amount_to_pay || 0);
  const vendorPayable = Number(summary?.vendor_and_purchase_payable || 0);
  const salaryPayable = Number(summary?.pending_salaries_total || 0);
  const pinnedNotes = summary?.pinned_notes || [];

  const quickActions = isManagerOrOwner
    ? [
        {
          id: 'billing',
          label: 'Billing',
          icon: ReceiptText,
          tint: colors.primary,
          bg: colors.primarySoft,
          onPress: () => router.push('/(tabs)/billing'),
        },
        {
          id: 'expenses',
          label: 'Expense',
          icon: Wallet,
          tint: colors.danger,
          bg: colors.dangerSoft,
          onPress: () => router.push('/(tabs)/expenses'),
        },
        {
          id: 'parties',
          label: 'Parties',
          icon: Users,
          tint: colors.info,
          bg: colors.infoSoft,
          onPress: () => router.push('/(tabs)/parties'),
        },
        {
          id: 'more',
          label: 'All Tools',
          icon: LayoutGrid,
          tint: colors.warning,
          bg: colors.warningSoft,
          onPress: () => router.push('/(tabs)/more'),
        },
      ]
    : [
        {
          id: 'billing',
          label: 'Billing',
          icon: ReceiptText,
          tint: colors.primary,
          bg: colors.primarySoft,
          onPress: () => router.push('/(tabs)/billing'),
        },
        {
          id: 'password',
          label: 'Password',
          icon: KeyRound,
          tint: colors.warning,
          bg: colors.warningSoft,
          onPress: () => setPasswordModalOpen(true),
        },
        {
          id: 'more',
          label: 'Account',
          icon: LayoutGrid,
          tint: colors.info,
          bg: colors.infoSoft,
          onPress: () => router.push('/(tabs)/more'),
        },
      ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Top Mobile Greeting Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.akMiniBadge,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Image
                source={require('../../assets/ak-logo.png')}
                style={styles.akMiniLogo}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={[styles.greetingText, { color: colors.textSecondary }]}>
                {getTimeGreeting()},
              </Text>
              <View style={styles.nameRow}>
                <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                  {firstName}
                </Text>
                <Badge label={displayRole} tone="primary" />
              </View>
            </View>
          </View>

          <ThemeTogglePill />
        </View>

        {/* First-Login Security Nudge */}
        {user?.is_first_login ? (
          <Pressable
            onPress={() => {
              haptics.light();
              setPasswordModalOpen(true);
            }}
            style={[
              styles.nudgeBanner,
              { backgroundColor: colors.warningSoft, borderColor: colors.warning },
            ]}
          >
            <KeyRound size={18} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.nudgeTitle, { color: colors.text }]}>
                Update your default password
              </Text>
              <Text style={[styles.nudgeSub, { color: colors.textSecondary }]}>
                Tap here to set a personal password
              </Text>
            </View>
            <ChevronRight size={18} color={colors.warning} />
          </Pressable>
        ) : null}

        {/* Network Error Banner */}
        {error ? (
          <SurfaceCard style={[styles.errorCard, { borderColor: colors.danger }]}>
            <View style={styles.errorRow}>
              <TriangleExclamationPoint size={18} color={colors.danger} />
              <Text style={[styles.errorMsg, { color: colors.danger }]}>{error}</Text>
            </View>
            <Pressable
              onPress={handleRefresh}
              style={[styles.retryPill, { backgroundColor: colors.dangerSoft }]}
            >
              <RefreshCw size={14} color={colors.danger} />
              <Text style={[styles.retryText, { color: colors.danger }]}>Tap to retry</Text>
            </Pressable>
          </SurfaceCard>
        ) : null}

        {/* Hero Today Summary Gradient Card */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroGlow} />
          <View style={styles.heroTopRow}>
            <View style={styles.dateChip}>
              <CalendarDays size={13} color={colors.heroAccent} />
              <Text style={styles.dateChipText}>
                {formatReadableDate(summary?.date || getTodayLocalStr())}
              </Text>
            </View>
            <View style={styles.billsChip}>
              <Text style={styles.billsChipText}>
                {billsCount} {billsCount === 1 ? 'bill' : 'bills'}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroLabel, { color: colors.heroSubtext }]}>
            Today's Revenue
          </Text>
          {isLoading && !summary ? (
            <ActivityIndicator color="#ffffff" style={{ alignSelf: 'flex-start', marginVertical: 14 }} />
          ) : (
            <Text style={[styles.heroAmount, TABULAR_NUMS]}>
              {formatCurrency(dailyRevenue)}
            </Text>
          )}

          {/* Bottom Split Strip inside Hero */}
          <View style={styles.heroSplit}>
            <View style={styles.heroSplitItem}>
              <View style={styles.heroSplitIconIn}>
                <ArrowDownLeft size={14} color="#4ade80" />
              </View>
              <View>
                <Text style={styles.heroSplitLabel}>Billing Status</Text>
                <Text style={styles.heroSplitValue}>
                  {summary?.has_today_billing ? 'Recorded' : 'Not entered'}
                </Text>
              </View>
            </View>

            <View style={styles.heroDivider} />

            <View style={styles.heroSplitItem}>
              <View style={styles.heroSplitIconOut}>
                <ArrowUpRight size={14} color="#fda4af" />
              </View>
              <View>
                <Text style={styles.heroSplitLabel}>
                  Today Expense ({expenseCount})
                </Text>
                <Text style={[styles.heroSplitValue, TABULAR_NUMS]}>
                  {formatCurrency(dailyExpense)}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Thumb-Zone Circular Quick Actions */}
        <View style={styles.quickRow}>
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Pressable
                key={action.id}
                onPress={() => {
                  haptics.light();
                  action.onPress();
                }}
                style={({ pressed }) => [
                  styles.quickItem,
                  { opacity: pressed ? 0.78 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
                ]}
              >
                <View
                  style={[
                    styles.quickCircle,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.quickInner, { backgroundColor: action.bg }]}>
                    <Icon size={20} color={action.tint} />
                  </View>
                </View>
                <Text style={[styles.quickLabel, { color: colors.textSecondary }]}>
                  {action.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Role-Scoped Receivables & Payables Bento Cards */}
        {isManagerOrOwner ? (
          <View style={styles.bentoGrid}>
            <Pressable
              onPress={() => {
                haptics.light();
                router.push('/(tabs)/parties');
              }}
              style={styles.bentoHalf}
            >
              <SurfaceCard style={styles.kpiCard}>
                <View style={styles.kpiTop}>
                  <View style={[styles.kpiDot, { backgroundColor: colors.warningSoft }]}>
                    <ArrowDownLeft size={16} color={colors.warning} />
                  </View>
                  <Badge
                    label={`${dueCustomers} due`}
                    tone={dueCustomers > 0 ? 'warning' : 'success'}
                  />
                </View>
                <Text style={[styles.kpiTitle, { color: colors.textSecondary }]}>
                  Customer Credit
                </Text>
                <Text style={[styles.kpiValue, TABULAR_NUMS, { color: colors.text }]}>
                  {formatCompactCurrency(customerCredit)}
                </Text>
                <Text style={[styles.kpiFoot, { color: colors.textMuted }]}>
                  To collect
                </Text>
              </SurfaceCard>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.light();
                router.push('/(tabs)/parties');
              }}
              style={styles.bentoHalf}
            >
              <SurfaceCard style={styles.kpiCard}>
                <View style={styles.kpiTop}>
                  <View style={[styles.kpiDot, { backgroundColor: colors.dangerSoft }]}>
                    <ArrowUpRight size={16} color={colors.danger} />
                  </View>
                  <Badge
                    label={isOwner ? 'Total Due' : 'Suppliers'}
                    tone={totalToPay > 0 ? 'danger' : 'success'}
                  />
                </View>
                <Text style={[styles.kpiTitle, { color: colors.textSecondary }]}>
                  Amount to Pay
                </Text>
                <Text style={[styles.kpiValue, TABULAR_NUMS, { color: colors.text }]}>
                  {formatCompactCurrency(totalToPay)}
                </Text>
                <Text style={[styles.kpiFoot, { color: colors.textMuted }]} numberOfLines={1}>
                  {isOwner
                    ? `Ven ${formatCompactCurrency(vendorPayable)} · Sal ${formatCompactCurrency(salaryPayable)}`
                    : 'Vendors & credit'}
                </Text>
              </SurfaceCard>
            </Pressable>
          </View>
        ) : null}

        {/* 7-Day Cash Pulse Chart (Owner Only) */}
        {isOwner ? <MiniBarChart data={summary?.chart_data} colors={colors} /> : null}

        {/* Pinned Notes & Alerts Feed (Owner & Manager) */}
        {isManagerOrOwner ? (
          <SurfaceCard style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Pin size={16} color={colors.warning} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Pinned Notices
                </Text>
              </View>
              <Badge
                label={`${summary?.total_notes_count || 0} total`}
                tone="neutral"
              />
            </View>

            {pinnedNotes.length === 0 ? (
              <Text style={[styles.emptyNote, { color: colors.textMuted }]}>
                No pinned notices right now. Pull down anytime to refresh live shop data.
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {pinnedNotes.slice(0, 4).map((note) => (
                  <View
                    key={note.id}
                    style={[
                      styles.noteTile,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderLeftColor: colors.warning,
                      },
                    ]}
                  >
                    <View style={styles.noteTop}>
                      <Text
                        style={[styles.noteTitle, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {note.title}
                      </Text>
                      {note.due_date ? (
                        <Text style={[styles.noteDate, { color: colors.textMuted }]}>
                          Due {note.due_date}
                        </Text>
                      ) : null}
                    </View>
                    {note.body ? (
                      <Text
                        style={[styles.noteBody, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {note.body}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </SurfaceCard>
        ) : null}
      </ScrollView>

      <ChangePasswordSheet
        visible={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  akMiniBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  akMiniLogo: {
    width: 30,
    height: 30,
  },
  greetingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    maxWidth: 150,
  },
  nudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  nudgeTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  nudgeSub: {
    fontSize: 12,
    marginTop: 1,
  },
  errorCard: {
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  errorMsg: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 20,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 999,
    backgroundColor: 'rgba(134, 239, 172, 0.14)',
    top: -60,
    right: -40,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  dateChipText: {
    color: '#ecfdf5',
    fontSize: 11,
    fontWeight: '700',
  },
  billsChip: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  billsChipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 4,
    marginBottom: 16,
  },
  heroSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: RADII.md,
    padding: 12,
  },
  heroSplitItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  heroSplitIconIn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSplitIconOut: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(244, 63, 94, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSplitLabel: {
    color: 'rgba(240, 253, 244, 0.72)',
    fontSize: 11,
    fontWeight: '600',
  },
  heroSplitValue: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginHorizontal: 10,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
  },
  quickCircle: {
    width: 58,
    height: 58,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickInner: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  bentoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoHalf: {
    flex: 1,
  },
  kpiCard: {
    padding: 15,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  kpiDot: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 3,
  },
  kpiFoot: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  sectionCard: {
    padding: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 112,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barTrack: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 88,
  },
  barFill: {
    width: 9,
    borderRadius: 5,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  noteTile: {
    borderRadius: RADII.md,
    borderLeftWidth: 3,
    padding: 12,
  },
  noteTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  noteDate: {
    fontSize: 11,
    fontWeight: '600',
  },
  noteBody: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
});
