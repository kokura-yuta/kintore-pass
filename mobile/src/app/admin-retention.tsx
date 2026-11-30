import { useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdminRetention } from '@/components/AdminRetention';
export default function RetentionScreen() {
  const router = useRouter();
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#F2F2F7' }}><ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}><Pressable onPress={() => router.back()}><Text style={{ color: '#0A7EA4', padding: 10 }}>‹ 運営ダッシュボード</Text></Pressable><AdminRetention /></ScrollView></SafeAreaView>;
}
