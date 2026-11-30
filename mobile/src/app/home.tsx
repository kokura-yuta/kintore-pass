import { useAuth } from '@clerk/expo';
import { PremiumScreen } from '@/components/PremiumScreen';
import * as Crypto from 'expo-crypto';
import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavigation } from '@/components/BottomNavigation';
import { ScreenStateCard } from '@/components/ScreenStateCard';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { useTrainingDraft } from '@/contexts/TrainingDraftContext';
import { ApiError, isApiBypassEnabled, isScreenshotMode } from '@/lib/api';
import { getMenuPreview, type GeneratedMenuPreview, type MenuBodyPart } from '@/lib/aiMenuPreview';
import { generateAiMenu, toGeneratedMenuPreview, type SavedAiMenu } from '@/lib/aiMenus';
import { fetchHome, type HomeResponse } from '@/lib/homeApi';
import { homePreview } from '@/lib/homePreview';
import { getGoalBodyLabel } from '@/lib/initialAnalysisPreview';

const selectableBodyParts: MenuBodyPart[] = ['胸', '背中', '肩', '腕', '脚', '腹筋'];

function formatToday() {
  return new Intl.DateTimeFormat('ja-JP', {
    month: 'long', day: 'numeric', weekday: 'short',
  }).format(new Date());
}

function getConditionLabel(score: number | null, label: string | null) {
  if (label) return label;
  if (score === null) return '未記録';
  if (score >= 8) return 'GOOD';
  if (score >= 5) return 'NORMAL';
  return 'LIGHT';
}

function getFirstNumber(value: string) {
  return value.match(/\d+(?:\.\d+)?/)?.[0] ?? '';
}

function previewToSavedMenu(menu: GeneratedMenuPreview, conditionScore: number): SavedAiMenu {
  return {
    id: menu.menuId,
    recommendedBodyPart: menu.targetArea,
    reason: menu.reason,
    estimatedMinutes: menu.estimatedMinutes,
    advice: [menu.advice],
    conditionScore,
    requestNote: null,
    createdAt: new Date().toISOString(),
    exercises: menu.exercises.map((exercise) => ({
      exerciseName: exercise.name,
      bodyPart: exercise.category ?? menu.targetArea,
      bodyArea: null,
      targetWeightKg: exercise.weightKg ? Number(exercise.weightKg) : null,
      targetReps: exercise.reps,
      sets: exercise.setCount,
      restSeconds: 60,
      note: '',
    })),
  };
}

function createDevelopmentHomeResponse(): HomeResponse {
  return {
    goalBodyType: homePreview.goalBodyType,
    menu: {
      id: 'preview-menu-today',
      recommendedBodyPart: homePreview.targetArea,
      reason: homePreview.reason,
      estimatedMinutes: homePreview.recommendedMinutes,
      advice: [homePreview.aiMessage],
      conditionScore: homePreview.conditionScore,
      requestNote: null,
      createdAt: new Date().toISOString(),
      exercises: homePreview.exercises.map((exercise) => ({
        exerciseName: exercise.name,
        bodyPart: homePreview.targetArea,
        bodyArea: null,
        targetWeightKg: exercise.sets[0]?.weightKg ? Number(exercise.sets[0].weightKg) : null,
        targetReps: exercise.sets[0]?.reps ?? '',
        sets: exercise.sets.length,
        restSeconds: 60,
        note: '',
      })),
    },
    condition: { score: homePreview.conditionScore, label: homePreview.conditionLabel },
    aiMessage: homePreview.aiMessage,
  };
}

export default function HomeScreen() {
  return <PremiumScreen title="AI"><HomeContent /></PremiumScreen>;
}

function HomeContent() {
  const router = useRouter();
  const { create } = useLocalSearchParams<{ create?: string }>();
  const { getToken, isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: false });
  const { goalBody, profile } = useOnboarding();
  const { setDraft, setLatestGeneratedMenu, setTodayBodyPart, todayBodyPart } = useTrainingDraft();
  // Clerkの最新のトークン取得関数を、再描画しない入れ物へ保存する
  const getTokenRef = useRef(getToken);
  // 同じホーム表示中の自動取得を1回に制限する
  const hasAutomaticallyLoadedRef = useRef(false);
  // ホームAPIの通信中に二重呼び出しされるのを防ぐ
  const isLoadingHomeRef = useRef(false);
  const [homeData, setHomeData] = useState<HomeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showMenuBuilder, setShowMenuBuilder] = useState(create === '1');
  const [builderCondition, setBuilderCondition] = useState<number | null>(null);
  const [builderBodyPart, setBuilderBodyPart] = useState<MenuBodyPart | null>(todayBodyPart);
  const [builderError, setBuilderError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const generationIndexRef = useRef(0);
  const menuRequestRef = useRef<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  // Clerk側でgetTokenが更新されたらrefの中身だけを最新にする
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  const loadHome = useCallback(async () => {
    if ((!isLoaded && !isScreenshotMode) || (!isSignedIn && !isApiBypassEnabled) || isLoadingHomeRef.current) return;
    isLoadingHomeRef.current = true;
    setIsLoading(true);
    setError('');

    try {
      let response: HomeResponse;
      if (isApiBypassEnabled) {
        response = createDevelopmentHomeResponse();
      } else {
        const token = await getTokenRef.current();
        if (!token) throw new ApiError('ログインを確認できませんでした。', 401);
        response = await fetchHome(token);
      }

      setHomeData(response);
      if (response.menu) {
        const menu = toGeneratedMenuPreview(response.menu);
        setLatestGeneratedMenu({ menu, condition: response.condition?.score ?? response.menu.conditionScore ?? 5 });
      } else {
        setLatestGeneratedMenu(null);
      }
    } catch (loadError) {
      setHomeData(null);
      setError(loadError instanceof Error ? loadError.message : 'ホーム情報を読み込めませんでした。');
    } finally {
      isLoadingHomeRef.current = false;
      setIsLoading(false);
    }
  }, [isLoaded, isSignedIn, setLatestGeneratedMenu]);

  useEffect(() => {
    if (!isLoaded && !isScreenshotMode) return;

    if (!isSignedIn && !isApiBypassEnabled) {
      hasAutomaticallyLoadedRef.current = false;
      return;
    }

    if (hasAutomaticallyLoadedRef.current) return;
    hasAutomaticallyLoadedRef.current = true;
    void loadHome();
  }, [isLoaded, isSignedIn, loadHome]);

  const displayedMenu: GeneratedMenuPreview | null = homeData?.menu ? toGeneratedMenuPreview(homeData.menu) : null;
  const conditionScore = homeData?.condition?.score ?? homeData?.menu?.conditionScore ?? null;
  const goalLabel = homeData
    ? homeData.goalBodyType ?? '未設定'
    : getGoalBodyLabel(goalBody);

  function startTraining() {
    if (!displayedMenu) return;
    setDraft({
      menuId: displayedMenu.menuId,
      exercises: displayedMenu.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.name,
        category: exercise.category,
        equipment: exercise.equipment,
        sets: Array.from({ length: exercise.setCount }, () => ({
          weightKg: exercise.weightKg,
          reps: getFirstNumber(exercise.reps),
        })),
      })),
    });
    router.push('/training' as Href);
  }

  function selectTodayBodyPart(bodyPart: MenuBodyPart) {
    setTodayBodyPart(bodyPart);
    setBuilderBodyPart(bodyPart);
    setShowMenuBuilder(true);
    setBuilderError('');
  }

  function openMenuBuilder() {
    setBuilderCondition(conditionScore);
    setBuilderBodyPart(todayBodyPart);
    setBuilderError('');
    setShowMenuBuilder(true);
    // 設定欄はホーム上部に表示されるため、押した直後に見える位置へ移動する。
    requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: 0, animated: true }));
  }

  async function generateMenuOnHome() {
    if (menuRequestRef.current || isGenerating) return;
    if (!builderCondition) {
      setBuilderError('今日の調子を1〜5で選択してください。');
      return;
    }
    // nullは未入力エラーではなく、画面で選択した「おまかせ」を表す。

    const requestId = Crypto.randomUUID();
    menuRequestRef.current = requestId;
    setBuilderError('');
    setIsGenerating(true);
    try {
      let savedMenu: SavedAiMenu;
      if (isApiBypassEnabled) {
        generationIndexRef.current += 1;
        const preview = getMenuPreview(
          builderCondition,
          generationIndexRef.current,
          builderBodyPart ? 'split' : profile.trainingStyle ?? 'ai',
          builderBodyPart,
        );
        savedMenu = previewToSavedMenu(preview, builderCondition);
      } else {
        const token = await getTokenRef.current();
        if (!token) throw new ApiError('ログインを確認できませんでした。', 401);
        savedMenu = (await generateAiMenu(token, builderCondition, builderBodyPart, requestId)).menu;
      }

      const preview = toGeneratedMenuPreview(savedMenu);
      setHomeData((current) => ({
        goalBodyType: current?.goalBodyType ?? getGoalBodyLabel(goalBody),
        menu: savedMenu,
        condition: { score: builderCondition, label: getConditionLabel(builderCondition, null) },
        aiMessage: preview.advice,
      }));
      setLatestGeneratedMenu({ menu: preview, condition: builderCondition });
      setTodayBodyPart(builderBodyPart);
      setShowMenuBuilder(false);
    } catch (generationError) {
      setBuilderError(generationError instanceof Error ? generationError.message : 'AIメニューを生成できませんでした。');
    } finally {
      menuRequestRef.current = null;
      setIsGenerating(false);
    }
  }

  if (isLoaded && !isSignedIn && !isApiBypassEnabled) return <Redirect href="/sign-in" />;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace('/chat')} style={styles.outlineButton}><Text style={styles.outlineButtonText}>‹ AIチャットへ戻る</Text></Pressable>
          <View style={styles.header}>
            <View><Text style={styles.brand}>AIメニュー</Text><Text style={styles.date}>{formatToday()}</Text></View>
            <View style={styles.goalPill}><Text style={styles.goalLabel}>目標</Text><Text numberOfLines={1} style={styles.goalValue}>{goalLabel}</Text></View>
          </View>

          {isLoading ? (
            <ScreenStateCard message="今日のメニューを確認しています。" title="AIメニューを読み込み中" type="loading" />
          ) : null}

          {!isLoading && error ? (
            <ScreenStateCard actionLabel="もう一度試す" message={error} onAction={() => void loadHome()} title="読み込めませんでした" type="error" />
          ) : null}

          {!isLoading && !error && homeData?.goalBodyType === null ? (
            <View style={styles.noticeCard}>
              <Text style={styles.noticeTitle}>目標体型が未設定です</Text><Text style={styles.noticeText}>目標を設定すると、AIがメニューを調整しやすくなります。</Text>
              <Pressable onPress={() => router.push('/ideal-body' as Href)} style={styles.outlineButton}><Text style={styles.outlineButtonText}>目標体型を設定する</Text></Pressable>
            </View>
          ) : null}

          {!isLoading && !error && profile.trainingStyle === 'split' ? (
            <View style={styles.bodyPartCard}>
              <View style={styles.bodyPartHeading}><Text style={styles.bodyPartTitle}>今日鍛える部位</Text><Text style={styles.bodyPartHint}>部位別トレーニング</Text></View>
              <View style={styles.bodyPartRow}>{selectableBodyParts.map((bodyPart) => <Pressable key={bodyPart} onPress={() => selectTodayBodyPart(bodyPart)} style={[styles.bodyPartChip, todayBodyPart === bodyPart && styles.selectedBodyPartChip]}><Text style={[styles.bodyPartText, todayBodyPart === bodyPart && styles.selectedBodyPartText]}>{bodyPart}</Text></Pressable>)}</View>
              <Text style={styles.bodyPartNote}>部位を選ぶと、この画面でメニューを調整できます。</Text>
            </View>
          ) : null}

          {!isLoading && !error && showMenuBuilder ? (
            <View style={styles.builderCard}>
              <View style={styles.builderHeading}>
                <View><Text style={styles.builderTitle}>今日のメニューを作る</Text></View>
                <Pressable accessibilityLabel="メニュー調整を閉じる" disabled={isGenerating} onPress={() => setShowMenuBuilder(false)} style={styles.builderClose}><Text style={styles.builderCloseText}>×</Text></Pressable>
              </View>
              <Text style={styles.builderLabel}>今日の調子</Text>
              {/* Keep the API's 10-point scale; each visible step represents two points. */}
              <View style={styles.fivePointRow}>{[1, 2, 3, 4, 5].map((score) => {
                const selected = builderCondition !== null && Math.ceil(builderCondition / 2) === score;
                return <Pressable accessibilityRole="radio" accessibilityLabel={`調子 ${score} / 5`} accessibilityState={{ checked: selected, disabled: isGenerating }} disabled={isGenerating} key={score} onPress={() => { setBuilderCondition(score * 2); setBuilderError(''); }} style={[styles.ratingButton, styles.fivePointButton, selected && styles.selectedRatingButton]}><Text style={[styles.ratingText, selected && styles.selectedRatingText]}>{score}</Text></Pressable>;
              })}</View>
              <Text style={styles.builderOptional}>1：控えめに　　3：ふつう　　5：絶好調</Text>
              <Text style={styles.builderLabel}>鍛える部位 <Text style={styles.builderOptional}>おまかせ可</Text></Text>
              <View style={styles.bodyPartRow}>
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: builderBodyPart === null }} onPress={() => { setBuilderBodyPart(null); setBuilderError(''); }} style={[styles.bodyPartChip, builderBodyPart === null && styles.selectedBodyPartChip]}><Text style={[styles.bodyPartText, builderBodyPart === null && styles.selectedBodyPartText]}>おまかせ</Text></Pressable>
                {selectableBodyParts.map((bodyPart) => <Pressable accessibilityRole="radio" accessibilityState={{ checked: builderBodyPart === bodyPart }} key={bodyPart} onPress={() => { setBuilderBodyPart(bodyPart); setBuilderError(''); }} style={[styles.bodyPartChip, builderBodyPart === bodyPart && styles.selectedBodyPartChip]}><Text style={[styles.bodyPartText, builderBodyPart === bodyPart && styles.selectedBodyPartText]}>{bodyPart}</Text></Pressable>)}
              </View>
              {builderError ? <Text accessibilityRole="alert" style={styles.builderError}>{builderError}</Text> : null}
              <Pressable accessibilityState={{ busy: isGenerating, disabled: isGenerating }} disabled={isGenerating} onPress={() => void generateMenuOnHome()} style={[styles.builderButton, isGenerating && styles.disabledButton]}>{isGenerating ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.builderButtonText}>{displayedMenu ? 'メニューを再生成' : 'AIメニューを生成'}</Text>}</Pressable>
            </View>
          ) : null}

          {!isLoading && !error && homeData && !displayedMenu ? (
            <ScreenStateCard actionLabel="AIメニューを作成する" message="今日の調子と鍛えたい部位を入力して、メニューを作成しましょう。" onAction={openMenuBuilder} title="AIメニューはまだありません" type="empty" />
          ) : null}

          {!isLoading && !error && displayedMenu ? (
            <>
              <View style={styles.coachCard}><Text style={[styles.cardEyebrow, styles.coachEyebrow]}>AIコーチ</Text><Text style={styles.coachMessage}>{homeData?.aiMessage ?? displayedMenu.advice}</Text></View>
              <View style={styles.menuCard}>
                <View style={styles.menuHeading}><View style={styles.menuHeadingCopy}><Text style={styles.cardEyebrow}>今日のトレーニング</Text><Text style={styles.menuTitle}>今日のAIメニュー</Text></View><View style={styles.menuNumberBadge}><Text style={styles.menuNumber}>01</Text></View></View>
                <Text style={styles.targetLabel}>おすすめ部位</Text><Text style={styles.targetArea}>{displayedMenu.targetArea}</Text><Text style={styles.reason}>{displayedMenu.reason}</Text>
                <View style={styles.exerciseList}>
                  {displayedMenu.exercises.map((exercise, index) => (
                    <View key={`${exercise.exerciseId}-${index}`} style={[styles.exerciseRow, index === displayedMenu.exercises.length - 1 && styles.lastExercise]}>
                      <View style={styles.exerciseIndex}><Text style={styles.exerciseIndexText}>{String(index + 1).padStart(2, '0')}</Text></View><Text style={styles.exerciseName}>{exercise.name}</Text><Text style={styles.prescription}>{exercise.weightKg ? `${exercise.weightKg}kg・` : ''}{exercise.reps} × {exercise.setCount}セット</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={styles.statusRow}>
                <View style={styles.statusCard}><Text style={styles.statusLabel}>推奨時間</Text><Text style={styles.statusValue}>{displayedMenu.estimatedMinutes}<Text style={styles.statusUnit}> 分</Text></Text><Text style={styles.statusHint}>準備運動を含む</Text></View>
                <View style={styles.statusCard}><Text style={styles.statusLabel}>コンディション</Text><Text style={styles.conditionValue}>{getConditionLabel(conditionScore, homeData?.condition?.label ?? null)}</Text><View style={styles.conditionTrack}><View style={[styles.conditionBar, { width: `${Math.max(0, Math.min(10, conditionScore ?? 0)) * 10}%` }]} /></View></View>
              </View>
              <Pressable onPress={startTraining} style={styles.startButton}><View><Text style={styles.startText}>トレーニングを開始</Text></View><Text style={styles.startArrow}>→</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: isGenerating }} disabled={isGenerating} onPress={openMenuBuilder} style={styles.adjustButton}><Text style={styles.adjustButtonText}>部位・調子を変えてメニューを調整</Text></Pressable>
            </>
          ) : null}

          {isApiBypassEnabled && !isScreenshotMode && !isLoading && !error ? <Text style={styles.previewNote}>開発用プレビューデータを表示しています。</Text> : null}
        </ScrollView>
      </SafeAreaView>
      <BottomNavigation />
    </View>
  );
}

const styles = StyleSheet.create({
  coachEyebrow: { color: '#4644C9' },
  fivePointRow: { flexDirection: 'row', gap: 6, marginTop: 10, marginBottom: 10 },
  fivePointButton: { flex: 1, width: undefined, height: undefined, minHeight: 48 },
  screen: { flex: 1, backgroundColor: '#F2F2F7' }, safeArea: { flex: 1 }, content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, brand: { color: '#000000', fontSize: 32, lineHeight: 40, fontWeight: '800' }, brandAccent: { color: '#0A7EA4' }, date: { marginTop: 2, color: '#6C6C70', fontSize: 13, fontWeight: '700' },
  goalPill: { maxWidth: '48%', paddingHorizontal: 13, paddingVertical: 9, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 22, backgroundColor: '#FFFFFF' }, goalLabel: { color: '#6C6C70', fontSize: 11, fontWeight: '700' }, goalValue: { marginTop: 2, color: '#000000', fontSize: 13, fontWeight: '700' },
  noticeCard: { marginTop: 17, padding: 16, borderWidth: 1, borderColor: '#A9D6E5', borderRadius: 16, backgroundColor: '#FFFFFF' }, noticeTitle: { color: '#0A7EA4', fontSize: 16, fontWeight: '700' }, noticeText: { marginTop: 6, color: '#6C6C70', fontSize: 12, lineHeight: 16 }, outlineButton: { alignItems: 'center', marginTop: 13, padding: 12, borderWidth: 1, borderColor: '#0A7EA4', borderRadius: 12 }, outlineButtonText: { color: '#0A7EA4', fontSize: 13, fontWeight: '700' },
  bodyPartCard: { marginTop: 17, padding: 15, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 16, backgroundColor: '#FFFFFF' }, bodyPartHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, bodyPartTitle: { color: '#000000', fontSize: 15, fontWeight: '700' }, bodyPartHint: { color: '#6C6C70', fontSize: 11, fontWeight: '600' }, bodyPartRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 }, bodyPartChip: { minWidth: 49, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 16, backgroundColor: '#F2F2F7' }, selectedBodyPartChip: { borderColor: '#0A7EA4', backgroundColor: '#0A7EA4' }, bodyPartText: { color: '#6C6C70', fontSize: 12, fontWeight: '600' }, selectedBodyPartText: { color: '#FFFFFF' }, bodyPartNote: { marginTop: 9, color: '#6C6C70', fontSize: 11 },
  builderCard: { marginTop: 14, padding: 16, borderWidth: 1, borderColor: '#A9D6E5', borderRadius: 17, backgroundColor: '#FFFFFF' }, builderHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, builderTitle: { color: '#000000', fontSize: 20, fontWeight: '800' }, builderClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, builderCloseText: { color: '#6C6C70', fontSize: 25 }, builderLabel: { marginTop: 18, color: '#3A3A3C', fontSize: 13, fontWeight: '700' }, builderOptional: { color: '#0A7EA4', fontSize: 11 }, ratingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 }, ratingButton: { width: 35, height: 35, alignItems: 'center', justifyContent: 'center', borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 10, backgroundColor: '#F2F2F7' }, selectedRatingButton: { borderColor: '#0A7EA4', backgroundColor: '#0A7EA4' }, ratingText: { color: '#6C6C70', fontSize: 13, fontWeight: '700' }, selectedRatingText: { color: '#FFFFFF' }, builderError: { marginTop: 12, color: '#D70015', fontSize: 13, lineHeight: 17 }, builderButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 15, borderRadius: 14, backgroundColor: '#0A7EA4' }, builderButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' }, disabledButton: { opacity: 0.5 },
  coachCard: { marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: '#FFFFFF' }, cardEyebrow: { color: '#C2370F', fontSize: 15, fontWeight: '700' }, coachMessage: { marginTop: 9, color: '#000000', fontSize: 16, fontWeight: '600', lineHeight: 25 },
  menuCard: { marginTop: 14, padding: 16, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 14, backgroundColor: '#FFFFFF' }, menuHeading: { flexDirection: 'row', justifyContent: 'space-between' }, menuHeadingCopy: { flex: 1 }, menuTitle: { marginTop: 4, color: '#000000', fontSize: 24, lineHeight: 31, fontWeight: '800' }, menuNumberBadge: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: '#0A7EA4' }, menuNumber: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' }, targetLabel: { marginTop: 22, color: '#6C6C70', fontSize: 12, fontWeight: '600' }, targetArea: { marginTop: 4, color: '#000000', fontSize: 20, fontWeight: '700' }, reason: { marginTop: 8, color: '#6C6C70', fontSize: 14, lineHeight: 19 },
  exerciseList: { marginTop: 18, borderTopWidth: 1, borderTopColor: '#E5E5EA' }, exerciseRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E5E5EA' }, lastExercise: { borderBottomWidth: 0 }, exerciseIndex: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#FFEDE8' }, exerciseIndexText: { color: '#C2370F', fontSize: 13, fontWeight: '700' }, exerciseName: { flex: 1, marginLeft: 10, color: '#000000', fontSize: 14, fontWeight: '600' }, prescription: { maxWidth: '43%', color: '#6C6C70', fontSize: 11, fontWeight: '700', textAlign: 'right' },
  statusRow: { flexDirection: 'row', gap: 11, marginTop: 14 }, statusCard: { flex: 1, minHeight: 112, padding: 14, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 14, backgroundColor: '#FFFFFF' }, statusLabel: { color: '#6C6C70', fontSize: 12, fontWeight: '600' }, statusValue: { marginTop: 10, color: '#000000', fontSize: 25, fontWeight: '700' }, statusUnit: { color: '#6C6C70', fontSize: 13 }, statusHint: { marginTop: 6, color: '#6C6C70', fontSize: 11 }, conditionValue: { marginTop: 10, color: '#0A7EA4', fontSize: 21, fontWeight: '700' }, conditionTrack: { height: 4, marginTop: 12, overflow: 'hidden', borderRadius: 2, backgroundColor: '#E5E5EA' }, conditionBar: { height: '100%', borderRadius: 2, backgroundColor: '#0A7EA4' },
  startButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#FFEDE8' }, startLabel: { color: '#E4F2F7', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 }, startText: { color: '#C2370F', fontSize: 17, fontWeight: '700' }, startArrow: { color: '#C2370F', fontSize: 20, fontWeight: '700' }, adjustButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 10, borderWidth: 1, borderColor: '#0A7EA4', borderRadius: 14 }, adjustButtonText: { color: '#0A7EA4', fontSize: 13, fontWeight: '700' }, previewNote: { marginTop: 13, color: '#6C6C70', fontSize: 11, textAlign: 'center' },
});
