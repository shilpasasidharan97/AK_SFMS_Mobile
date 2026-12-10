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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowLeft,
  CalendarDays,
  Circle,
  CircleCheck,
  Pin,
  PinOff,
  Plus,
  StickyNote,
  Trash2,
  TriangleExclamationPoint,
  User,
} from '../src/components/ui/Icons';
import { useTheme } from '../src/context/ThemeContext';
import { useOpsStore } from '../src/store/opsStore';
import { SurfaceCard } from '../src/components/ui/SurfaceCard';
import { Badge } from '../src/components/ui/Badge';
import { AppInput } from '../src/components/ui/AppInput';
import { AppButton } from '../src/components/ui/AppButton';
import { DatePickerField } from '../src/components/ui/DatePickerField';
import { SelectField } from '../src/components/ui/SelectField';
import { SegmentControl } from '../src/components/ui/SegmentControl';
import { BottomSheetModal } from '../src/components/ui/BottomSheetModal';
import { EmptyState } from '../src/components/ui/EmptyState';
import { ThemeTogglePill } from '../src/components/ui/ThemeTogglePill';
import { RADII } from '../src/constants/theme';
import { formatReadableDate, getTodayLocalStr } from '../src/utils/dateUtils';
import { haptics } from '../src/utils/haptics';

export default function NotesScreen() {
  const { theme } = useTheme();
  const { colors, shadow } = theme;
  const router = useRouter();

  const notes = useOpsStore((s) => s.notes);
  const assignees = useOpsStore((s) => s.assignees);
  const loading = useOpsStore((s) => s.notesLoading);
  const fetchNotes = useOpsStore((s) => s.fetchNotes);
  const createNote = useOpsStore((s) => s.createNote);
  const updateNote = useOpsStore((s) => s.updateNote);
  const deleteNote = useOpsStore((s) => s.deleteNote);

  const [filter, setFilter] = useState('ACTIVE'); // 'ACTIVE' | 'PINNED' | 'DONE'
  const [refreshing, setRefreshing] = useState(false);

  // Add Note Sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState(null);

  useFocusEffect(
    useCallback(() => {
      fetchNotes();
    }, [fetchNotes])
  );

  const assigneeOptions = useMemo(
    () =>
      assignees.map((u) => ({
        value: u.name,
        label: u.name,
        subtitle: `${u.designation_name || u.role} (@${u.username})`,
      })),
    [assignees]
  );

  const filtered = useMemo(() => {
    return notes.filter((n) => {
      if (filter === 'ACTIVE') return !n.is_completed;
      if (filter === 'PINNED') return Boolean(n.is_pinned);
      if (filter === 'DONE') return Boolean(n.is_completed);
      return true;
    });
  }, [notes, filter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    haptics.light();
    await fetchNotes();
    setRefreshing(false);
  };

  const openSheet = () => {
    haptics.light();
    setFormErr(null);
    setTitle('');
    setBody('');
    setAssignedTo('');
    setDueDate('');
    setIsPinned(false);
    setSheetOpen(true);
  };

  const canSave = title.trim().length >= 2 && !submitting;

  const handleCreate = async () => {
    if (!canSave) return;
    setSubmitting(true);
    setFormErr(null);
    const payload = {
      date: getTodayLocalStr(),
      title: title.trim(),
      body: body.trim(),
      is_pinned: isPinned,
      assigned_to: assignedTo || '',
      due_date: dueDate || null,
    };
    const res = await createNote(payload);
    setSubmitting(false);
    if (res.ok) {
      haptics.success();
      setSheetOpen(false);
    } else {
      haptics.error();
      setFormErr(res.error);
    }
  };

  const toggleComplete = async (note) => {
    haptics.light();
    const res = await updateNote(note.id, { is_completed: !note.is_completed });
    if (res.ok && !note.is_completed) haptics.success();
  };

  const togglePin = async (note) => {
    haptics.light();
    await updateNote(note.id, { is_pinned: !note.is_pinned });
  };

  const confirmDelete = (note) => {
    haptics.medium();
    Alert.alert('Delete Note', `Delete "${note.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteNote(note.id);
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
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Notes & Alerts</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Pinned Reminders & Team Tasks
            </Text>
          </View>
        </View>
        <ThemeTogglePill />
      </View>

      <View style={styles.segWrap}>
        <SegmentControl
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'PINNED', label: 'Pinned' },
            { value: 'DONE', label: 'Completed' },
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
        {loading && notes.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 36 }} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<StickyNote size={24} color={colors.textMuted} />}
            title="No notes here"
            subtitle="Create shop reminders, vendor follow-ups, or pinned dashboard alerts."
          />
        ) : (
          filtered.map((note) => (
            <SurfaceCard
              key={note.id}
              style={[
                styles.noteCard,
                note.is_pinned ? { borderLeftWidth: 4, borderLeftColor: colors.warning } : null,
                note.is_completed ? { opacity: 0.72 } : null,
              ]}
            >
              <View style={styles.noteTop}>
                <Pressable onPress={() => toggleComplete(note)} hitSlop={8}>
                  {note.is_completed ? (
                    <CircleCheck size={22} color={colors.success} />
                  ) : (
                    <Circle size={22} color={colors.textMuted} />
                  )}
                </Pressable>

                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.noteTitle,
                      {
                        color: colors.text,
                        textDecorationLine: note.is_completed ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {note.title}
                  </Text>
                  {note.body ? (
                    <Text style={[styles.noteBody, { color: colors.textSecondary }]}>
                      {note.body}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => togglePin(note)}
                  hitSlop={8}
                  style={[
                    styles.pinBtn,
                    {
                      backgroundColor: note.is_pinned ? colors.warningSoft : colors.surfaceAlt,
                    },
                  ]}
                >
                  {note.is_pinned ? (
                    <Pin size={15} color={colors.warning} />
                  ) : (
                    <PinOff size={15} color={colors.textMuted} />
                  )}
                </Pressable>
              </View>

              <View style={[styles.noteFoot, { borderTopColor: colors.border }]}>
                <View style={styles.chipsRow}>
                  {note.assigned_to ? (
                    <Badge label={`@${note.assigned_to}`} tone="info" />
                  ) : null}
                  {note.due_date ? (
                    <View style={[styles.dueChip, { backgroundColor: colors.surfaceAlt }]}>
                      <CalendarDays size={11} color={colors.textMuted} />
                      <Text style={[styles.dueText, { color: colors.textSecondary }]}>
                        Due {formatReadableDate(note.due_date)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Pressable onPress={() => confirmDelete(note)} hitSlop={8}>
                  <Trash2 size={15} color={colors.textMuted} />
                </Pressable>
              </View>
            </SurfaceCard>
          ))
        )}
      </ScrollView>

      {/* Thumb-Zone Add Note FAB */}
      <Pressable
        onPress={openSheet}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.primary,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          },
          shadow.card,
        ]}
      >
        <Plus size={20} color={colors.primaryText} strokeWidth={2.8} />
        <Text style={[styles.fabText, { color: colors.primaryText }]}>New Note</Text>
      </Pressable>

      {/* Create Note Bottom Sheet */}
      <BottomSheetModal
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="New Notice / Reminder"
        subtitle="Pinned notes appear directly on the Home Dashboard"
      >
        {formErr ? (
          <View style={[styles.errBanner, { backgroundColor: colors.dangerSoft }]}>
            <TriangleExclamationPoint size={16} color={colors.danger} />
            <Text style={[styles.errText, { color: colors.danger }]}>{formErr}</Text>
          </View>
        ) : null}

        <AppInput
          label="Title *"
          value={title}
          onChangeText={setTitle}
          placeholder="Pay electricity bill, call supplier..."
          autoCapitalize="sentences"
        />

        <AppInput
          label="Details (Optional)"
          value={body}
          onChangeText={setBody}
          placeholder="Extra instructions or context..."
          autoCapitalize="sentences"
        />

        <SelectField
          label="Assign To (Optional)"
          value={assignedTo}
          options={assigneeOptions}
          placeholder="Choose team member"
          leftIcon={<User size={17} color={colors.textMuted} />}
          onChange={setAssignedTo}
        />

        <DatePickerField
          label="Due Date (Optional)"
          value={dueDate}
          onChange={setDueDate}
          placeholder="Select due date"
          disableFuture={false}
        />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Pin to Dashboard</Text>
            <Text style={[styles.switchSub, { color: colors.textMuted }]}>
              Highlight on Home for Owner & Manager
            </Text>
          </View>
          <Switch
            value={isPinned}
            onValueChange={(v) => {
              haptics.light();
              setIsPinned(v);
            }}
            trackColor={{ false: colors.borderStrong, true: colors.warning }}
            thumbColor="#ffffff"
          />
        </View>

        <AppButton
          label="Save Note"
          onPress={handleCreate}
          disabled={!canSave}
          loading={submitting}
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
  segWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 96,
    gap: 12,
  },
  noteCard: {
    padding: 14,
    gap: 12,
  },
  noteTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  noteTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  noteBody: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  pinBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  dueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  dueText: {
    fontSize: 11,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 22,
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
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 11,
    marginTop: 1,
  },
});
