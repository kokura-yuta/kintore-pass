import { useAuth } from '@clerk/expo';
import { PremiumScreen } from '@/components/PremiumScreen';
import * as Crypto from 'expo-crypto';
import { Redirect, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import Markdown from 'react-native-markdown-display';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View,  } from 'react-native';
import { Pressable } from '@/components/FeedbackPressable';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type ChatMessage, useChatHistory } from '@/contexts/ChatHistoryContext';
import { deleteChatConversation, fetchChatHistory, sendChatMessage } from '@/lib/chatApi';
import { ApiError, isApiBypassEnabled } from '@/lib/api';

// API料金と入力負荷を抑えるため、1回の質問は500文字までにする
const MAX_MESSAGE_LENGTH = 500;

function toTimestamp(value: string) {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? Date.now() : timestamp;
}

export default function ChatScreen() {
  return <PremiumScreen title="AI"><ChatContent /></PremiumScreen>;
}

function ChatContent() {
  const router = useRouter();
  const { getToken, isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: false });
  const {
    conversations, createConversation, deleteConversation, addMessage,
    setServerConversationId, replaceConversations, setConversationMessages,
  } = useChatHistory();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(!isApiBypassEnabled && conversations.length === 0);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [deletingConversationId, setDeletingConversationId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [premiumRequired, setPremiumRequired] = useState(false);
  const [failedMessage, setFailedMessage] = useState('');
  const [historyReloadKey, setHistoryReloadKey] = useState(0);
  const [messageRevision, setMessageRevision] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const hasFocused = useRef(false);
  const scrollPending = useRef(true);
  const lastMenuPress = useRef(0);
  const getTokenRef = useRef(getToken);
  const loadedMessageConversationIds = useRef(new Set<string>());
  const messageRequestId = useRef(0);
  const mutationEpoch = useRef(0);
  const pendingSendRequestId = useRef<string | null>(null);
  const resolvedActiveId = activeId ?? conversations[0]?.id ?? null;
  const activeConversation = conversations.find((chat) => chat.id === resolvedActiveId) ?? null;
  const lastMessageId = activeConversation?.messages.at(-1)?.id;
  useFocusEffect(useCallback(() => {
    if (hasFocused.current) setHistoryReloadKey(value => value + 1);
    hasFocused.current = true;
  }, []));
  useEffect(() => {
    scrollPending.current = true;
    // Never animate loaded history across the screen or scroll on tab re-layout.
    const frame = requestAnimationFrame(() => {
      if (scrollPending.current) { scrollRef.current?.scrollToEnd({ animated: false }); scrollPending.current = false; }
    });
    return () => cancelAnimationFrame(frame);
  }, [resolvedActiveId, lastMessageId]);
  const isTooLong = input.length > MAX_MESSAGE_LENGTH;
  const canSend = Boolean(input.trim()) && !isTooLong && !isSending;

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    if (isApiBypassEnabled) return;
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;

    const epoch = mutationEpoch.current;

    async function loadConversationList() {
      setIsLoadingHistory(true);
      setError('');
      try {
        const token = await getTokenRef.current();
        if (!token) throw new Error('ログインを確認できませんでした。');
        const response = await fetchChatHistory(token);
        if (cancelled || epoch !== mutationEpoch.current) return;
        const loadedConversations = response.conversations.map((conversation) => ({
          id: conversation.id,
          serverConversationId: conversation.id,
          title: conversation.title,
          messages: [],
          updatedAt: toTimestamp(conversation.updatedAt),
        }));
        loadedMessageConversationIds.current.clear();
        setMessageRevision(value => value + 1);
        replaceConversations(loadedConversations);
        setActiveId((current) => loadedConversations.some((conversation) => conversation.id === current)
          ? current
          : loadedConversations[0]?.id ?? null);
      } catch (historyError) {
        if (!cancelled && epoch === mutationEpoch.current) setError(historyError instanceof Error ? historyError.message : 'チャット履歴を取得できませんでした。');
      } finally {
        if (!cancelled) setIsLoadingHistory(false);
      }
    }

    void loadConversationList();
    return () => { cancelled = true; };
  }, [historyReloadKey, isLoaded, isSignedIn, replaceConversations]);

  useEffect(() => {
    if (isApiBypassEnabled) return;
    if (!messageRevision) return;
    const localConversationId = activeConversation?.id ?? null;
    const serverConversationId = activeConversation?.serverConversationId ?? null;
    if (!isLoaded || !isSignedIn || !localConversationId || !serverConversationId) return;
    if (loadedMessageConversationIds.current.has(serverConversationId)) return;

    const selectedLocalConversationId: string = localConversationId;
    const selectedServerConversationId: string = serverConversationId;
    loadedMessageConversationIds.current.add(selectedServerConversationId);
    const currentRequestId = messageRequestId.current + 1;
    messageRequestId.current = currentRequestId;
    let cancelled = false;

    const epoch = mutationEpoch.current;

    async function loadMessages() {
      setIsLoadingMessages(true);
      setError('');
      try {
        const token = await getTokenRef.current();
        if (!token) throw new Error('ログインを確認できませんでした。');
        const response = await fetchChatHistory(token, selectedServerConversationId);
        if (cancelled || epoch !== mutationEpoch.current) return;
        setConversationMessages(selectedLocalConversationId, response.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: toTimestamp(message.createdAt),
        })));
      } catch (messageError) {
        loadedMessageConversationIds.current.delete(selectedServerConversationId);
        if (!cancelled && epoch === mutationEpoch.current) setError(messageError instanceof Error ? messageError.message : '過去のメッセージを取得できませんでした。');
      } finally {
        if (messageRequestId.current === currentRequestId) setIsLoadingMessages(false);
      }
    }

    void loadMessages();
    return () => { cancelled = true; };
  }, [
    activeConversation?.id,
    activeConversation?.serverConversationId, isLoaded, isSignedIn, setConversationMessages, messageRevision,
  ]);

  function startNewChat() {
    mutationEpoch.current += 1;
    setIsLoadingHistory(false);
    setIsLoadingMessages(false);
    const id = createConversation();
    setActiveId(id);
    setDrawerVisible(false);
    setError('');
    setPremiumRequired(false);
    setFailedMessage('');
  }

  async function submitMessage(content: string, appendUserMessage: boolean) {
    const cleanContent = content.trim();
    if (
      !cleanContent ||
      cleanContent.length > MAX_MESSAGE_LENGTH ||
      isSending ||
      pendingSendRequestId.current
    ) return;

    // 1回の送信を識別するUUIDを作り、二重実行を同期的に止める
    const requestId = Crypto.randomUUID();
    pendingSendRequestId.current = requestId;
    mutationEpoch.current += 1;
    setIsLoadingMessages(false);
    setIsLoadingHistory(false);

    let localConversationId = resolvedActiveId;
    let serverConversationId = activeConversation?.serverConversationId ?? null;
    if (!localConversationId) {
      localConversationId = createConversation();
      serverConversationId = null;
      setActiveId(localConversationId);
    }
    if (appendUserMessage) {
      addMessage(localConversationId, {
        id: `user-${Date.now()}`, role: 'user', content: cleanContent, createdAt: Date.now(),
      });
      setInput('');
    }
    setError('');
    setPremiumRequired(false);
    setFailedMessage('');
    setIsSending(true);

    try {
      if (isApiBypassEnabled) {
        addMessage(localConversationId, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: '## 開発用AI回答\n\nメッセージを受け取りました。\n\n- Markdown表示\n- 複数行表示\n- チャット操作\n\nをAPIなしで確認できます。',
          createdAt: Date.now(),
        });
        return;
      }
      const token = await getTokenRef.current();
      if (!token) throw new Error('ログインを確認できませんでした。');
      const response = await sendChatMessage(
        token,
        cleanContent,
        requestId,
        serverConversationId,
      );
      setServerConversationId(localConversationId, response.conversationId);
      addMessage(localConversationId, {
        id: `assistant-${Date.now()}`, role: 'assistant', content: response.reply, createdAt: Date.now(),
      });
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'AIからの返信を取得できませんでした。');
      const requiresPremium = sendError instanceof ApiError && sendError.status === 402;
      setPremiumRequired(requiresPremium);
      setFailedMessage(requiresPremium ? '' : cleanContent);
    } finally {
      pendingSendRequestId.current = null;
      setIsSending(false);
    }
  }

  async function removeChat(id: string) {
    if (deletingConversationId) return;
    const conversation = conversations.find((chat) => chat.id === id) ?? null;
    if (!conversation) return;
    mutationEpoch.current += 1;
    setError('');
    if (!conversation.serverConversationId) {
      deleteConversation(id);
      if (resolvedActiveId === id) setActiveId(null);
      return;
    }

    setDeletingConversationId(id);
    try {
      if (isApiBypassEnabled) {
        deleteConversation(id);
        if (resolvedActiveId === id) setActiveId(null);
        return;
      }
      const token = await getTokenRef.current();
      if (!token) throw new Error('ログインを確認できませんでした。');
      await deleteChatConversation(token, conversation.serverConversationId);
      loadedMessageConversationIds.current.delete(conversation.serverConversationId);
      deleteConversation(id);
      if (resolvedActiveId === id) setActiveId(null);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'チャットを削除できませんでした。');
    } finally {
      setDeletingConversationId(null);
    }
  }

  function confirmRemoveChat(id: string, title: string) {
    const message = `「${title}」を削除します。この操作は取り消せません。`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm(message)) void removeChat(id);
      return;
    }
    Alert.alert('チャットを削除しますか？', message, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: () => void removeChat(id) },
    ]);
  }

  if (isLoaded && !isSignedIn && !isApiBypassEnabled) return <Redirect href="/sign-in" />;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
          style={styles.safeArea}
        >
          <View style={styles.header}>
            <Pressable accessibilityLabel="チャット履歴を開く" onPress={() => setDrawerVisible(true)} style={styles.menuButton}><Text style={styles.menuIcon}>☰</Text></Pressable>
            <View style={styles.headerCopy}><Text style={styles.eyebrow}>AIコーチ</Text><Text numberOfLines={1} style={styles.title}>{activeConversation?.title ?? 'AI'}</Text></View>
            <Pressable accessibilityLabel="新しいチャット" disabled={isSending} onPress={startNewChat} style={styles.newButton}><Text style={styles.newButtonText}>＋</Text></Pressable>
          </View>

          <Pressable accessibilityRole="button" disabled={isSending} onPress={() => {
            const now = Date.now();
            if (now - lastMenuPress.current < 800) return;
            lastMenuPress.current = now;
            router.push('/home?create=1');
          }} style={styles.menuEntry}>
            <View style={styles.menuEntryCopy}><Text style={styles.menuEntryTitle}>AIにメニューを作成してもらう</Text><Text style={styles.menuEntryNote}>今日の調子と部位に合わせて提案</Text></View>
            <Text style={styles.menuEntryArrow}>›</Text>
          </Pressable>
          <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.messages} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" onContentSizeChange={() => { if (scrollPending.current) { scrollRef.current?.scrollToEnd({ animated: false }); scrollPending.current = false; } }} ref={scrollRef} showsVerticalScrollIndicator={false}>
            {(isLoadingHistory || isLoadingMessages) && !activeConversation?.messages.length ? <StatusPanel label="保存済みのチャットを読み込んでいます…" />
              : !activeConversation?.messages.length ? <Welcome onSelectSuggestion={setInput} />
                : activeConversation.messages.map((message) => <MessageBubble key={message.id} message={message} />)}
            {(isLoadingHistory || isLoadingMessages) && !!activeConversation?.messages.length ? <Text style={styles.thinkingText}>最新の履歴を確認中…</Text> : null}
            {isSending ? <View style={[styles.bubbleRow, styles.assistantRow]}><View style={styles.assistantBubbleLoading}><ActivityIndicator color="#0A7EA4" size="small" /><Text style={styles.thinkingText}>回答を生成しています…</Text></View></View> : null}
          </ScrollView>

          {error ? <View style={styles.errorRow}><Text style={styles.errorText}>{error}</Text>{premiumRequired ? <Pressable onPress={() => router.push('/subscription')} style={styles.retrySmall}><Text style={styles.retrySmallText}>Premiumを見る</Text></Pressable> : failedMessage ? <Pressable disabled={isSending} onPress={() => void submitMessage(failedMessage, false)} style={styles.retrySmall}><Text style={styles.retrySmallText}>再送する</Text></Pressable> : <Pressable disabled={isLoadingHistory} onPress={() => setHistoryReloadKey((value) => value + 1)} style={styles.retrySmall}><Text style={styles.retrySmallText}>再読み込み</Text></Pressable>}</View> : null}
          <View style={styles.inputArea}>
            <View style={styles.inputWrap}>
              <TextInput accessibilityLabel="AIコーチへの質問" accessibilityState={{ disabled: isSending }} editable={!isSending} multiline onChangeText={(value) => { setInput(value); setError(''); setFailedMessage(''); }} placeholder="筋トレについて相談する" placeholderTextColor="#6C6C70" style={[styles.input, isTooLong && styles.inputError]} textAlignVertical="top" value={input} />
              <Text style={[styles.characterCount, isTooLong && styles.countError]}>{input.length}/{MAX_MESSAGE_LENGTH}</Text>
            </View>
            <Pressable accessibilityLabel="メッセージを送信" accessibilityState={{ disabled: !canSend, busy: isSending }} disabled={!canSend} onPress={() => void submitMessage(input, true)} style={[styles.sendButton, !canSend && styles.disabledSend]}>{isSending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendText}>↑</Text>}</Pressable>
          </View>
          {isTooLong ? <Text style={styles.lengthError}>500文字以内で入力してください。</Text> : null}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal animationType="slide" onRequestClose={() => setDrawerVisible(false)} transparent visible={drawerVisible}>
        <View style={styles.modalBackdrop}><Pressable accessibilityLabel="履歴メニューを閉じる" onPress={() => setDrawerVisible(false)} style={styles.modalDismiss} /><SafeAreaView edges={['top', 'bottom']} style={styles.drawer}>
          <View style={styles.drawerHeader}><Text style={styles.drawerTitle}>チャット履歴</Text><Pressable accessibilityLabel="閉じる" onPress={() => setDrawerVisible(false)} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable></View>
          <Pressable disabled={isSending || Boolean(deletingConversationId)} onPress={startNewChat} style={styles.drawerNewButton}><Text style={styles.drawerNewText}>＋ 新しいチャット</Text></Pressable>
          <ScrollView contentContainerStyle={styles.chatList}>
            {isLoadingHistory && !conversations.length ? <StatusPanel label="履歴を読み込んでいます…" />
              : conversations.length === 0 ? <Text style={styles.emptyHistory}>保存済みのチャットはありません。新しい相談を始めてみましょう。</Text>
                : conversations.map((chat) => <View key={chat.id} style={[styles.chatRow, resolvedActiveId === chat.id && styles.activeChatRow]}><Pressable disabled={Boolean(deletingConversationId)} onPress={() => { setActiveId(chat.id); setDrawerVisible(false); setError(''); }} style={styles.chatSelect}><Text numberOfLines={1} style={styles.chatTitle}>{chat.title}</Text><Text style={styles.chatMeta}>{chat.serverConversationId ? (chat.messages.length ? `${chat.messages.length}メッセージ` : '保存済み') : '新しいチャット'}</Text></Pressable><Pressable accessibilityLabel={`${chat.title}を削除`} disabled={Boolean(deletingConversationId)} onPress={() => confirmRemoveChat(chat.id, chat.title)} style={styles.deleteButton}>{deletingConversationId === chat.id ? <ActivityIndicator color="#D70015" size="small" /> : <Text style={styles.deleteText}>削除</Text>}</Pressable></View>)}
          </ScrollView>
          <Text style={styles.drawerNote}>Neonに保存された本人のチャット履歴を表示しています。</Text>
        </SafeAreaView></View>
      </Modal>
    </View>
  );
}

function Welcome({ onSelectSuggestion }: { onSelectSuggestion: (value: string) => void }) {
  return <View style={styles.welcome}><View style={styles.aiMark}><Text style={styles.aiMarkText}>AI</Text></View><Text style={styles.welcomeTitle}>筋トレについて相談してください</Text><Text style={styles.welcomeText}>あなたの目標・身体情報・トレーニング履歴を参考に回答します。</Text><View style={styles.suggestions}>{['最近、胸の重量が伸びない', '疲れている日は休んでもいい？', '今日のメニューについて教えて'].map((suggestion) => <Pressable key={suggestion} onPress={() => onSelectSuggestion(suggestion)} style={styles.suggestion}><Text style={styles.suggestionText}>{suggestion}</Text></Pressable>)}</View></View>;
}

function StatusPanel({ label }: { label: string }) {
  return <View style={styles.statusPanel}><ActivityIndicator color="#0A7EA4" size="small" /><Text style={styles.statusText}>{label}</Text></View>;
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  return <View style={[styles.bubbleRow, isUser ? styles.userRow : styles.assistantRow]}>{!isUser ? <View style={styles.smallAiMark}><Text style={styles.smallAiText}>AI</Text></View> : null}<View style={isUser ? styles.userBubble : styles.assistantBubble}>{isUser ? <Text style={styles.userMessageText}>{message.content}</Text> : <Markdown mergeStyle style={markdownStyles}>{message.content}</Markdown>}</View></View>;
}

const markdownStyles = StyleSheet.create({
  body: { width: '100%', maxWidth: '100%', color: '#000000', fontSize: 15, lineHeight: 22, flexShrink: 1 }, text: { color: '#000000', flexShrink: 1 }, paragraph: { marginTop: 0, marginBottom: 10, flexShrink: 1 },
  heading1: { color: '#000000', fontSize: 20, lineHeight: 27, fontWeight: '800', marginTop: 8, marginBottom: 10 }, heading2: { color: '#000000', fontSize: 18, lineHeight: 25, fontWeight: '800', marginTop: 8, marginBottom: 8 }, heading3: { color: '#000000', fontSize: 16, lineHeight: 23, fontWeight: '700', marginTop: 6, marginBottom: 7 }, heading4: { color: '#0A7EA4', fontSize: 16, lineHeight: 21, fontWeight: '700' }, heading5: { color: '#0A7EA4', fontSize: 15, lineHeight: 20, fontWeight: '700' }, heading6: { color: '#0A7EA4', fontSize: 14, lineHeight: 19, fontWeight: '700' },
  strong: { color: '#000000', fontWeight: '800' }, bullet_list: { marginTop: 2, marginBottom: 10 }, ordered_list: { marginTop: 2, marginBottom: 10 }, list_item: { marginBottom: 5, flexShrink: 1 }, bullet_list_icon: { color: '#0A7EA4', marginRight: 8 }, bullet_list_content: { flex: 1 }, ordered_list_icon: { color: '#0A7EA4', marginRight: 8 }, ordered_list_content: { flex: 1 },
  table: { width: '100%', maxWidth: '100%', marginVertical: 10, borderWidth: 1, borderColor: '#A9D6E5', overflow: 'hidden' }, thead: { backgroundColor: '#E4F2F7' }, th: { flex: 1, minWidth: 0, padding: 6, color: '#0A7EA4', borderColor: '#A9D6E5', fontSize: 13 }, tr: { width: '100%', flexDirection: 'row', borderBottomWidth: 1, borderColor: '#A9D6E5' }, td: { flex: 1, minWidth: 0, flexShrink: 1, padding: 6, color: '#000000', borderColor: '#A9D6E5', fontSize: 13 },
  code_inline: { color: '#0A7EA4', backgroundColor: '#FFFFFF', borderColor: '#E5E5EA', borderWidth: 0, borderRadius: 4, paddingHorizontal: 5 }, fence: { maxWidth: '100%', color: '#000000', backgroundColor: '#FFFFFF', borderColor: '#E5E5EA', borderWidth: 1, borderRadius: 7, padding: 10, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13, lineHeight: 18 }, code_block: { maxWidth: '100%', color: '#000000', backgroundColor: '#FFFFFF', borderColor: '#E5E5EA', borderWidth: 1, borderRadius: 7, padding: 10, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13, lineHeight: 18 }, blockquote: { backgroundColor: '#FFFFFF', borderLeftColor: '#0A7EA4', borderLeftWidth: 3, paddingHorizontal: 10, paddingVertical: 6 }, link: { color: '#0A7EA4', textDecorationLine: 'underline' },
});

const styles = StyleSheet.create({
  menuEntry: { marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#A9D6E5', backgroundColor: '#F2F2F7', flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuEntryCopy: { flex: 1 },
  menuEntryTitle: { color: '#0A7EA4', fontSize: 16, fontWeight: '700' },
  menuEntryNote: { color: '#6C6C70', fontSize: 13, marginTop: 5 },
  menuEntryArrow: { color: '#0A7EA4', fontSize: 28 },
  screen: { flex: 1, backgroundColor: '#F2F2F7' }, safeArea: { flex: 1 }, header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(60, 60, 67, 0.29)', backgroundColor: '#F2F2F7' }, menuButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#FFFFFF' }, menuIcon: { color: '#000000', fontSize: 20 }, headerCopy: { flex: 1, minWidth: 0, marginHorizontal: 5 }, eyebrow: { color: '#4644C9', fontSize: 12, fontWeight: '700', textAlign: 'center' }, title: { marginTop: 1, color: '#000000', fontSize: 17, fontWeight: '700', textAlign: 'center' }, newButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#FFFFFF' }, newButtonText: { color: '#0A7EA4', fontSize: 20 },
  messages: { flexGrow: 1, paddingHorizontal: 14, paddingVertical: 17 }, welcome: { alignItems: 'center', paddingTop: 42 }, aiMark: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: '#5E5CE6' }, aiMarkText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' }, welcomeTitle: { marginTop: 17, color: '#000000', fontSize: 18, fontWeight: '700', textAlign: 'center' }, welcomeText: { marginTop: 8, maxWidth: 290, color: '#6C6C70', fontSize: 13, lineHeight: 18, textAlign: 'center' }, suggestions: { width: '100%', gap: 8, marginTop: 22 }, suggestion: { paddingHorizontal: 16, paddingVertical: 12, borderWidth: 0, borderColor: '#E5E5EA', borderRadius: 14, backgroundColor: '#FFFFFF' }, suggestionText: { color: '#0A7EA4', fontSize: 15, fontWeight: '600' }, statusPanel: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 12 }, statusText: { color: '#6C6C70', fontSize: 14 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 14, maxWidth: '100%' }, userRow: { justifyContent: 'flex-end', paddingLeft: 45 }, assistantRow: { justifyContent: 'flex-start', paddingRight: 18 }, smallAiMark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginRight: 8, borderRadius: 14, backgroundColor: '#5E5CE6' }, smallAiText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' }, userBubble: { maxWidth: '82%', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 20, borderBottomRightRadius: 6, backgroundColor: '#0A7EA4' }, assistantBubble: { flex: 1, minWidth: 0, maxWidth: '100%', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, borderTopLeftRadius: 6, backgroundColor: '#FFFFFF', overflow: 'hidden' }, assistantBubbleLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 17, backgroundColor: '#FFFFFF' }, userMessageText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', lineHeight: 20 }, thinkingText: { color: '#6C6C70', fontSize: 13 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#FDECEE' }, errorText: { flex: 1, color: '#D70015', fontSize: 13, lineHeight: 16 }, retrySmall: { paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: '#0A7EA4', borderRadius: 8 }, retrySmallText: { color: '#0A7EA4', fontSize: 12, fontWeight: '700' }, inputArea: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(60, 60, 67, 0.29)', backgroundColor: '#F2F2F7' }, inputWrap: { flex: 1 }, input: { maxHeight: 130, minHeight: 48, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(60, 60, 67, 0.29)', borderRadius: 20, backgroundColor: '#FFFFFF', color: '#000000', fontSize: 16, lineHeight: 21 }, inputError: { borderColor: '#D70015' }, characterCount: { position: 'absolute', right: 10, bottom: 5, color: '#6C6C70', fontSize: 11 }, countError: { color: '#D70015' }, sendButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#0A7EA4' }, disabledSend: { opacity: 0.35 }, sendText: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' }, lengthError: { paddingHorizontal: 14, paddingBottom: 7, color: '#D70015', backgroundColor: '#FFFFFF', fontSize: 12 },
  modalBackdrop: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.4)' }, modalDismiss: { flex: 1 }, drawer: { width: '88%', maxWidth: 380, backgroundColor: '#FFFFFF' }, drawerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E5E5EA' }, drawerTitle: { flex: 1, color: '#000000', fontSize: 20, fontWeight: '700' }, closeButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, closeText: { color: '#6C6C70', fontSize: 26 }, drawerNewButton: { minHeight: 48, margin: 12, padding: 13, borderWidth: 1, borderColor: '#0A7EA4', borderRadius: 13 }, drawerNewText: { color: '#0A7EA4', fontSize: 14, fontWeight: '700', textAlign: 'center' }, chatList: { flexGrow: 1, paddingHorizontal: 12, paddingBottom: 20 }, emptyHistory: { padding: 16, color: '#6C6C70', fontSize: 13, lineHeight: 18, textAlign: 'center' }, chatRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, borderRadius: 12, backgroundColor: '#FFFFFF' }, activeChatRow: { backgroundColor: '#E4F2F7' }, chatSelect: { flex: 1, minWidth: 0, padding: 12 }, chatTitle: { color: '#000000', fontSize: 14, fontWeight: '600' }, chatMeta: { marginTop: 4, color: '#6C6C70', fontSize: 11 }, deleteButton: { minWidth: 52, minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: 9 }, deleteText: { color: '#D70015', fontSize: 12, fontWeight: '600' }, drawerNote: { padding: 15, color: '#6C6C70', fontSize: 11, textAlign: 'center' },
});
