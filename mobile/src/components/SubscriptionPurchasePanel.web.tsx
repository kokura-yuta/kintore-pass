import { StyleSheet, Text, View } from 'react-native';

export function SubscriptionPurchasePanel() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>購入はiPhoneアプリから行います</Text>
      <Text style={styles.text}>App Store課金はWeb版とExpo Goでは利用できません。開発用アプリまたは配布版で購入・復元できます。</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, padding: 17, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 15, backgroundColor: '#FFFFFF' },
  title: { color: '#000000', fontSize: 16, fontWeight: '700' },
  text: { marginTop: 8, color: '#6C6C70', fontSize: 13, lineHeight: 18 },
});
