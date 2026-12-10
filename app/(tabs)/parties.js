import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building,
  ChevronRight,
  MapPin,
  Phone,
  Plus,
  Search,
  Tag,
  TriangleExclamationPoint,
  User,
  UserPlus,
  Users,
  X,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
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
import { formatCurrency, getInitials } from '../../src/utils/formatters';
import { getTodayLocalStr } from '../../src/utils/dateUtils';
import { isValidIndianPhone, isValidPersonName, normalizeIndianPhone } from '../../src/utils/validators';
import { haptics } from '../../src/utils/haptics';

const PAY_MODES_CUSTOMER = [
  { value: 'CASH', label: 'Cash', subtitle: 'Received in cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI transfer' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', subtitle: 'Direct bank credit' },
];

const PAY_MODES_VENDOR = [
  { value: 'CASH', label: 'Cash', subtitle: 'Paid from shop cash' },
  { value: 'GPAY', label: 'GPay / UPI', subtitle: 'Digital UPI payment' },
  { value: 'BANK_TRANSFER', label: 'Bank Payout', subtitle: 'Direct bank payout' },
];

export default function PartiesHubScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const router = useRouter();

  const customers = usePartyStore((s) => s.customers);
  const vendors = usePartyStore((s) => s.vendors);
  const vendorTypes = usePartyStore((s) => s.vendorTypes);
  const listLoading = usePartyStore((s) => s.listLoading);
  const fetchPartiesDirectory = usePartyStore((s) => s.fetchPartiesDirectory);
  const createCustomer = usePartyStore((s) => s.createCustomer);
  const createVendor = usePartyStore((s) => s.createVendor);
  const createCustomerPayment = usePartyStore((s) => s.createCustomerPayment);
  const createVendorPayment = usePartyStore((s) => s.createVendorPayment);

  const [segment, setSegment] = useState('customers'); // 'customers' | 'vendors'
  const [search, setSearch] = useState('');
  const [filterChip, setFilterChip] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);

  // Add Customer / Vendor Sheet
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [vendorTypeId, setVendorTypeId] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Quick 1-Tap Collect / Pay Sheet
  const [quickTarget, setQuickTarget] = useState(null); // { kind: 'customer'|'vendor', party }
  const [payDate, setPayDate] = useState(getTodayLocalStr());
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('');
  const [addToExpenseChoice, setAddToExpenseChoice] = useState(''); // vendor only: 'YES'|'NO'|''
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState(null);

  useFocusEffect(
    useCallback(() => {
      fetchPartiesDirectory();
    }, [fetchPartiesDirectory])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchPartiesDirectory();
    setRefreshing(false);
  };

  const handleSegmentChange = (next) => {
    setSegment(next);
    setFilterChip('ALL');
    setSearch('');
  };

  const customerSummary = useMemo(() => {
    return customers.reduce(
      (acc, c) => {
        const rem = Number(c.remaining_balance || 0);
        acc.sold += Number(c.total_purchased || 0);
        acc.paid += Number(c.total_paid || 0);
        if (rem > 0) {
          acc.due += rem;
          acc.dueCount += 1;
        }
        return acc;
      },
      { sold: 0, paid: 0, due: 0, dueCount: 0 }
    );
  }, [customers]);

  const vendorSummary = useMemo(() => {
    return vendors.reduce(
      (acc, v) => {
        const rem = Number(v.remaining_balance || 0);
        acc.purchased += Number(v.total_purchased || 0);
        acc.paid += Number(v.total_paid || 0);
        if (rem > 0) {
          acc.due += rem;
          acc.dueCount += 1;
        }
        return acc;
      },
      { purchased: 0, paid: 0, due: 0, dueCount: 0 }
    );
  }, [vendors]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const rem = Number(c.remaining_balance || 0);
      if (filterChip === 'DUE' && rem <= 0) return false;
      if (filterChip === 'SETTLED' && rem > 0) return false;
      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.phone || '').includes(q) ||
        String(c.address || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, filterChip]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const rem = Number(v.remaining_balance || 0);
      if (filterChip === 'DUE' && rem <= 0) return false;
      if (
        filterChip !== 'ALL' &&
        filterChip !== 'DUE' &&
        String(v.vendor_type) !== String(filterChip)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(v.name || '').toLowerCase().includes(q) ||
        String(v.company_name || '').toLowerCase().includes(q) ||
        String(v.phone || '').includes(q) ||
        String(v.vendor_type_name || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, search, filterChip]);

  const vendorTypeOptions = useMemo(
    () => vendorTypes.map((t) => ({ value: t.id, label: t.name })),
    [vendorTypes]
  );

  // Add Party Validation
  const openAddSheet = () => {
    haptics.light();
    setFormError(null);
    setName('');
    setPhone('');
    setCompanyName('');
    setVendorTypeId('');
    setAddress('');
    setNotes('');
    setAddOpen(true);
  };

  const nameValid = isValidPersonName(name);
  const phoneValid = isValidIndianPhone(phone);
  const showNameErr = name.trim().length > 0 && !nameValid;
  const showPhoneErr = phone.trim().length > 0 && !phoneValid;
  const companyErr =
    segment === 'vendors' && companyName.trim().length > 0 && companyName.trim().length < 2;

  const canCreateParty =
    nameValid &&
    phoneValid &&
    !companyErr &&
    (segment === 'customers' || String(vendorTypeId).trim() !== '') &&
    !submitting;

  const handleCreateParty = async () => {
    if (!canCreateParty) return;
    setSubmitting(true);
    setFormError(null);

    const payload = {
      name: name.trim(),
      phone: normalizeIndianPhone(phone),
      address: address.trim(),
      notes: notes.trim(),
    };

    let res;
    if (segment === 'customers') {
      res = await createCustomer(payload);
    } else {
      payload.company_name = companyName.trim();
      payload.vendor_type = vendorTypeId;
      res = await createVendor(payload);
    }
    setSubmitting(false);

    if (res.ok) {
      haptics.success();
      setAddOpen(false);
    } else {
      haptics.error();
      setFormError(res.error);
    }
  };

  // Quick Collect / Pay Sheet
  const openQuickPayment = (kind, party) => {
    haptics.light();
    setPayError(null);
    setQuickTarget({ kind, party });
    setPayDate(getTodayLocalStr());
    setPayAmount('');
    setPayMode('');
    setAddToExpenseChoice('');
    setPayNotes('');
  };

  const maxPayable = Number(quickTarget?.party?.remaining_balance || 0);
  const payAmtNum = parseFloat(payAmount);
  const payExceeds = Number.isFinite(payAmtNum) && payAmtNum > maxPayable;
  const canSubmitQuickPay =
    Boolean(quickTarget) &&
    payDate.trim() !== '' &&
    Number.isFinite(payAmtNum) &&
    payAmtNum > 0 &&
    !payExceeds &&
    payMode !== '' &&
    (quickTarget?.kind === 'customer' ||
      addToExpenseChoice === 'YES' ||
      addToExpenseChoice === 'NO') &&
    !paySubmitting;

  const handleQuickPaySubmit = async () => {
    if (!canSubmitQuickPay) return;
    setPaySubmitting(true);
    setPayError(null);

    let res;
    if (quickTarget.kind === 'customer') {
      res = await createCustomerPayment({
        customer: quickTarget.party.id,
        date: payDate,
        amount: payAmtNum.toFixed(2),
        payment_mode: payMode,
        include_in_ledger: true,
        notes: payNotes.trim(),
      });
    } else {
      res = await createVendorPayment({
        vendor: quickTarget.party.id,
        date: payDate,
        amount: payAmtNum.toFixed(2),
        payment_mode: payMode,
        add_to_expense: addToExpenseChoice === 'YES',
        notes: payNotes.trim(),
      });
    }

    setPaySubmitting(false);
    if (res.ok) {
      haptics.success();
      setQuickTarget(null);
    } else {
      haptics.error();
      setPayError(res.error);
    }
  };

  const activeList = segment === 'customers' ? filteredCustomers : filteredVendors;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Parties</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Customers & Vendors
          </Text>
        </View>
        <ThemeTogglePill />
      </View>

      <View style={styles.segmentWrap}>
        <SegmentControl
          value={segment}
          onChange={handleSegmentChange}
          options={[
            { value: 'customers', label: `Customers (${customers.length})` },
            { value: 'vendors', label: `Vendors (${vendors.length})` },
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
        {/* Hero Khata Summary Banner */}
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTag}>
              {segment === 'customers' ? 'TOTAL RECEIVABLE' : 'TOTAL PAYABLE'}
            </Text>
            <View style={styles.duePill}>
              <Text style={styles.duePillText}>
                {segment === 'customers'
                  ? `${customerSummary.dueCount} with due`
                  : `${vendorSummary.dueCount} pending`}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroAmount, TABULAR_NUMS]}>
            {formatCurrency(
              segment === 'customers' ? customerSummary.due : vendorSummary.due
            )}
          </Text>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>
                {segment === 'customers' ? 'Total Credit Sales' : 'Total Purchased'}
              </Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS]}>
                {formatCurrency(
                  segment === 'customers'
                    ? customerSummary.sold
                    : vendorSummary.purchased
                )}
              </Text>
            </View>
            <View style={styles.heroSep} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>
                {segment === 'customers' ? 'Total Collected' : 'Total Paid'}
              </Text>
              <Text style={[styles.heroStatVal, TABULAR_NUMS, { color: '#86efac' }]}>
                {formatCurrency(
                  segment === 'customers' ? customerSummary.paid : vendorSummary.paid
                )}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Search Input */}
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
            placeholder={
              segment === 'customers'
                ? 'Search customer name or phone...'
                : 'Search vendor, company, or phone...'
            }
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <FilterChip
            label="All"
            active={filterChip === 'ALL'}
            onPress={() => setFilterChip('ALL')}
            colors={colors}
          />
          <FilterChip
            label="Has Due"
            active={filterChip === 'DUE'}
            onPress={() => setFilterChip('DUE')}
            colors={colors}
          />
          {segment === 'customers' ? (
            <FilterChip
              label="Settled"
              active={filterChip === 'SETTLED'}
              onPress={() => setFilterChip('SETTLED')}
              colors={colors}
            />
          ) : (
            vendorTypes.map((vt) => (
              <FilterChip
                key={vt.id}
                label={vt.name}
                active={String(filterChip) === String(vt.id)}
                onPress={() => setFilterChip(vt.id)}
                colors={colors}
              />
            ))
          )}
        </ScrollView>

        {/* Contact Khata Directory Cards */}
        {listLoading && activeList.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 36 }} />
        ) : activeList.length === 0 ? (
          <EmptyState
            icon={<Users size={24} color={colors.textMuted} />}
            title={
              segment === 'customers' ? 'No customers found' : 'No vendors found'
            }
            subtitle={
              segment === 'customers'
                ? 'Add credit customers to track their purchases and due collections.'
                : 'Add suppliers and vendors to track stock purchases and payments.'
            }
          />
        ) : (
          activeList.map((party) => {
            const rem = Number(party.remaining_balance || 0);
            const hasDue = rem > 0;
            const isCust = segment === 'customers';

            return (
              <Pressable
                key={party.id}
                onPress={() => {
                  haptics.light();
                  router.push(
                    isCust ? `/customer/${party.id}` : `/vendor/${party.id}`
                  );
                }}
                style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}
              >
                <SurfaceCard style={styles.contactCard}>
                  <View style={styles.contactTop}>
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: isCust
                            ? hasDue
                              ? colors.warningSoft
                              : colors.primarySoft
                            : hasDue
                              ? colors.dangerSoft
                              : colors.infoSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          {
                            color: isCust
                              ? hasDue
                                ? colors.warning
                                : colors.primary
                              : hasDue
                                ? colors.danger
                                : colors.info,
                          },
                        ]}
                      >
                        {getInitials(party.name)}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.contactName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {party.name}
                      </Text>
                      <View style={styles.contactMeta}>
                        <Phone size={11} color={colors.textMuted} />
                        <Text style={[styles.contactPhone, { color: colors.textMuted }]}>
                          {party.phone}
                        </Text>
                        {!isCust && party.vendor_type_name ? (
                          <Badge label={party.vendor_type_name} tone="neutral" />
                        ) : null}
                      </View>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.balanceAmt,
                          TABULAR_NUMS,
                          {
                            color: hasDue
                              ? isCust
                                ? colors.warning
                                : colors.danger
                              : colors.success,
                          },
                        ]}
                      >
                        {hasDue ? formatCurrency(rem) : 'Settled'}
                      </Text>
                      <Text style={[styles.balanceSub, { color: colors.textMuted }]}>
                        {hasDue ? (isCust ? 'To collect' : 'To pay') : 'No due'}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.contactBottom,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text
                      style={[styles.txCount, TABULAR_NUMS, { color: colors.textSecondary }]}
                    >
                      {isCust
                        ? `${party.sales_count || 0} bills · Total ${formatCurrency(party.total_purchased)}`
                        : `${party.purchases_count || 0} purchases · Total ${formatCurrency(party.total_purchased)}`}
                    </Text>

                    <View style={styles.cardActionRow}>
                      {hasDue ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            openQuickPayment(isCust ? 'customer' : 'vendor', party);
                          }}
                          style={[
                            styles.quickActionPill,
                            {
                              backgroundColor: isCust
                                ? colors.primarySoft
                                : colors.dangerSoft,
                            },
                          ]}
                        >
                          {isCust ? (
                            <ArrowDownLeft size={13} color={colors.primary} />
                          ) : (
                            <ArrowUpRight size={13} color={colors.danger} />
                          )}
                          <Text
                            style={[
                              styles.quickActionText,
                              { color: isCust ? colors.primary : colors.danger },
                            ]}
                          >
                            {isCust ? 'Collect' : 'Pay'}
                          </Text>
                        </Pressable>
                      ) : null}
                      <ChevronRight size={17} color={colors.textMuted} />
                    </View>
                  </View>
                </SurfaceCard>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Thumb-Zone Add Customer / Vendor FAB */}
      <Pressable
        onPress={openAddSheet}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.primary,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
          shadow.card,
        ]}
      >
        <UserPlus size={19} color={colors.primaryText} strokeWidth={2.5} />
        <Text style={[styles.fabText, { color: colors.primaryText }]}>
          {segment === 'customers' ? 'Add Customer' : 'Add Vendor'}
        </Text>
      </Pressable>

      {/* Add Customer / Vendor Bottom Sheet */}
      <BottomSheetModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title={segment === 'customers' ? 'New Credit Customer' : 'New Vendor / Supplier'}
        subtitle={
          segment === 'customers'
            ? 'Track credit purchases & due collections'
            : 'Track stock purchases & supplier payments'
        }
      >
        {formError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{formError}</Text>
          </View>
        ) : null}

        <AppInput
          label={segment === 'customers' ? 'Customer Name *' : 'Vendor Name *'}
          value={name}
          onChangeText={setName}
          placeholder="Full name"
          autoCapitalize="words"
          leftIcon={<User size={17} color={colors.textMuted} />}
          error={showNameErr ? 'Name must be at least 2 letters' : null}
        />

        <AppInput
          label="Mobile Number *"
          value={phone}
          onChangeText={setPhone}
          placeholder="10-digit mobile (starts with 6–9)"
          keyboardType="phone-pad"
          leftIcon={<Phone size={17} color={colors.textMuted} />}
          error={showPhoneErr ? 'Enter a valid 10-digit Indian mobile number' : null}
        />

        {segment === 'vendors' ? (
          <>
            <SelectField
              label="Vendor Type *"
              value={vendorTypeId}
              options={vendorTypeOptions}
              placeholder="Choose vendor type"
              leftIcon={<Tag size={17} color={colors.textMuted} />}
              onChange={setVendorTypeId}
            />
            <AppInput
              label="Company / Shop Name (Optional)"
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Wholesale agency or brand"
              autoCapitalize="words"
              leftIcon={<Building size={17} color={colors.textMuted} />}
              error={companyErr ? 'Company name must be at least 2 characters' : null}
            />
          </>
        ) : null}

        <AppInput
          label="Address (Optional)"
          value={address}
          onChangeText={setAddress}
          placeholder="Area, landmark, or shop address"
          autoCapitalize="sentences"
          leftIcon={<MapPin size={17} color={colors.textMuted} />}
        />

        <AppInput
          label="Notes (Optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Any reference remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label={segment === 'customers' ? 'Create Customer' : 'Create Vendor'}
          onPress={handleCreateParty}
          disabled={!canCreateParty}
          loading={submitting}
          style={{ marginTop: 6 }}
        />
      </BottomSheetModal>

      {/* Quick 1-Tap Collect Due / Pay Vendor Bottom Sheet */}
      <BottomSheetModal
        visible={Boolean(quickTarget)}
        onClose={() => setQuickTarget(null)}
        title={
          quickTarget?.kind === 'customer'
            ? `Collect from ${quickTarget?.party?.name}`
            : `Pay ${quickTarget?.party?.name}`
        }
        subtitle={`Remaining balance: ${formatCurrency(maxPayable)}`}
      >
        {payError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{payError}</Text>
          </View>
        ) : null}

        <DatePickerField
          label="Payment Date *"
          value={payDate}
          onChange={setPayDate}
          disableFuture
        />

        <View style={styles.fullPayRow}>
          <Text style={[styles.quickAmtLabel, { color: colors.textSecondary }]}>
            Amount (₹) *
          </Text>
          <Pressable
            onPress={() => {
              haptics.light();
              setPayAmount(String(maxPayable));
            }}
            style={[styles.fillDuePill, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.fillDueText, { color: colors.primary }]}>
              Fill Full Due ({formatCurrency(maxPayable)})
            </Text>
          </Pressable>
        </View>
        <AppInput
          value={payAmount}
          onChangeText={setPayAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
          error={payExceeds ? `Cannot exceed remaining ${formatCurrency(maxPayable)}` : null}
        />

        <SelectField
          label="Payment Mode *"
          value={payMode}
          options={
            quickTarget?.kind === 'customer' ? PAY_MODES_CUSTOMER : PAY_MODES_VENDOR
          }
          placeholder="Select payment mode"
          onChange={setPayMode}
        />

        {quickTarget?.kind === 'vendor' ? (
          <View style={{ marginBottom: 14 }}>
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
          label="Notes (Optional)"
          value={payNotes}
          onChangeText={setPayNotes}
          placeholder="UPI ref or remarks..."
          autoCapitalize="sentences"
        />

        <AppButton
          label={quickTarget?.kind === 'customer' ? 'Record Collection' : 'Record Payment'}
          onPress={handleQuickPaySubmit}
          disabled={!canSubmitQuickPay}
          loading={paySubmitting}
          icon={
            <Plus
              size={18}
              color={canSubmitQuickPay ? colors.primaryText : colors.textMuted}
            />
          }
          style={{ marginTop: 4 }}
        />
      </BottomSheetModal>
    </SafeAreaView>
  );
}

function FilterChip({ label, active, onPress, colors }) {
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
  segmentWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 96,
    gap: 12,
  },
  heroBanner: {
    borderRadius: RADII.xl,
    padding: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTag: {
    color: '#bbf7d0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  duePill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  duePillText: {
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
    marginBottom: 14,
  },
  heroStatsRow: {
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
  contactCard: {
    padding: 14,
    gap: 12,
  },
  contactTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '900',
  },
  contactName: {
    fontSize: 16,
    fontWeight: '800',
  },
  contactMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  contactPhone: {
    fontSize: 12,
    fontWeight: '600',
  },
  balanceAmt: {
    fontSize: 16,
    fontWeight: '900',
  },
  balanceSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  contactBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  txCount: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  quickActionText: {
    fontSize: 12,
    fontWeight: '800',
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
  fullPayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  quickAmtLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fillDuePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  fillDueText: {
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
