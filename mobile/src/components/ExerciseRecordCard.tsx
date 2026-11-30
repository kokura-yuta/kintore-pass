import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';

import type { ExerciseOption } from '@/lib/exerciseCatalog';
import type { PreviousSetPreview } from '@/lib/previousRecordPreview';
import { sanitizeDecimalInput, sanitizeIntegerInput } from '@/lib/numberInput';

export type SetRecord = {
  id: string;
  weightKg: string;
  reps: string;
};

export type ExerciseRecord = ExerciseOption & {
  sets: SetRecord[];
};

type Props = {
  exercise: ExerciseRecord;
  index: number;
  onAddSet: () => void;
  onChangeSet: (setId: string, field: 'weightKg' | 'reps', value: string) => void;
  onRemove: () => void;
  onRemoveSet: (setId: string) => void;
  onUsePrevious: () => void;
  previousSets?: PreviousSetPreview[];
};

export function ExerciseRecordCard({ exercise, index, onAddSet, onChangeSet, onRemove, onRemoveSet, onUsePrevious, previousSets }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <View style={styles.numberBadge}>
          <Text style={styles.number}>{String(index + 1).padStart(2, '0')}</Text>
        </View>
        <View style={styles.headingCopy}>
          <Text style={styles.name}>{exercise.name}</Text>
          <Text style={styles.meta}>{exercise.category} ・ {exercise.equipment}</Text>
        </View>
        <Pressable accessibilityLabel={`${exercise.name}を削除`} onPress={onRemove} style={styles.removeButton}>
          <Text style={styles.removeText}>削除</Text>
        </Pressable>
      </View>

      {previousSets?.length ? (
        <View style={styles.previousBox}>
          <View style={styles.previousCopy}>
            <Text style={styles.previousLabel}>前回</Text>
            <Text numberOfLines={1} style={styles.previousValue}>
              {previousSets.map((set) => `${set.weightKg || '—'}kg × ${set.reps || '—'}回`).join(' / ')}
            </Text>
          </View>
          <Pressable onPress={onUsePrevious} style={styles.copyButton}>
            <Text style={styles.copyButtonText}>前回をコピー</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.columnLabels}>
        <Text style={[styles.columnLabel, styles.setColumn]}>SET</Text>
        <Text style={styles.columnLabel}>重量（任意）</Text>
        <Text style={styles.columnLabel}>回数（任意）</Text>
        <View style={styles.deleteColumn} />
      </View>

      {exercise.sets.map((set, setIndex) => (
        <View key={set.id} style={styles.setRow}>
          <View style={styles.setColumn}>
            <Text style={styles.setNumber}>{setIndex + 1}</Text>
          </View>
          <RecordInput inputType="decimal" onChangeText={(value) => onChangeSet(set.id, 'weightKg', value)} unit="kg" value={set.weightKg} />
          <RecordInput inputType="integer" onChangeText={(value) => onChangeSet(set.id, 'reps', value)} unit="回" value={set.reps} />
          <Pressable
            accessibilityLabel={`${setIndex + 1}セット目を削除`}
            disabled={exercise.sets.length === 1}
            onPress={() => onRemoveSet(set.id)}
            style={[styles.deleteSetButton, exercise.sets.length === 1 && styles.disabledDelete]}
          >
            <Text style={styles.deleteSetText}>×</Text>
          </Pressable>
        </View>
      ))}

      <Pressable onPress={onAddSet} style={styles.addSetButton}>
        <Text style={styles.addSetText}>＋ セットを追加</Text>
      </Pressable>
    </View>
  );
}

function RecordInput({ inputType, onChangeText, unit, value }: { inputType: 'decimal' | 'integer'; onChangeText: (value: string) => void; unit: string; value: string }) {
  return (
    <View style={styles.inputWrap}>
      <TextInput
        inputMode={inputType === 'decimal' ? 'decimal' : 'numeric'}
        keyboardType={inputType === 'decimal' ? 'decimal-pad' : 'number-pad'}
        onChangeText={(text) => onChangeText(inputType === 'decimal' ? sanitizeDecimalInput(text) : sanitizeIntegerInput(text))}
        placeholder="0"
        placeholderTextColor="#8E8E93"
        style={styles.input}
        value={value}
      />
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12, padding: 16, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 14, backgroundColor: '#FFFFFF' },
  heading: { flexDirection: 'row', alignItems: 'center' },
  numberBadge: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: '#FFEDE8' },
  number: { color: '#C2370F', fontSize: 14, fontWeight: '700' },
  headingCopy: { flex: 1, marginLeft: 10 },
  name: { color: '#000000', fontSize: 19, fontWeight: '700' },
  meta: { marginTop: 2, color: '#6C6C70', fontSize: 13 },
  removeButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#EEEEF3' },
  removeText: { color: '#6C6C70', fontSize: 13, fontWeight: '600' },
  previousBox: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14, padding: 10, borderRadius: 11, backgroundColor: '#F2F2F7' },
  previousCopy: { flex: 1 },
  previousLabel: { color: '#6C6C70', fontSize: 12, fontWeight: '700' },
  previousValue: { marginTop: 2, color: '#3A3A3C', fontSize: 14, fontWeight: '600' },
  copyButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#E4F2F7' },
  copyButtonText: { color: '#0A7EA4', fontSize: 14, fontWeight: '700' },
  columnLabels: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 6 },
  columnLabel: { flex: 1, color: '#6C6C70', fontSize: 12, fontWeight: '600' },
  setColumn: { width: 30, flex: 0, textAlign: 'center' },
  deleteColumn: { width: 28 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  setNumber: { color: '#6C6C70', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  inputWrap: { minHeight: 46, flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 11, backgroundColor: '#F2F2F7' },
  input: { flex: 1, minWidth: 0, paddingLeft: 12, color: '#000000', fontSize: 17, fontWeight: '600' },
  unit: { paddingRight: 10, color: '#6C6C70', fontSize: 13, fontWeight: '600' },
  deleteSetButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  deleteSetText: { color: '#8E8E93', fontSize: 18, fontWeight: '500' },
  disabledDelete: { opacity: 0.2 },
  addSetButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4, borderRadius: 11 },
  addSetText: { color: '#0A7EA4', fontSize: 15, fontWeight: '700' },
});
