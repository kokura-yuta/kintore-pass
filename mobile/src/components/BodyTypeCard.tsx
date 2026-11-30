import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';

type Props = {
  description: string;
  image: number;
  isSelected: boolean;
  name: string;
  onPress: () => void;
};

export function BodyTypeCard({ description, image, isSelected, name, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        isSelected && styles.selectedCard,
        pressed && styles.pressedCard,
      ]}
    >
      <Image alt={`${name}の見本`} contentFit="cover" source={image} style={styles.image} transition={180} />
      {isSelected ? (
        <View style={styles.checkBadge}>
          <Text style={styles.check}>✓</Text>
        </View>
      ) : null}
      <View style={styles.textArea}>
        <Text style={[styles.name, isSelected && styles.selectedText]}>{name}</Text>
        <Text style={[styles.description, isSelected && styles.selectedDescription]}>
          {description}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.4%',
    overflow: 'hidden',
    borderWidth: 0,
    borderColor: '#E5E5EA',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  selectedCard: { borderColor: '#0A7EA4', backgroundColor: '#0A7EA4' },
  pressedCard: { opacity: 0.82 },
  image: { width: '100%', aspectRatio: 0.78, backgroundColor: '#F2F2F7' },
  textArea: { minHeight: 104, padding: 12 },
  name: { color: '#000000', fontSize: 15, fontWeight: '700' },
  description: { marginTop: 5, color: '#6C6C70', fontSize: 13, lineHeight: 17 },
  selectedText: { color: '#FFFFFF' },
  selectedDescription: { color: '#E5E5EA' },
  checkBadge: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
  },
  check: { color: '#0A7EA4', fontSize: 15, fontWeight: '700' },
});
