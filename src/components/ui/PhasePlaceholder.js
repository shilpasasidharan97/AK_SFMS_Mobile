import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sparkles } from './Icons';
import { useTheme } from '../../context/ThemeContext';
import { SurfaceCard } from './SurfaceCard';
import { Badge } from './Badge';
import { ThemeTogglePill } from './ThemeTogglePill';
import { RADII } from '../../constants/theme';

export function PhasePlaceholder({ title, phaseLabel, description, highlights = [] }) {
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <ThemeTogglePill />
      </View>

      <View style={styles.content}>
        <SurfaceCard style={styles.card}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={26} color={colors.primary} />
          </View>
          <Badge label={phaseLabel} tone="primary" style={styles.badge} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Mobile-First {title}
          </Text>
          <Text style={[styles.desc, { color: colors.textSecondary }]}>
            {description}
          </Text>
          {highlights.length > 0 ? (
            <View style={[styles.listBox, { backgroundColor: colors.surfaceAlt }]}>
              {highlights.map((item) => (
                <View key={item} style={styles.listItem}>
                  <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                  <Text style={[styles.listText, { color: colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </SurfaceCard>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
    paddingBottom: 40,
  },
  card: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badge: {
    alignSelf: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
  listBox: {
    width: '100%',
    borderRadius: RADII.md,
    padding: 14,
    gap: 10,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  listText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
});
