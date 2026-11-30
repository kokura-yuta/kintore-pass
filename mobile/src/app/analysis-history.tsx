import {
  useFocusEffect,
  useRouter,
} from 'expo-router';
import {
  useCallback,
  useState,
} from 'react';
import { ScrollView, StyleSheet, Text, View,  } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenStateCard } from '@/components/ScreenStateCard';
import { useAccountReadiness } from '@/contexts/AccountReadinessContext';
import { useVerifiedPlan } from '@/contexts/PlanAccessContext';
import { averageBodyScore100, remainingBodyAnalyses } from '@/lib/bodyAnalysisPresentation';

import {
  type BodyAnalysisHistoryItem,
} from '@/lib/bodyAnalyses';

// 部位別スコアの平均を小数1桁で計算する
function getAverageScore(
  analysis: BodyAnalysisHistoryItem | null,
) {
  const scores =
    analysis?.areas
      .map((area) => area.score)
      .filter(
        (score): score is number =>
          score !== null,
      ) ?? [];

  if (scores.length === 0) return null;

  return Number(
    (
      scores.reduce(
        (total, score) => total + score,
        0,
      ) / scores.length
    ).toFixed(1),
  );
}

// ISO形式の日時を画面表示用の日本語日付へ変換する
function formatAnalysisDate(
  analyzedAt: string | null,
) {
  if (!analyzedAt) return '日時不明';

  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(analyzedAt));
}

export default function AnalysisHistoryScreen() {
  const router = useRouter();
  const { data: plan, error: planError } = useVerifiedPlan();
  const { analyses: snapshot, analysisError, refreshAnalyses } = useAccountReadiness();
  const analyses = snapshot ?? [];
  const [selectedId, setSelectedId] =
    useState<string | null>(null);
  const status = snapshot !== null ? 'ready' : analysisError ? 'error' : 'loading';
  const errorMessage = analysisError;

  // 本人の身体分析履歴をバックエンド経由でNeonから取得する
  const loadHistory = refreshAnalyses;

  // 分析画面から戻った場合も最新履歴へ更新する
  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
  );

  const selected =
    analyses.find(
      (analysis) =>
        analysis.id === selectedId,
    ) ?? analyses[0] ?? null;
  const latestAverageScore =
    averageBodyScore100(analyses[0] ?? null);
  const remaining = analysisError || planError ? null : remainingBodyAnalyses(plan, snapshot);
  const oldestAnalysisId =
    analyses.at(-1)?.id ?? null;

  return (
    <View style={styles.screen}>
      <SafeAreaView
        edges={['top', 'bottom']}
        style={styles.safeArea}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityLabel="マイページへ戻る"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Text style={styles.backText}>‹</Text>
            </Pressable>
            <View>
              <Text style={styles.eyebrow}>
                BODY ANALYSIS
              </Text>
              <Text style={styles.title}>
                分析履歴
              </Text>
            </View>
          </View>

          {status === 'loading' ? (
            <ScreenStateCard
              message="保存済みの分析結果を確認しています。"
              title="分析履歴を読み込み中"
              type="loading"
            />
          ) : null}

          {status === 'error' ? (
            <ScreenStateCard
              actionLabel="もう一度試す"
              message={errorMessage}
              onAction={() => void loadHistory()}
              title="分析履歴を読み込めませんでした"
              type="error"
            />
          ) : null}

          {status === 'ready' ? (
            <>
              <View style={styles.summaryRow}>
                <SummaryCard
                  label="分析回数"
                  unit="回"
                  value={String(analyses.length)}
                />
                <SummaryCard
                  accent
                  label="最新平均"
                  unit="/100点"
                  value={
                    latestAverageScore === null
                      ? '—'
                      : String(latestAverageScore)
                  }
                />
              </View>

              <View style={styles.summaryRow}>
                <SummaryCard accent label={plan?.accessLevel === 'trial' ? '残り利用回数（無料体験中）' : '残り利用回数（今月）'}
                  unit={remaining === null ? '' : '回'} value={remaining === null ? '—' : String(remaining)} />
              </View>
              <Text style={styles.privacyNote}>{remaining === null
                ? analysisError || planError ? '残り回数を確認できませんでした。' : '残り回数を確認中…'
                : plan?.accessLevel === 'free' ? '身体分析はPremium・無料体験の対象機能です。'
                : plan?.accessLevel === 'trial' ? '無料体験期間中の利用可能回数です。' : '日本時間の毎月1日に利用回数が更新されます。'}</Text>

              <Text style={styles.sectionTitle}>
                分析一覧
              </Text>

              {analyses.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.timelineScroll}
                >
                  <View style={styles.timeline}>
                    {analyses.map((analysis) => {
                      const isSelected =
                        selected?.id === analysis.id;
                      const isInitial =
                        analysis.id ===
                        oldestAnalysisId;

                      return (
                        <Pressable
                          key={analysis.id}
                          onPress={() =>
                            setSelectedId(
                              analysis.id,
                            )
                          }
                          style={[
                            styles.timelineItem,
                            isSelected &&
                              styles.selectedTimelineItem,
                          ]}
                        >
                          <Text
                            style={[
                              styles.timelineType,
                              isSelected &&
                                styles.selectedTimelineText,
                            ]}
                          >
                            {isInitial
                              ? '初回'
                              : '定期'}
                          </Text>
                          <Text
                            style={[
                              styles.timelineDate,
                              isSelected &&
                                styles.selectedTimelineText,
                            ]}
                          >
                            {formatAnalysisDate(
                              analysis.analyzedAt,
                            )}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              ) : null}

              {selected ? (
                <AnalysisDetail
                  isInitial={
                    selected.id === oldestAnalysisId
                  }
                  item={selected}
                />
              ) : (
                <ScreenStateCard
                  compact
                  message="正面・横・背面の写真を使って、最初の分析結果を作成しましょう。"
                  title="分析履歴はまだありません"
                  type="empty"
                />
              )}

              <Pressable
                onPress={() =>
                  router.push('/body-analysis')
                }
                style={styles.analysisButton}
              >
                <View>
                  <Text style={styles.buttonEyebrow}>
                    NEW ANALYSIS
                  </Text>
                  <Text style={styles.buttonText}>
                    新しく身体を分析する
                  </Text>
                </View>
                <Text style={styles.buttonArrow}>›</Text>
              </Pressable>
              <Text style={styles.privacyNote}>
                分析結果はNeonへ保存されています。身体写真自体は現在保存していません。
              </Text>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function SummaryCard({
  accent,
  label,
  unit,
  value,
}: {
  accent?: boolean;
  label: string;
  unit: string;
  value: string;
}) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>
        {label}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          accent && styles.accentValue,
        ]}
      >
        {value}
        <Text style={styles.summaryUnit}>
          {' '}{unit}
        </Text>
      </Text>
    </View>
  );
}

function AnalysisDetail({
  isInitial,
  item,
}: {
  isInitial: boolean;
  item: BodyAnalysisHistoryItem;
}) {
  const averageScore = getAverageScore(item);

  return (
    <View style={styles.detailCard}>
      <View style={styles.detailHeading}>
        <View>
          <Text style={styles.detailType}>
            {isInitial
              ? 'INITIAL ANALYSIS'
              : 'PERIODIC ANALYSIS'}
          </Text>
          <Text style={styles.detailDate}>
            {formatAnalysisDate(item.analyzedAt)}
          </Text>
        </View>
        <View style={styles.metricPill}>
          <Text style={styles.metricValue}>
            平均 {averageScore ?? '—'} / 10
          </Text>
        </View>
      </View>

      <Text style={styles.detailLabel}>
        AIによる分析
      </Text>
      <Text style={styles.summaryText}>
        {item.summary ?? '分析結果がありません。'}
      </Text>

      <Text style={styles.detailLabel}>
        理想体型との差
      </Text>
      <Text style={styles.bodyText}>
        {item.goalDifference ??
          '比較結果がありません。'}
      </Text>

      <Text style={styles.detailLabel}>
        部位別評価
      </Text>
      <View style={styles.areaList}>
        {item.areas.map((area) => (
          <View
            key={area.id}
            style={styles.areaCard}
          >
            <View style={styles.areaHeading}>
              <Text style={styles.areaName}>
                {area.bodyPart}
              </Text>
              <Text style={styles.areaScore}>
                {area.score ?? '—'}/10
              </Text>
            </View>
            <Text style={styles.bodyText}>
              {area.observation ??
                '評価内容がありません。'}
            </Text>
            <Text style={styles.recommendationText}>
              おすすめ：
              {area.recommendation ?? '—'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F2F7' },
  safeArea: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', marginRight: 10, borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 13 },
  backText: { color: '#000000', fontSize: 30, lineHeight: 32 },
  eyebrow: { color: '#0A7EA4', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { marginTop: 3, color: '#000000', fontSize: 27, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  summaryCard: { flex: 1, padding: 15, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 16, backgroundColor: '#FFFFFF' },
  summaryLabel: { color: '#6C6C70', fontSize: 11, fontWeight: '600' },
  summaryValue: { marginTop: 8, color: '#000000', fontSize: 23, fontWeight: '700' },
  accentValue: { color: '#0A7EA4' },
  summaryUnit: { color: '#6C6C70', fontSize: 12 },
  sectionTitle: { marginTop: 23, color: '#000000', fontSize: 15, fontWeight: '700' },
  timelineScroll: { marginHorizontal: -18, marginTop: 11 },
  timeline: { flexDirection: 'row', gap: 8, paddingHorizontal: 18 },
  timelineItem: { minWidth: 112, paddingHorizontal: 13, paddingVertical: 12, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 13, backgroundColor: '#FFFFFF' },
  selectedTimelineItem: { borderColor: '#0A7EA4', backgroundColor: '#0A7EA4' },
  timelineType: { color: '#6C6C70', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  timelineDate: { marginTop: 4, color: '#3A3A3C', fontSize: 12, fontWeight: '700' },
  selectedTimelineText: { color: '#FFFFFF' },
  detailCard: { marginTop: 13, padding: 17, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 18, backgroundColor: '#FFFFFF' },
  detailHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailType: { color: '#0A7EA4', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  detailDate: { marginTop: 5, color: '#000000', fontSize: 16, fontWeight: '700' },
  metricPill: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: '#F2F2F7' },
  metricValue: { color: '#3A3A3C', fontSize: 11, fontWeight: '700' },
  detailLabel: { marginTop: 20, color: '#6C6C70', fontSize: 11, fontWeight: '700' },
  summaryText: { marginTop: 7, color: '#000000', fontSize: 15, fontWeight: '700', lineHeight: 21 },
  bodyText: { marginTop: 7, color: '#6C6C70', fontSize: 12, lineHeight: 17 },
  areaList: { gap: 9, marginTop: 9 },
  areaCard: { padding: 13, borderRadius: 13, backgroundColor: '#F2F2F7' },
  areaHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  areaName: { color: '#000000', fontSize: 14, fontWeight: '700' },
  areaScore: { color: '#0A7EA4', fontSize: 13, fontWeight: '700' },
  recommendationText: { marginTop: 8, color: '#0A7EA4', fontSize: 11, lineHeight: 15 },
  analysisButton: { minHeight: 63, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingHorizontal: 17, borderRadius: 15, backgroundColor: '#0A7EA4' },
  buttonEyebrow: { color: '#A9D6E5', fontSize: 11, fontWeight: '700', letterSpacing: 1.1 },
  buttonText: { marginTop: 4, color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  buttonArrow: { color: '#FFFFFF', fontSize: 27 },
  privacyNote: { marginTop: 13, color: '#6C6C70', fontSize: 11, lineHeight: 15, textAlign: 'center' },
});
