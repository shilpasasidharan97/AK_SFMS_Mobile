import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ChartColumn,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Server,
  Settings,
  ShoppingBag,
  StickyNote,
  Sun,
  UserCheck,
  UsersRound,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { useDashboardStore } from '../../src/store/dashboardStore';
import { SurfaceCard } from '../../src/components/ui/SurfaceCard';
import { Badge } from '../../src/components/ui/Badge';
import { AppButton } from '../../src/components/ui/AppButton';
import { ChangePasswordSheet } from '../../src/components/ChangePasswordSheet';
import { appConfig } from '../../src/constants/appConfig';
import { RADII } from '../../src/constants/theme';
import { getInitials } from '../../src/utils/formatters';
import { haptics } from '../../src/utils/haptics';

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
];

export default function MoreScreen() {
  const { theme, mode, setMode } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const user = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const resetDashboard = useDashboardStore((s) => s.reset);

  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);

  const role = user?.role || 'STAFF';
  const isOwner = role === 'OWNER';
  const isManagerOrOwner = role === 'OWNER' || role === 'MANAGER';
  const displayRole = user?.designation_name || (isOwner ? 'Owner' : role);

  const launcherModules = [
    ...(isManagerOrOwner
      ? [
          {
            id: 'purchases',
            title: 'Purchases',
            sub: 'Suppliers & credit',
            route: '/purchases',
            Icon: ShoppingBag,
            tint: colors.info,
            bg: colors.infoSoft,
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            id: 'cashflow',
            title: 'Cash Flow',
            sub: 'Daily ledger',
            route: '/cashflow',
            Icon: BookOpen,
            tint: colors.primary,
            bg: colors.primarySoft,
          },
          {
            id: 'staff',
            title: 'Staff Profiles',
            sub: 'Hourly rates',
            route: '/staff',
            Icon: UsersRound,
            tint: colors.info,
            bg: colors.infoSoft,
          },
        ]
      : []),
    ...(!isOwner && user?.staff_profile_id
      ? [
          {
            id: 'my-profile',
            title: 'My Profile',
            sub: 'Calendar & salary',
            route: `/staff/${user.staff_profile_id}`,
            Icon: UserCheck,
            tint: colors.primary,
            bg: colors.primarySoft,
          },
        ]
      : []),
    ...(isManagerOrOwner
      ? [
          {
            id: 'attendance',
            title: 'Attendance',
            sub: 'Roll-call & hours',
            route: '/attendance',
            Icon: CalendarCheck2,
            tint: colors.primary,
            bg: colors.primarySoft,
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            id: 'salary',
            title: 'Salary Payroll',
            sub: 'Cash & bank pay',
            route: '/salary',
            Icon: CreditCard,
            tint: colors.warning,
            bg: colors.warningSoft,
          },
        ]
      : []),
    ...(isManagerOrOwner
      ? [
          {
            id: 'notes',
            title: 'Notes & Alerts',
            sub: 'Pinned reminders',
            phase: 'Phase 5',
            Icon: StickyNote,
            tint: colors.warning,
            bg: colors.warningSoft,
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            id: 'reports',
            title: 'Reports',
            sub: 'CSV & PDF share',
            phase: 'Phase 5',
            Icon: ChartColumn,
            tint: colors.danger,
            bg: colors.dangerSoft,
          },
        ]
      : []),
    {
      id: 'settings',
      title: isOwner ? 'Shop Admin' : 'Preferences',
      sub: isOwner ? 'Users & audit' : 'Profile & info',
      phase: 'Phase 5',
      Icon: isOwner ? Settings : UserCheck,
      tint: colors.textSecondary,
      bg: colors.surfaceAlt,
    },
  ];

  const handleModulePress = (mod) => {
    haptics.light();
    if (mod.route) {
      router.push(mod.route);
      return;
    }
    Alert.alert(
      `${mod.title} (${mod.phase})`,
      `This native mobile module is scheduled in ${mod.phase} of our build plan and connects directly to your live AK backend APIs.`
    );
  };

  const handleSignOut = () => {
    haptics.medium();
    Alert.alert('Sign Out', 'Are you sure you want to sign out of AK?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          resetDashboard();
          await logout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={[styles.pageTitle, { color: colors.text }]}>More & Account</Text>

        {/* User Profile Card */}
        <SurfaceCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder }]}>
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {getInitials(user?.name || user?.username)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {user?.name || user?.username}
              </Text>
              <Text style={[styles.profileHandle, { color: colors.textSecondary }]}>
                @{user?.username}
              </Text>
              <Badge label={displayRole} tone="primary" style={{ marginTop: 6 }} />
            </View>
          </View>

          <Pressable
            onPress={() => {
              haptics.light();
              setPasswordSheetOpen(true);
            }}
            style={[
              styles.passwordAction,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <KeyRound size={16} color={colors.primary} />
            <Text style={[styles.passwordActionText, { color: colors.text }]}>
              Change Password
            </Text>
          </Pressable>
        </SurfaceCard>

        {/* Interactive Light / Dark / System Switcher */}
        <SurfaceCard style={styles.themeCard}>
          <Text style={[styles.cardHeading, { color: colors.text }]}>Appearance</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            Switch between Obsidian Dark and Crisp Light themes
          </Text>
          <View style={[styles.segmentWrap, { backgroundColor: colors.surfaceAlt }]}>
            {THEME_OPTIONS.map(({ id, label, Icon }) => {
              const active = mode === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setMode(id)}
                  style={[
                    styles.segmentBtn,
                    active
                      ? {
                          backgroundColor: colors.primary,
                        }
                      : null,
                  ]}
                >
                  <Icon
                    size={15}
                    color={active ? colors.primaryText : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segmentLabel,
                      {
                        color: active ? colors.primaryText : colors.textSecondary,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SurfaceCard>

        {/* Role-Filtered App Launcher Grid */}
        <View>
          <Text style={[styles.gridHeader, { color: colors.textSecondary }]}>
            SHOP MODULES
          </Text>
          <View style={styles.grid}>
            {launcherModules.map((mod) => {
              const Icon = mod.Icon;
              return (
                <Pressable
                  key={mod.id}
                  onPress={() => handleModulePress(mod)}
                  style={({ pressed }) => [
                    styles.gridCell,
                    { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
                  ]}
                >
                  <SurfaceCard style={styles.tileCard}>
                    <View style={styles.tileTop}>
                      <View style={[styles.tileIcon, { backgroundColor: mod.bg }]}>
                        <Icon size={20} color={mod.tint} />
                      </View>
                      <Badge
                        label={mod.route ? 'Open' : mod.phase}
                        tone={mod.route ? 'primary' : 'neutral'}
                      />
                    </View>
                    <Text style={[styles.tileTitle, { color: colors.text }]}>
                      {mod.title}
                    </Text>
                    <Text style={[styles.tileSub, { color: colors.textMuted }]}>
                      {mod.sub}
                    </Text>
                  </SurfaceCard>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Server Endpoint Info */}
        <SurfaceCard style={styles.serverCard}>
          <View style={styles.serverRow}>
            <Server size={16} color={colors.textMuted} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.serverLabel, { color: colors.textSecondary }]}>
                Connected API Server
              </Text>
              <Text style={[styles.serverUrl, { color: colors.text }]} numberOfLines={1}>
                {appConfig.API_BASE_URL}
              </Text>
            </View>
          </View>
        </SurfaceCard>

        <AppButton
          label="Sign Out"
          variant="danger"
          onPress={handleSignOut}
          icon={<LogOut size={18} color="#ffffff" />}
        />
      </ScrollView>

      <ChangePasswordSheet
        visible={passwordSheetOpen}
        onClose={() => setPasswordSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 16,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  profileCard: {
    gap: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '900',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileHandle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 1,
  },
  passwordAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  passwordActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  themeCard: {
    gap: 4,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 12,
    marginBottom: 10,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  gridHeader: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCell: {
    width: '48%',
    flexGrow: 1,
  },
  tileCard: {
    padding: 14,
    gap: 8,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  tileSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  serverCard: {
    padding: 14,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  serverLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  serverUrl: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
});
