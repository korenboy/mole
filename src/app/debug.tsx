import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  clearDiagnostics,
  exportDiagnostics,
  getDiagnostics,
  subscribeDiagnostics,
  type DiagnosticEntry,
  type DiagnosticType,
} from '../analytics';

const TYPE_COLORS: Record<DiagnosticType, string> = {
  event: '#6FB1FC',
  error: '#C8102E',
  nav: '#7BC47F',
  warn: '#E0A526',
};
const FILTERS: (DiagnosticType | 'all')[] = ['all', 'event', 'error', 'nav', 'warn'];

function DebugScreen() {
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<readonly DiagnosticEntry[]>(getDiagnostics());
  const [filter, setFilter] = useState<DiagnosticType | 'all'>('all');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return subscribeDiagnostics(setEntries);
  }, []);

  const data = useMemo(
    () =>
      entries
        .filter((e) => filter === 'all' || e.type === filter)
        .slice()
        .reverse(),
    [entries, filter],
  );

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(exportDiagnostics());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]}>
      <Text style={styles.title}>Diagnostics ({data.length})</Text>
      <View style={styles.row}>
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            accessibilityRole="button"
            accessibilityLabel={`Filter ${f}`}
            style={[styles.chip, filter === f && styles.chipActive]}
          >
            <Text style={styles.chipText}>{f}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <Pressable
          style={styles.chip}
          onPress={copy}
          accessibilityRole="button"
          accessibilityLabel="Copy"
        >
          <Text style={styles.chipText}>{copied ? 'copied' : 'copy'}</Text>
        </Pressable>
        <Pressable
          style={styles.chip}
          onPress={() => void clearDiagnostics()}
          accessibilityRole="button"
          accessibilityLabel="Clear"
        >
          <Text style={styles.chipText}>clear</Text>
        </Pressable>
      </View>
      <FlatList
        data={data}
        keyExtractor={(e, i) => `${e.ts}-${i}`}
        renderItem={({ item }) => (
          <View style={styles.entry}>
            <Text style={[styles.mono, { color: TYPE_COLORS[item.type] }]}>
              {new Date(item.ts).toISOString().slice(11, 23)} {item.type} {item.name}
            </Text>
            {item.data ? (
              <Text style={[styles.mono, styles.data]}>{JSON.stringify(item.data)}</Text>
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

export default function Debug() {
  if (!__DEV__) return <Redirect href="/home" />;
  return <DebugScreen />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0B0D', paddingHorizontal: 12 },
  title: { color: '#EDE6D6', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#16161A' },
  chipActive: { backgroundColor: '#C8102E' },
  chipText: { color: '#EDE6D6', fontSize: 13 },
  entry: {
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#1F1F25',
  },
  mono: { fontFamily: 'Menlo', fontSize: 11 },
  data: { color: '#9A938A' },
});
