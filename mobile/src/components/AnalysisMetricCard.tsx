import { StyleSheet, Text, View } from 'react-native';

type Props = {
  label: string;
  note: string;
  value: string;
};

export function AnalysisMetricCard({ label, note, value }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '31.5%',
    minHeight: 122,
    padding: 12,
    borderWidth: 0,
    borderColor: '#E5E5EA',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  label: { color: '#6C6C70', fontSize: 12, fontWeight: '700' },
  value: { marginTop: 10, color: '#0A7EA4', fontSize: 20, fontWeight: '700' },
  note: { marginTop: 8, color: '#6C6C70', fontSize: 11, lineHeight: 14 },
});
