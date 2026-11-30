import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';

export type LegalSection = {
  title: string;
  paragraphs: string[];
};

export function LegalDocumentScreen({ title, sections }: { title: string; sections: LegalSection[] }) {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>MUSCLE PAS LEGAL</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.updated}>制定日・最終更新日：2026年9月17日</Text>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>お問い合わせ：kintore505@gmail.com。運営者の公開名はApp Store提出前に更新します。</Text>
        </View>
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.paragraphs.map((paragraph) => <Text key={paragraph} style={styles.paragraph}>{paragraph}</Text>)}
          </View>
        ))}
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>戻る</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F2F7' },
  content: { padding: 22, paddingBottom: 44 },
  eyebrow: { marginTop: 12, color: '#0A7EA4', fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { marginTop: 8, color: '#000000', fontSize: 29, fontWeight: '700' },
  updated: { marginTop: 9, color: '#6C6C70', fontSize: 12 },
  notice: { marginTop: 20, padding: 14, borderWidth: 1, borderColor: '#F0D9A0', borderRadius: 13, backgroundColor: '#FFFFFF' },
  noticeText: { color: '#9A6700', fontSize: 13, lineHeight: 18 },
  section: { marginTop: 24 },
  sectionTitle: { color: '#000000', fontSize: 16, fontWeight: '700' },
  paragraph: { marginTop: 9, color: '#6C6C70', fontSize: 14, lineHeight: 21 },
  backButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 30, borderWidth: 1, borderColor: '#0A7EA4', borderRadius: 14 },
  backText: { color: '#0A7EA4', fontSize: 15, fontWeight: '700' },
});
