import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ConfigurationRequiredScreen() {
  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.eyebrow}>CLERK SETUP</Text>
        <Text style={styles.title}>ログイン設定が必要です</Text>
        <Text style={styles.description}>
          Clerkの公開可能キーをmobile/.env.localへ設定すると、ログイン画面を確認できます。
        </Text>
        <View style={styles.notice}>
          <Text style={styles.noticeLabel}>設定する名前</Text>
          <Text selectable style={styles.code}>EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY</Text>
        </View>
        <Text style={styles.warning}>Secret Keyはアプリへ設定しないでください。</Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F2F7' },
  safeArea: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  eyebrow: { color: '#0A7EA4', fontSize: 13, fontWeight: '600', letterSpacing: 1.8 },
  title: { marginTop: 10, color: '#000000', fontSize: 30, fontWeight: '700' },
  description: { marginTop: 14, color: '#6C6C70', fontSize: 16, lineHeight: 22 },
  notice: {
    marginTop: 24,
    padding: 18,
    borderWidth: 0,
    borderColor: '#E5E5EA',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  noticeLabel: { color: '#6C6C70', fontSize: 13 },
  code: { marginTop: 8, color: '#0A7EA4', fontSize: 14, fontWeight: '700' },
  warning: { marginTop: 16, color: '#D70015', fontSize: 14 },
});
