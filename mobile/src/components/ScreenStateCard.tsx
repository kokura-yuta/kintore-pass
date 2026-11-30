import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';

type ScreenStateCardProps = {
  actionLabel?: string;
  compact?: boolean;
  embedded?: boolean;
  message?: string;
  onAction?: () => void;
  title: string;
  type: 'loading' | 'error' | 'empty';
};

export function ScreenStateCard({
  actionLabel,
  compact = false,
  embedded = false,
  message,
  onAction,
  title,
  type,
}: ScreenStateCardProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.card,
        compact && styles.compactCard,
        embedded && styles.embeddedCard,
        type === 'error' && styles.errorCard,
      ]}
    >
      {type === 'loading' ? <ActivityIndicator color="#0A7EA4" size={compact ? 'small' : 'large'} /> : null}
      {type === 'error' ? <Text style={styles.errorEyebrow}>CONNECTION ERROR</Text> : null}
      <Text style={[styles.title, compact && styles.compactTitle]}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.actionButton}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 230,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    padding: 22,
    borderWidth: 0,
    borderColor: '#E5E5EA',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  compactCard: { minHeight: 132, marginTop: 11, padding: 18 },
  embeddedCard: { minHeight: 100, marginTop: 10, padding: 12, borderWidth: 0, backgroundColor: 'transparent' },
  errorCard: { borderColor: '#E5E5EA', backgroundColor: '#FDECEE' },
  errorEyebrow: { color: '#D70015', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { marginTop: 15, color: '#000000', fontSize: 20, fontWeight: '700', textAlign: 'center' },
  compactTitle: { marginTop: 8, fontSize: 16 },
  message: { marginTop: 8, color: '#6C6C70', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  actionButton: { width: '100%', maxWidth: 320, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 16, paddingHorizontal: 18, paddingVertical: 13, borderRadius: 13, backgroundColor: '#0A7EA4' },
  actionText: { textAlign: 'center', color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
