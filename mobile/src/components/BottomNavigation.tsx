import { type Href, usePathname, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef } from 'react';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { canNavigateTab, planLabel } from '@/lib/planPresentation';
import { isApiBypassEnabled, isScreenshotMode } from '@/lib/api';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme';

const navigationItems = [
  { href: '/training', label: 'トレーニング', icon: { ios: 'dumbbell', android: 'fitness_center', web: 'fitness_center' } },
  { href: '/food', label: '食事', icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' } },
  { href: '/chat', label: 'AI', icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } },
  { href: '/my-page', label: 'マイページ', icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } },
] as const;

export function BottomNavigation({ onNavigate }: { onNavigate?: (href: string) => void } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const lastPress = useRef(0);
  const lastDestination = useRef('');
  const plan = usePlanAccess();
  const label = plan.isFreePreview ? 'Free表示の確認用（契約変更なし）' : isScreenshotMode ? 'Premium' : isApiBypassEnabled ? '開発プレビュー' : plan.error ? 'プラン確認エラー' : planLabel(plan.data);

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <Pressable accessibilityRole="button" accessibilityLabel={`現在のプラン：${label}。プラン詳細を開く`} onPress={() => router.push('/subscription')} style={styles.planBar}>
        <Text style={styles.planText}>{label}</Text><Text style={styles.planLink}>プラン詳細 ›</Text>
      </Pressable>
      <View accessibilityRole="tablist" style={styles.navigation}>
        {navigationItems.map((item) => {
          const atTabRoot = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const active = atTabRoot || (item.href === '/chat' && pathname === '/home');

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: active }}
              key={item.href}
              onPress={() => {
                if (!canNavigateTab(atTabRoot, lastPress.current, Date.now(), lastDestination.current === item.href)) return;
                lastPress.current = Date.now();
                lastDestination.current = item.href;
                if (onNavigate && !plan.isFreePreview) onNavigate(item.href);
                else router.navigate((plan.isFreePreview ? `${item.href}?previewPlan=free` : item.href) as Href);
              }}
              style={styles.item}
            >
              <View style={styles.icon}><SymbolView name={item.icon} size={24} tintColor={active ? colors.brand : '#8E8E93'} /></View>
              <Text style={[styles.label, active && styles.active]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60, 60, 67, 0.29)',
    backgroundColor: 'rgba(249, 249, 249, 0.97)',
  },
  planBar: { minHeight: 32, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  planText: { color: colors.secondaryLabel, fontSize: 12, fontWeight: '600' },
  planLink: { color: colors.brand, fontSize: 12, fontWeight: '600' },
  navigation: { minHeight: 52, flexDirection: 'row', alignItems: 'stretch' },
  item: { flex: 1, minWidth: 0, minHeight: 49, paddingHorizontal: 2, paddingTop: 6, paddingBottom: 2, alignItems: 'center', justifyContent: 'flex-start', gap: 2 },
  icon: { width: 30, height: 26, alignItems: 'center', justifyContent: 'center' },
  label: { maxWidth: '100%', textAlign: 'center', color: '#8E8E93', fontSize: 10, fontWeight: '600' },
  active: { color: colors.brand },
});
