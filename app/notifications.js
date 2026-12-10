import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Shield,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useAuthStore } from '../src/store/authStore';
import { useNotificationStore } from '../src/store/notificationStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { SegmentControl } from '../src/components/ui/SegmentControl';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII, TABULAR_NUMS } from '../src/constants/theme';
import { haptics } from '../src/utils/haptics';

const ACTION_TONE = {
  CREATED: 'success',
  UPDATED: 'warning',
  DELETED: 'danger',
  APPROVED: 'success',
  REJECTED: 'danger',
  PAID: 'info',
  OTHER: 'neutral',
};

const formatRelative = (iso) => {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatExactTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export default function NotificationsScreen() {
  const { theme } = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const params = useLocalSearchParams();
  const expandParam = Array.isArray(params?.expand) ? params.expand[0] : params?.expand;

  const user = useAuthStore((s) => s.currentUser);
  const isOwner = user?.role === 'OWNER';

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const loading = useNotificationStore((s) => s.loading);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);

  const [tab, setTab] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState(expandParam || null);

  useFocusEffect(
    useCallback(() => {
      if (isOwner) {
        fetchNotifications();
      }
    }, [isOwner, fetchNotifications])
  );

  // Auto-expand & mark seen if opened from a live banner or OS tray notification tap
  useEffect(() => {
    if (!expandParam || !isOwner) return;
    setTab('ALL');
    const match = notifications.find(
      (n) => String(n.id) === String(expandParam) || String(n.notification_id) === String(expandParam)
    );
    if (match) {
      setExpandedId(match.id);
      if (!match.is_read) {
        markAsRead(match.id);
      }
    } else {
      setExpandedId(expandParam);
    }
  }, [expandParam, isOwner, notifications, markAsRead]);

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleMarkAll = async () => {
    haptics.success();
    await markAllAsRead();
  };

  const handleToggleCard = async (item) => {
    haptics.light();
    const isCollapsing = expandedId === item.id;
    setExpandedId(isCollapsing ? null : item.id);
    if (!item.is_read) {
      await markAsRead(item.id);
    }
  };

  const visible = useMemo(
    () => (tab === 'UNREAD' ? notifications.filter((n) => !n.is_read) : notifications),
    [notifications, tab]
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
            <Text style={[styles.title, { color: colors.text }]}>Notifications</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
            </Text>
          </View>
        </View>
        <ThemeTogglePill />
      </View>

      {!isOwner ? (
        <View style={{ padding: 20 }}>
          <EmptyState
            icon={<Shield size={24} color={colors.warning} />}
            title="Owners Only"
            subtitle="Activity notifications are exclusively available to Shop Owner accounts."
          />
        </View>
      ) : (
        <>
          <View style={styles.controlsRow}>
            <View style={{ flex: 1 }}>
              <SegmentControl
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'ALL', label: `All (${notifications.length})` },
                  { value: 'UNREAD', label: `Unread (${unreadCount})` },
                ]}
              />
            </View>
            {unreadCount > 0 ? (
              <Pressable
                onPress={handleMarkAll}
                style={({ pressed }) => [
                  styles.markAllBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primaryBorder,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <CheckCheck size={16} color={colors.primary} />
                <Text style={[styles.markAllText, { color: colors.primary }]}>Seen All</Text>
              </Pressable>
            ) : null}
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
            {loading && notifications.length === 0 ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<Bell size={24} color={colors.textMuted} />}
                title={tab === 'UNREAD' ? 'No unread notifications' : 'No notifications yet'}
                subtitle={
                  tab === 'UNREAD'
                    ? 'You have seen every shop update.'
                    : 'Whenever staff or another owner adds, edits, or deletes anything, you will see it here.'
                }
              />
            ) : (
              visible.map((item) => {
                const isUnread = !item.is_read;
                const isExpanded = expandedId === item.id;
                const changeEntries = Object.entries(item.details?.changes || {});
                const fieldEntries = Object.entries(item.details?.fields || {});

                return (
                  <SurfaceCard
                    key={item.id}
                    style={[
                      styles.notifCard,
                      isUnread
                        ? {
                            borderLeftWidth: 4,
                            borderLeftColor: colors.primary,
                            borderColor: colors.primaryBorder,
                            backgroundColor: colors.surface,
                          }
                        : isExpanded
                          ? { borderColor: colors.primaryBorder }
                          : { opacity: 0.88 },
                    ]}
                  >
                    <Pressable
                      onPress={() => handleToggleCard(item)}
                      style={({ pressed }) => [styles.cardTouch, { opacity: pressed ? 0.85 : 1 }]}
                    >
                      <View style={styles.cardTop}>
                        <View style={styles.titleWrap}>
                          {isUnread ? (
                            <View
                              style={[styles.unreadDot, { backgroundColor: colors.primary }]}
                            />
                          ) : (
                            <Check size={14} color={colors.textMuted} />
                          )}
                          <Text
                            style={[
                              styles.cardTitle,
                              {
                                color: colors.text,
                                fontWeight: isUnread ? '800' : '700',
                              },
                            ]}
                            numberOfLines={isExpanded ? 3 : 1}
                          >
                            {item.title}
                          </Text>
                        </View>
                        <View style={styles.timeRow}>
                          <Clock size={11} color={colors.textMuted} />
                          <Text style={[styles.timeText, TABULAR_NUMS, { color: colors.textMuted }]}>
                            {formatRelative(item.created_at)}
                          </Text>
                          {isExpanded ? (
                            <ChevronUp size={15} color={colors.primary} />
                          ) : (
                            <ChevronDown size={15} color={colors.textMuted} />
                          )}
                        </View>
                      </View>

                      <Text
                        style={[
                          styles.message,
                          { color: isUnread ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {item.message}
                      </Text>

                      <View style={styles.cardFoot}>
                        <View style={styles.badgesRow}>
                          <Badge
                            label={item.action_type}
                            tone={ACTION_TONE[item.action_type] || 'neutral'}
                          />
                          <Text style={[styles.actorText, { color: colors.textSecondary }]}>
                            by {item.actor_name}
                            {item.actor_designation ? ` · ${item.actor_designation}` : ''}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.seenState,
                            { color: isUnread ? colors.primary : colors.textMuted },
                          ]}
                        >
                          {isUnread ? 'NEW' : isExpanded ? 'Hide' : 'Details'}
                        </Text>
                      </View>
                    </Pressable>

                    {/* Expanded In-Place Full Details Panel */}
                    {isExpanded ? (
                      <View
                        style={[
                          styles.detailsBox,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        {/* Changed Fields (Old -> New) */}
                        {changeEntries.length > 0 ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.sectionLabel, { color: colors.warning }]}>
                              CHANGED FIELDS ({changeEntries.length})
                            </Text>
                            {changeEntries.map(([fieldLabel, diff]) => (
                              <View
                                key={fieldLabel}
                                style={[
                                  styles.changeRow,
                                  {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                  },
                                ]}
                              >
                                <Text
                                  style={[styles.fieldKey, { color: colors.textSecondary }]}
                                >
                                  {fieldLabel}
                                </Text>
                                <View style={styles.diffPillsRow}>
                                  <View
                                    style={[
                                      styles.diffPill,
                                      { backgroundColor: colors.dangerSoft },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.diffOldText,
                                        { color: colors.danger },
                                      ]}
                                    >
                                      {diff?.old ?? '—'}
                                    </Text>
                                  </View>
                                  <ArrowRight size={13} color={colors.textMuted} />
                                  <View
                                    style={[
                                      styles.diffPill,
                                      { backgroundColor: colors.primarySoft },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.diffNewText,
                                        { color: colors.primary },
                                      ]}
                                    >
                                      {diff?.new ?? '—'}
                                    </Text>
                                  </View>
                                </View>
                              </View>
                            ))}
                          </View>
                        ) : null}

                        {/* Complete Record Fields */}
                        {fieldEntries.length > 0 ? (
                          <View style={styles.sectionBlock}>
                            <Text style={[styles.sectionLabel, { color: colors.primary }]}>
                              FULL DETAILS
                            </Text>
                            <View style={styles.fieldsGrid}>
                              {fieldEntries.map(([fieldLabel, val]) => (
                                <View
                                  key={fieldLabel}
                                  style={[
                                    styles.fieldTile,
                                    {
                                      backgroundColor: colors.surface,
                                      borderColor: colors.border,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[styles.fieldKey, { color: colors.textMuted }]}
                                  >
                                    {fieldLabel}
                                  </Text>
                                  <Text
                                    style={[styles.fieldValue, { color: colors.text }]}
                                  >
                                    {val === null || val === undefined || val === ''
                                      ? '—'
                                      : String(val)}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          </View>
                        ) : null}

                        {/* Activity Metadata */}
                        <View
                          style={[
                            styles.metaFooter,
                            { borderTopColor: colors.border },
                          ]}
                        >
                          <View style={styles.metaRow}>
                            <Text style={[styles.metaKey, { color: colors.textMuted }]}>
                              Module
                            </Text>
                            <Text style={[styles.metaVal, { color: colors.text }]}>
                              {item.module} · {item.action_type}
                            </Text>
                          </View>
                          <View style={styles.metaRow}>
                            <Text style={[styles.metaKey, { color: colors.textMuted }]}>
                              Done By
                            </Text>
                            <Text style={[styles.metaVal, { color: colors.text }]}>
                              {item.actor_name}
                              {item.actor_designation ? ` (${item.actor_designation})` : ''}
                            </Text>
                          </View>
                          <View style={styles.metaRow}>
                            <Text style={[styles.metaKey, { color: colors.textMuted }]}>
                              Time
                            </Text>
                            <Text style={[styles.metaVal, TABULAR_NUMS, { color: colors.text }]}>
                              {formatExactTime(item.created_at)}
                            </Text>
                          </View>
                          {item.read_at ? (
                            <View style={styles.metaRow}>
                              <Text style={[styles.metaKey, { color: colors.textMuted }]}>
                                Seen By You
                              </Text>
                              <Text
                                style={[
                                  styles.metaVal,
                                  TABULAR_NUMS,
                                  { color: colors.primary },
                                ]}
                              >
                                {formatExactTime(item.read_at)}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    ) : null}
                  </SurfaceCard>
                );
              })
            )}
          </ScrollView>
        </>
      )}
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
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 10,
  },
  notifCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardTouch: {
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 99,
  },
  cardTitle: {
    fontSize: 14,
    flex: 1,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexWrap: 'wrap',
  },
  actorText: {
    fontSize: 11,
    fontWeight: '600',
  },
  seenState: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  detailsBox: {
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  sectionBlock: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  changeRow: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    padding: 9,
    gap: 6,
  },
  diffPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  diffPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  diffOldText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  diffNewText: {
    fontSize: 12,
    fontWeight: '800',
  },
  fieldsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  fieldTile: {
    minWidth: '47%',
    flexGrow: 1,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  fieldKey: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fieldValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaFooter: {
    borderTopWidth: 1,
    paddingTop: 9,
    gap: 5,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  metaKey: {
    fontSize: 11,
    fontWeight: '600',
  },
  metaVal: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
    flex: 1,
  },
});
