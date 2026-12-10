import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import {
  ArrowLeft,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Printer,
  TrendingUp,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useOpsStore } from '../src/store/opsStore';
import { appConfig } from '../src/constants/appConfig';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { AppButton } from '../src/components/ui/AppButton';
import { DatePickerField } from '../src/components/ui/DatePickerField';
import { SegmentControl } from '../src/components/ui/SegmentControl';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { formatCurrency } from '../src/utils/formatters';
import { getCurrentMonthLocalStr, getTodayLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
};

const shiftMonth = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const buildPrintableHtml = (report, mode) => {
  const periodTitle =
    mode === 'daily'
      ? `Daily Summary — ${report.date}`
      : mode === 'weekly'
        ? `7-Day Summary — ${report.start_date || ''} to ${report.end_date || report.date}`
        : `Monthly P&L — ${formatMonth(report.month)}`;

  const rev =
    mode === 'daily'
      ? report.grand_total
      : mode === 'weekly'
        ? report.total_revenue
        : report.revenue;
  const pur =
    mode === 'daily'
      ? report.purchases_total
      : mode === 'weekly'
        ? report.total_purchases
        : report.purchases_amt;
  const exp =
    mode === 'daily'
      ? report.total_expenses
      : mode === 'weekly'
        ? report.total_expenses
        : report.expenses_amt;
  const net = mode === 'monthly' ? report.net_profit : report.net_change;

  const categories =
    mode === 'daily'
      ? (report.category_list || []).map((c) => ({ name: c.name, val: c.total }))
      : (report.pie_data || []).map((c) => ({ name: c.name, val: c.value }));

  const catRows = categories
    .map(
      (c) =>
        `<tr><td>${c.name}</td><td style="text-align:right;font-weight:700">${formatCurrency(c.val)}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 28px; color: #0f172a; }
  .head { border-bottom: 3px solid #16a34a; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { margin: 0; font-size: 22px; color: #14532d; }
  .sub { color: #475569; font-size: 13px; margin-top: 4px; }
  .grid { display: flex; gap: 12px; margin-bottom: 22px; }
  .card { flex: 1; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; background: #f8fafc; }
  .k { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
  .v { font-size: 18px; font-weight: 800; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; }
</style>
</head>
<body>
  <div class="head">
    <h1>${appConfig.APP_NAME} — ${appConfig.APP_SUBTITLE}</h1>
    <div class="sub">${periodTitle}</div>
  </div>
  <div class="grid">
    <div class="card"><div class="k">Revenue</div><div class="v" style="color:#16a34a">${formatCurrency(rev)}</div></div>
    <div class="card"><div class="k">Purchases</div><div class="v">${formatCurrency(pur)}</div></div>
    <div class="card"><div class="k">Expenses</div><div class="v" style="color:#e11d48">${formatCurrency(exp)}</div></div>
    <div class="card"><div class="k">Net Result</div><div class="v">${formatCurrency(net)}</div></div>
  </div>
  ${
    catRows
      ? `<h3>Expense Category Breakdown</h3><table><thead><tr><th>Category</th><th style="text-align:right">Amount</th></tr></thead><tbody>${catRows}</tbody></table>`
      : ''
  }
</body>
</html>`;
};

export default function ReportsScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const currentMonth = getCurrentMonthLocalStr();

  const reportData = useOpsStore((s) => s.reportData);
  const loading = useOpsStore((s) => s.reportLoading);
  const fetchReport = useOpsStore((s) => s.fetchReport);
  const fetchReportCsvText = useOpsStore((s) => s.fetchReportCsvText);

  const [mode, setMode] = useState('monthly'); // 'daily' | 'weekly' | 'monthly'
  const [selectedDate, setSelectedDate] = useState(getTodayLocalStr());
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchReport({ mode, date: selectedDate, month: selectedMonth });
    }, [mode, selectedDate, selectedMonth, fetchReport])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchReport({ mode, date: selectedDate, month: selectedMonth });
    setRefreshing(false);
  };

  const handleShareCsv = async () => {
    setExportingCsv(true);
    haptics.light();
    const res = await fetchReportCsvText({ mode, date: selectedDate, month: selectedMonth });
    if (!res.ok) {
      setExportingCsv(false);
      Alert.alert('CSV Export Failed', res.error);
      return;
    }
    try {
      const period = mode === 'monthly' ? selectedMonth : selectedDate;
      const file = new File(Paths.cache, `ak-report-${mode}-${period}.csv`);
      file.create({ overwrite: true });
      file.write(res.csv);
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'text/csv',
          dialogTitle: 'Share AK Financial Report (CSV)',
        });
      } else {
        Alert.alert('Saved', `CSV exported to ${file.uri}`);
      }
      haptics.success();
    } catch (e) {
      haptics.error();
      Alert.alert('Share Error', e?.message || 'Unable to share CSV file.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPdf = async () => {
    if (!reportData) return;
    setExportingPdf(true);
    haptics.light();
    try {
      const html = buildPrintableHtml(reportData, mode);
      const { uri } = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share AK Financial Report (PDF)',
        });
      } else {
        await Print.printAsync({ html });
      }
      haptics.success();
    } catch (e) {
      haptics.error();
      Alert.alert('PDF Error', e?.message || 'Unable to generate PDF report.');
    } finally {
      setExportingPdf(false);
    }
  };

  const revenue =
    mode === 'daily'
      ? Number(reportData?.grand_total || 0)
      : mode === 'weekly'
        ? Number(reportData?.total_revenue || 0)
        : Number(reportData?.revenue || 0);

  const purchases =
    mode === 'daily'
      ? Number(reportData?.purchases_total || 0)
      : mode === 'weekly'
        ? Number(reportData?.total_purchases || 0)
        : Number(reportData?.purchases_amt || 0);

  const expenses =
    mode === 'daily'
      ? Number(reportData?.total_expenses || 0)
      : mode === 'weekly'
        ? Number(reportData?.total_expenses || 0)
        : Number(reportData?.expenses_amt || 0);

  const netValue =
    mode === 'monthly'
      ? Number(reportData?.net_profit || 0)
      : Number(reportData?.net_change || 0);

  const chartSeries =
    mode === 'weekly'
      ? reportData?.chart_data || []
      : mode === 'monthly'
        ? reportData?.week_sums || []
        : [];

  const categoryBreakdown =
    mode === 'daily'
      ? (reportData?.category_list || []).map((c) => ({ name: c.name, val: Number(c.total || 0) }))
      : (reportData?.pie_data || []).map((c) => ({ name: c.name, val: Number(c.value || 0) }));

  const maxCat = Math.max(1, ...categoryBreakdown.map((c) => c.val));
  const maxBar = Math.max(
    1,
    ...chartSeries.flatMap((d) => [Number(d.Revenue || 0), Number(d.Expenses || 0)])
  );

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
            <Text style={[styles.title, { color: colors.text }]}>Reports</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Executive P&L, CSV & PDF Export
            </Text>
          </View>
        </View>
        <ThemeTogglePill />
      </View>

      <View style={styles.segWrap}>
        <SegmentControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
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
        {/* Period Picker */}
        <SurfaceCard style={styles.periodCard}>
          {mode === 'monthly' ? (
            <View style={styles.monthBar}>
              <Pressable
                onPress={() => {
                  haptics.light();
                  setSelectedMonth((m) => shiftMonth(m, -1));
                }}
                style={[styles.navBtn, { backgroundColor: colors.surfaceAlt }]}
              >
                <ChevronLeft size={18} color={colors.text} />
              </Pressable>
              <Text style={[styles.monthTitle, { color: colors.text }]}>
                {formatMonth(selectedMonth)}
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  setSelectedMonth((m) => shiftMonth(m, 1));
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
          ) : (
            <DatePickerField
              label={mode === 'daily' ? 'Report Date' : 'Week Ending Date'}
              value={selectedDate}
              onChange={setSelectedDate}
              disableFuture
              style={{ marginBottom: 0 }}
            />
          )}
        </SurfaceCard>

        {loading && !reportData ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : !reportData?.has_data ? (
          <EmptyState
            icon={<ChartColumn size={24} color={colors.textMuted} />}
            title="No financial data for this period"
            subtitle="Pick another date or month to inspect performance."
          />
        ) : (
          <>
            {/* Hero Net P&L Card */}
            <LinearGradient
              colors={colors.heroGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <Text style={styles.heroTag}>
                {mode === 'monthly' ? 'MONTHLY NET PROFIT' : 'NET CASH FLOW'}
              </Text>
              <Text style={[styles.heroAmount, TABULAR_NUMS]}>
                {formatCurrency(netValue)}
              </Text>
              <View style={styles.heroSplit}>
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatLabel}>Revenue</Text>
                  <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                    {formatCurrency(revenue)}
                  </Text>
                </View>
                <View style={styles.heroDiv} />
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatLabel}>Purchases</Text>
                  <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                    {formatCurrency(purchases)}
                  </Text>
                </View>
                <View style={styles.heroDiv} />
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatLabel}>Expenses</Text>
                  <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#fda4af' }]}>
                    {formatCurrency(expenses)}
                  </Text>
                </View>
              </View>
            </LinearGradient>

            {/* Daily Detailed Breakdown */}
            {mode === 'daily' ? (
              <SurfaceCard style={styles.detailCard}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Daily Breakdown ({reportData.bills || 0} bills)
                </Text>
                <DetailLine label="Cash Sales" val={formatCurrency(reportData.cash_total)} colors={colors} />
                <DetailLine label="GPay / UPI" val={formatCurrency(reportData.gpay_total)} colors={colors} />
                <DetailLine label="Customer Credit" val={formatCurrency(reportData.credit_amount)} colors={colors} />
                <DetailLine label="Due Collection" val={formatCurrency(reportData.due_collection)} colors={colors} />
                <DetailLine label="After 12 AM Cash" val={formatCurrency(reportData.after_12am_cash_sale)} colors={colors} />
                <DetailLine label="Operational Expenses" val={formatCurrency(reportData.normal_expenses_total)} colors={colors} />
                <DetailLine label="Salary & Advances" val={formatCurrency(reportData.salaries_total)} colors={colors} />
              </SurfaceCard>
            ) : null}

            {/* Weekly / Monthly Bar Chart */}
            {chartSeries.length > 0 ? (
              <SurfaceCard style={styles.detailCard}>
                <View style={styles.chartHead}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <TrendingUp size={16} color={colors.primary} />
                    <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 0 }]}>
                      {mode === 'weekly' ? 'Daily Trend' : 'Weekly Breakdown'}
                    </Text>
                  </View>
                  <Text style={[styles.legendText, { color: colors.textMuted }]}>
                    Green: In · Rose: Out
                  </Text>
                </View>
                <View style={styles.chartBars}>
                  {chartSeries.map((pt) => {
                    const revH = Math.max(4, Math.round((Number(pt.Revenue || 0) / maxBar) * 90));
                    const expH = Math.max(4, Math.round((Number(pt.Expenses || 0) / maxBar) * 90));
                    return (
                      <View key={pt.name} style={styles.barCol}>
                        <View style={styles.barPair}>
                          <View style={[styles.bar, { height: revH, backgroundColor: colors.primary }]} />
                          <View style={[styles.bar, { height: expH, backgroundColor: colors.danger }]} />
                        </View>
                        <Text style={[styles.barLabel, { color: colors.textMuted }]}>{pt.name}</Text>
                      </View>
                    );
                  })}
                </View>
              </SurfaceCard>
            ) : null}

            {/* Expense Category Breakdown Bars */}
            {categoryBreakdown.length > 0 ? (
              <SurfaceCard style={styles.detailCard}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Expense Categories
                </Text>
                <View style={{ gap: 12 }}>
                  {categoryBreakdown.map((cat) => {
                    const pct = Math.max(6, Math.round((cat.val / maxCat) * 100));
                    return (
                      <View key={cat.name} style={{ gap: 5 }}>
                        <View style={styles.catTop}>
                          <Text style={[styles.catName, { color: colors.text }]}>{cat.name}</Text>
                          <Text style={[styles.catVal, TABULAR_NUMS, { color: colors.text }]}>
                            {formatCurrency(cat.val)}
                          </Text>
                        </View>
                        <View style={[styles.catTrack, { backgroundColor: colors.surfaceAlt }]}>
                          <View
                            style={[
                              styles.catFill,
                              { width: `${pct}%`, backgroundColor: colors.primary },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </SurfaceCard>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Sticky Bottom Export & Native Share Bar */}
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
          label="Share CSV"
          variant="secondary"
          onPress={handleShareCsv}
          loading={exportingCsv}
          disabled={!reportData?.has_data || exportingCsv}
          icon={<FileSpreadsheet size={17} color={colors.text} />}
          style={{ flex: 1 }}
        />
        <AppButton
          label="Export PDF"
          onPress={handleExportPdf}
          loading={exportingPdf}
          disabled={!reportData?.has_data || exportingPdf}
          icon={
            <Printer
              size={17}
              color={reportData?.has_data ? colors.primaryText : colors.textMuted}
            />
          }
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}

function DetailLine({ label, val, colors }) {
  return (
    <View style={styles.detailLine}>
      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailVal, TABULAR_NUMS, { color: colors.text }]}>{val}</Text>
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
  segWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 110,
    gap: 14,
  },
  periodCard: {
    padding: 14,
  },
  monthBar: {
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
  heroCard: {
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
    marginTop: 5,
    marginBottom: 14,
  },
  heroSplit: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: RADII.md,
    padding: 11,
  },
  heroStat: { flex: 1 },
  heroStatLabel: {
    color: 'rgba(240,253,244,0.72)',
    fontSize: 10,
    fontWeight: '600',
  },
  heroStatVal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  heroDiv: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginHorizontal: 8,
  },
  detailCard: {
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  detailLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailVal: {
    fontSize: 14,
    fontWeight: '800',
  },
  chartHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 116,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 92,
  },
  bar: {
    width: 11,
    borderRadius: 5,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  catTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catName: {
    fontSize: 13,
    fontWeight: '700',
  },
  catVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  catTrack: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
  },
  catFill: {
    height: '100%',
    borderRadius: 99,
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
});
