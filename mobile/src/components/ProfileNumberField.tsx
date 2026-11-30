import { StyleSheet, Text, TextInput, View } from 'react-native';

import { sanitizeDecimalInput } from '@/lib/numberInput';

type Props = {
  error?: string;
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  required?: boolean;
  unit: string;
  value: string;
};

export function ProfileNumberField({
  error,
  label,
  onChangeText,
  placeholder,
  required = false,
  unit,
  value,
}: Props) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={required ? styles.required : styles.optional}>{required ? '必須' : '任意'}</Text>
      </View>
      <View style={[styles.inputWrap, error && styles.inputError]}>
        <TextInput
          accessibilityLabel={label}
          inputMode="decimal"
          keyboardType="decimal-pad"
          onChangeText={(text) => onChangeText(sanitizeDecimalInput(text))}
          placeholder={placeholder}
          placeholderTextColor="#6C6C70"
          style={styles.input}
          value={value}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, minWidth: 130 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  label: { color: '#000000', fontSize: 15, fontWeight: '600' },
  required: { color: '#0A7EA4', fontSize: 12, fontWeight: '700' },
  optional: { color: '#6C6C70', fontSize: 12, fontWeight: '600' },
  inputWrap: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0,
    borderColor: '#E5E5EA',
    borderRadius: 13,
    backgroundColor: '#F2F2F7',
  },
  inputError: { borderColor: '#D70015' },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 14, color: '#000000', fontSize: 16 },
  unit: { paddingRight: 14, color: '#6C6C70', fontSize: 14, fontWeight: '700' },
  error: { marginTop: 6, color: '#D70015', fontSize: 13, lineHeight: 16 },
});
