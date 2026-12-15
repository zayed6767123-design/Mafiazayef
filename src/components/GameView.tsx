import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FastForward,
  FileSearch,
  Gamepad2,
  History,
  IdCard,
  Lightbulb,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  Vote,
} from 'lucide-react';
import { useLang } from '../i18n.tsx';
import {
  ACCUSE_REASONS_IMPOSTER,
  ACCUSE_REASONS_MAFIA,
  IMPOSTER_ROLE_META,
  ROLE_META,
  type PrivateGameStatePayload,
  type RoomStatePayload,
} from '../types.ts';
import { getInitialsAvatar } from '../utils/sound.ts';

interface GameViewProps {
  room: RoomStatePayload;
  privateState: PrivateGameStatePayload;
  myUsername: string;
  timerSeconds: number;
  micActive: boolean;
  micLevel: number;
  needsAudioUnlock: boolean;
  showRoleModal: boolean;
  roleCardFlipped: boolean;
  spectatingDead: boolean;
  onFlipRoleCard: () => void;
  onCloseRoleModal: () => void;
  onOpenRoleModal: () => void;
  onToggleMic: () => void;
  onUnlockAudio: () => void;
  onReconnectVoice: () => void;
  onNightAction: (targetUsername: string) => void;
  onSubmitHint: (payload: { text?: string; viaVoice?: boolean }) => void;
  onGuessWord: (word: string) => void;
  onAccuse: (targetUsername: string, reason: string) => void;
  onSkipDay: () => void;
  onCastVote: (targetUsername: string) => void;
  onSendRoomChat: (text: string) => void;
  onOpenDM: () => void;
  onOpenMafiaChat: () => void;
  onSpectateGame: () => void;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

const EN_MAFIA_REASONS = [
  'Matches the forensic clue',
  'Voted against an innocent player',
  'Skipped voting suspiciously',
  'Weak or nervous defense',
  'Too quiet / distracting discussion',
  'Accusing others without reason',
];

const EN_IMPOSTER_REASONS = [
  'Hint is too vague',
  'Hint does not fit the word',
  'Hesitating or copying others',
  'Trying to change the topic',
  'Suspicious voting pattern',
  'Weak answer to prompt',
];

export function GameView({
  room,
  privateState,
  myUsername,
  timerSeconds,
  micActive,
  micLevel,
  needsAudioUnlock,
  showRoleModal,
  roleCardFlipped,
  spectatingDead,
  onFlipRoleCard,
  onCloseRoleModal,
  onOpenRoleModal,
  onToggleMic,
  onUnlockAudio,
  onReconnectVoice,
  onNightAction,
  onSubmitHint,
  onGuessWord,
  onAccuse,
  onSkipDay,
  onCastVote,
  onSendRoomChat,
  onOpenDM,
  onOpenMafiaChat,
  onSpectateGame,
  onPlayAgain,
  onLeaveRoom,
}: GameViewProps) {
  const { isEn, tr } = useLang();
  const [chatText, setChatText] = useState('');
  const [hintText, setHintText] = useState('');
  const [mobileTab, setMobileTab] = useState<'arena' | 'chat'>('arena');
  const [seenMsgCount, setSeenMsgCount] = useState(room.roomMessages.length);
  const [showAllClues, setShowAllClues] = useState(false);
  const [accuseTarget, setAccuseTarget] = useState<{ username: string; displayName: string } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const isImposterGame = room.gameType === 'imposter';
  const me = room.players.find((p) => p.username === myUsername);
  const myAlive = Boolean(me?.alive);
  const isHost = room.hostUsername === myUsername;

  const myRole = privateState.role;
  const roleInfo = !isImposterGame && myRole ? ROLE_META[myRole] : null;

  const myImposterRole = privateState.imposterRole;
  const imposterRoleInfo = isImposterGame && myImposterRole ? IMPOSTER_ROLE_META[myImposterRole] : null;

  const alivePlayers = room.players.filter((p) => p.alive);

  const displayMessages =
    !myAlive && room.phase !== 'gameover' && privateState.spectatorMessages.length > 0
      ? [...room.roomMessages, ...privateState.spectatorMessages].sort((a, b) => a.timestamp - b.timestamp)
      : room.roomMessages;

  const unreadChat = mobileTab === 'chat' ? 0 : Math.max(0, displayMessages.length - seenMsgCount);

  useEffect(() => {
    if (mobileTab === 'chat') {
      setSeenMsgCount(displayMessages.length);
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.length, mobileTab]);

  useEffect(() => {
    setMobileTab('arena');
    if (room.phase !== 'day') setAccuseTarget(null);
    if (room.phase !== 'hints') setHintText('');
  }, [room.phase, room.round]);

  const phaseTitle = (() => {
    switch (room.phase) {
      case 'reveal':
        return tr('بدأت اللعبة · كشف البطاقة', 'Match Started · Role Reveal');
      case 'night':
        return tr(`الليل — الجولة ${room.round}`, `Night — Round ${room.round}`);
      case 'hints':
        return tr(`جولة التلميحات #${room.round}`, `Hint Round #${room.round}`);
      case 'day':
        return tr(`النقاش — الجولة ${room.round}`, `Discussion — Round ${room.round}`);
      case 'voting':
        return tr(`التصويت — الجولة ${room.round}`, `Voting — Round ${room.round}`);
      case 'imposter_guess':
        return tr('الفرصة الأخيرة للإمبوستر', 'Imposter Last Chance');
      case 'gameover':
        return tr('انتهت الجولة', 'Match Over');
      default:
        return isImposterGame ? tr('إمبوستر', 'Imposter') : tr('المافيا', 'Mafia');
    }
  })();

  const actionCallout = (() => {
    if (!myAlive && room.phase !== 'gameover') {
      return tr('أنت تتابع الجولة الآن كمتفرج', 'You are spectating this match');
    }
    switch (room.phase) {
      case 'reveal':
        return tr('انطلقت اللعبة! اكشف بطاقتك السرية الآن', 'Game started! Tap to reveal your secret card');
      case 'night':
        if (myRole === 'mafia') return tr('دورك الآن: اختر ضحية المافيا بالأسفل', 'Your turn: Choose a Mafia target below');
        if (myRole === 'doctor') return tr('دورك الآن: اختر لاعباً لحمايته الليلة', 'Your turn: Choose a player to protect');
        if (myRole === 'detective') return tr('دورك الآن: افحص هوية أحد اللاعبين', 'Your turn: Investigate a player');
        return tr('اللعبة شغالة (فترة الليل) — انتظر شروق الصباح', 'Match active (Night) — wait for dawn');
      case 'hints':
        return privateState.myHintSubmitted
          ? tr('تم تسجيل تلميحك — بانتظار بقية اللاعبين', 'Hint recorded — waiting for others')
          : tr('دورك الآن: اكتب تلميحاً أو قدّمه بالمايك', 'Your turn: Submit a hint or speak on mic');
      case 'day':
        return tr('وقت النقاش! راجع الأدلة واضغط «شكّيت فيه»', 'Discussion time! Review clues & accuse suspects');
      case 'voting':
        return privateState.dayVoteChoice
          ? tr('تم تسجيل صوتك — بانتظار البقية', 'Vote cast — waiting for others')
          : tr('دورك الآن: صوّت على المشتبه به بالأسفل', 'Your turn: Cast your vote below');
      case 'imposter_guess':
        return myImposterRole === 'imposter'
          ? tr('اختر الكلمة السرية الصحيحة لسرقة الفوز!', 'Pick the secret word to steal the win!')
          : tr(
              `تم كشف ${room.caughtImposterName} — يحاول الآن تخمين الكلمة`,
              `${room.caughtImposterName} was caught — guessing the secret word!`
            );
      case 'gameover':
        if (room.winner === 'mafia') return tr('فازت المافيا!', 'Mafia Wins!');
        if (room.winner === 'town') return tr('انتصر المواطنون!', 'Town Wins!');
        if (room.winner === 'imposter') return tr('فاز الإمبوستر!', 'Imposter Wins!');
        return tr('فاز اللاعبون (داخل السالفة)!', 'Insiders Win!');
      default:
        return '';
    }
  })();

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendRoomChat(chatText);
    setChatText('');
  };

  const handleHintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hintText.trim()) return;
    onSubmitHint({ text: hintText.trim(), viaVoice: false });
  };

  const currentRoundHints = room.imposterHints.filter((h) => h.round === room.round);
  const accuseReasons = isImposterGame
    ? isEn
      ? EN_IMPOSTER_REASONS
      : ACCUSE_REASONS_IMPOSTER
    : isEn
    ? EN_MAFIA_REASONS
    : ACCUSE_REASONS_MAFIA;
  const suspicionCounts = room.accusations.reduce<Record<string, number>>((acc, item) => {
    acc[item.targetUsername] = (acc[item.targetUsername] || 0) + 1;
    return acc;
  }, {});

  const visibleClues = showAllClues ? room.dawnClues : room.dawnClues.slice(0, 1);

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-3 pb-24 sm:px-4 sm:py-5 lg:pb-10">
      {/* Compact Top Phase HUD */}
      <div
        key={`${room.phase}_${room.round}`}
        className="animate-phase-in mb-3 rounded-2xl border border-white/10 bg-[#121927]/95 p-3.5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {room.phase === 'night' ? (
              <Moon className="h-5 w-5 shrink-0 text-sky-400" />
            ) : room.phase === 'voting' || room.phase === 'imposter_guess' ? (
              <Vote className="h-5 w-5 shrink-0 text-rose-400" />
            ) : room.phase === 'hints' ? (
              <Lightbulb className="h-5 w-5 shrink-0 text-amber-400" />
            ) : (
              <Sun className="h-5 w-5 shrink-0 text-[#34D399]" />
            )}
            <h2 className="truncate text-sm font-black text-white sm:text-lg">{phaseTitle}</h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {room.phase !== 'gameover' && (
              <span className="rounded-lg border border-[#10B981]/40 bg-[#0A0F1A] px-2.5 py-1 font-latin text-xs font-black text-[#34D399] tabular-nums sm:text-sm">
                {timerSeconds}
                {tr('ث', 's')}
              </span>
            )}
            <span className="rounded-lg bg-[#1A2336] px-2.5 py-1 text-xs font-bold text-slate-300 tabular-nums">
              {alivePlayers.length}/{room.players.length}
            </span>
          </div>
        </div>

        {/* Unmistakable Action Callout Banner */}
        <div className="mt-2 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-center text-xs font-black text-[#34D399] sm:text-sm">
          {actionCallout}
        </div>

        {isImposterGame && room.activeCategoryLabel && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-300 sm:text-xs">
            <span>
              {tr('الفئة:', 'Category:')}{' '}
              <strong className="text-amber-300">{room.activeCategoryLabel}</strong>
            </span>
            {myImposterRole === 'insider' && privateState.secretWord && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {tr('الكلمة:', 'Word:')}{' '}
                  <strong className="text-[#34D399]">{privateState.secretWord}</strong>
                </span>
              </>
            )}
            {myImposterRole === 'imposter' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-300">{tr('أنت الإمبوستر (برا السالفة)', 'You are the Imposter')}</span>
              </>
            )}
          </div>
        )}

        {room.lastEventText && (
          <p className="mt-2 rounded-xl border border-white/10 bg-[#0A0F1A]/85 px-3 py-2 text-center text-xs font-bold leading-relaxed text-slate-200">
            {room.lastEventText}
          </p>
        )}

        {/* Single Compact Action Strip */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={onOpenRoleModal}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1A2336] px-3 text-xs font-extrabold text-white transition hover:border-[#10B981]/50"
          >
            <IdCard className="h-4 w-4 text-[#34D399]" />
            {isImposterGame
              ? myImposterRole === 'insider'
                ? `${tr('كلمتي:', 'Word:')} ${privateState.secretWord || '—'}`
                : tr('بطاقتي', 'My Card')
              : `${tr('دوري', 'Role')} (${roleInfo ? tr(roleInfo.title, roleInfo.english) : '—'})`}
          </button>

          <button
            type="button"
            onClick={onOpenDM}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1A2336] px-3 text-xs font-extrabold text-white transition hover:border-[#10B981]/50"
          >
            <MessageCircle className="h-4 w-4 text-[#34D399]" />
            {tr('الخاص', 'DMs')}
          </button>

          {!isImposterGame && myRole === 'mafia' && (
            <button
              type="button"
              onClick={onOpenMafiaChat}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-extrabold text-white transition hover:bg-[#fb7185]"
            >
              <Skull className="h-4 w-4" />
              {tr('شات المافيا', 'Mafia Chat')}
            </button>
          )}

          <button
            type="button"
            onClick={onReconnectVoice}
            title={tr('تحديث الصوت', 'Refresh Voice')}
            aria-label={tr('تحديث الصوت', 'Refresh Voice')}
            className="flex min-h-[38px] items-center gap-1 rounded-xl border border-white/10 bg-[#1A2336] px-2.5 text-xs font-bold text-[#34D399] transition hover:bg-[#232f47]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{tr('الصوت', 'Voice')}</span>
          </button>

          {needsAudioUnlock && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-black text-black shadow"
            >
              <Volume2 className="h-4 w-4" />
              {tr('تفعيل السماعة', 'Enable Audio')}
            </button>
          )}

          {room.phase === 'day' && myAlive && (
            <button
              type="button"
              onClick={onSkipDay}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#10B981] px-3 text-xs font-black text-black transition hover:bg-[#34D399]"
            >
              <FastForward className="h-4 w-4" />
              {tr('للتصويت', 'To Vote')}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mb-3 grid grid-cols-2 rounded-xl border border-white/10 bg-[#121927] p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('arena')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-black transition ${
            mobileTab === 'arena' ? 'bg-[#10B981] text-black shadow' : 'text-slate-300'
          }`}
        >
          <Gamepad2 className="h-4 w-4" />
          <span>{tr('ساحة اللعب', 'Arena')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileTab('chat');
            setSeenMsgCount(displayMessages.length);
          }}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-black transition ${
            mobileTab === 'chat' ? 'bg-[#10B981] text-black shadow' : 'text-slate-300'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          <span>{tr('الشات', 'Chat')}</span>
          {unreadChat > 0 && (
            <span className="rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[10px] font-black text-white tabular-nums">
              {unreadChat}
            </span>
          )}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Main Arena Column */}
        <div className={`${mobileTab === 'arena' ? 'space-y-3' : 'hidden'} lg:col-span-7 lg:block lg:space-y-4`}>
          {/* Reveal */}
          {room.phase === 'reveal' && (
            <div className="rounded-2xl border border-[#10B981]/35 bg-[#121927]/95 p-6 text-center shadow-xl">
              <Sparkles className="mx-auto mb-2 h-10 w-10 text-[#34D399]" />
              <h3 className="text-lg font-black text-white">{tr('بدأت اللعبة الآن!', 'Match Started!')}</h3>
              <p className="mt-1.5 text-sm font-bold text-slate-300">
                {isImposterGame
                  ? tr('افحص بطاقتك الآن لتعرف الكلمة السرية أو إن كنت الإمبوستر!', 'Check your card to see the word or if you are the Imposter!')
                  : tr('استعد! اكشف بطاقة دورك السري الآن قبل بدء الليل...', 'Reveal your secret role card before night begins...')}
              </p>
              <button
                type="button"
                onClick={onOpenRoleModal}
                className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#10B981] px-6 text-sm font-black text-black shadow-lg"
              >
                <Eye className="h-4 w-4" />
                {tr('اكشف بطاقتي الآن', 'Reveal My Card')}
              </button>
            </div>
          )}

          {/* Hints */}
          {isImposterGame && room.phase === 'hints' && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#121927]/95 p-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#34D399] sm:text-base">
                  {tr('قدّم تلميحاً عن الكلمة (بدون أن تكشفها!)', 'Give a clue about the word (don’t spoil it!)')}
                </h3>
                <span className="text-xs font-bold text-slate-400 tabular-nums">
                  {currentRoundHints.length} / {alivePlayers.length}
                </span>
              </div>

              {!myAlive ? (
                <div className="rounded-xl bg-[#0A0F1A] p-3 text-center text-xs font-bold text-slate-400">
                  {tr('أنت متفرج الآن. انتظر انتهاء اللاعبين.', 'Spectating. Waiting for players to finish hints.')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <form onSubmit={handleHintSubmit} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={hintText}
                      onChange={(e) => setHintText(e.target.value)}
                      placeholder={
                        myImposterRole === 'imposter'
                          ? tr('اكتب تلميحاً ذكياً متوافقاً مع الفئة...', 'Write a smart clue matching the category...')
                          : tr(`تلميح عن (${privateState.secretWord || 'الكلمة'})...`, `Hint for (${privateState.secretWord || 'word'})...`)
                      }
                      className="min-h-[46px] flex-1 rounded-xl border border-white/10 bg-[#0A0F1A] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!hintText.trim()}
                      className="min-h-[46px] rounded-xl bg-[#10B981] px-4 text-xs font-black text-black transition hover:bg-[#34D399] disabled:opacity-45"
                    >
                      {tr('إرسال', 'Send')}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => onSubmitHint({ viaVoice: true })}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A2336] px-4 text-xs font-extrabold text-slate-100 transition hover:bg-[#232f47]"
                  >
                    <Mic className="h-4 w-4 text-[#34D399]" />
                    {tr('قدّمت تلميحي بالصوت عبر المايك', 'I gave my hint via voice mic')}
                  </button>

                  {privateState.myHintSubmitted && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {tr('تم تسجيل تلميحك:', 'Your hint:')} &quot;{privateState.myHintText}&quot;
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {alivePlayers.map((p) => {
                  const submitted = currentRoundHints.find((h) => h.username === p.username);
                  return (
                    <div
                      key={p.username}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1A2336] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-bold text-white">
                        #{p.seatNumber} {p.displayName}
                      </span>
                      {submitted ? (
                        <span className="shrink-0 font-black text-emerald-400">{tr('تم ✓', 'Done ✓')}</span>
                      ) : (
                        <span className="shrink-0 text-slate-400">{tr('يفكر...', 'Thinking...')}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mafia Night */}
          {!isImposterGame && room.phase === 'night' && (
            <div className="rounded-2xl border border-sky-500/30 bg-[#121927]/95 p-4 shadow-xl">
              {!myAlive ? (
                <div className="py-6 text-center text-sm font-bold text-slate-400">
                  {tr('أنت تتابع الجولة كمتفرج الآن. انتظر شروق الشمس!', 'Spectating. Wait for sunrise!')}
                </div>
              ) : myRole === 'citizen' ? (
                <div className="py-6 text-center">
                  <Moon className="mx-auto mb-2 h-10 w-10 text-sky-400" />
                  <h3 className="text-base font-black text-white">{tr('المدينة نائمة الآن...', 'The town is asleep...')}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {tr(
                      'أنت مواطن صالح، استرح ثواني وانتظر الصباح لمتابعة الأدلة الجنائية وكشف المافيا.',
                      'Wait a few seconds for dawn to analyze the morning clues.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-[#34D399] sm:text-base">
                      {myRole === 'mafia' && tr('اختر الضحية التي ستستهدفها المافيا الليلة:', 'Choose a target to eliminate tonight:')}
                      {myRole === 'doctor' && tr('اختر اللاعب الذي تريد حمايته الليلة:', 'Choose a player to protect tonight:')}
                      {myRole === 'detective' && tr('اختر لاعباً للتحقيق في هويته الليلة:', 'Choose a player to investigate tonight:')}
                    </h3>
                    {privateState.nightChoice && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-950 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {tr('تم الاختيار', 'Selected')}
                      </span>
                    )}
                  </div>

                  {myRole === 'mafia' && privateState.mafiaTeammates.length > 0 && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-200">
                      {tr('فريق المافيا معك:', 'Mafia teammates:')}{' '}
                      {privateState.mafiaTeammates
                        .map((u) => room.players.find((p) => p.username === u)?.displayName || u)
                        .join('، ')}
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    {alivePlayers
                      .filter((p) => {
                        if (myRole === 'mafia') {
                          return p.username !== myUsername && !privateState.mafiaTeammates.includes(p.username);
                        }
                        if (myRole === 'detective') {
                          return p.username !== myUsername;
                        }
                        return true;
                      })
                      .map((target) => {
                        const isSelected = privateState.nightChoice === target.username;
                        const mafiaPicks =
                          myRole === 'mafia'
                            ? Object.entries(privateState.mafiaVotes)
                                .filter(([, t]) => t === target.username)
                                .map(([m]) => room.players.find((p) => p.username === m)?.displayName || m)
                            : [];

                        return (
                          <button
                            key={target.username}
                            type="button"
                            disabled={myRole === 'detective' && privateState.nightChoice !== null}
                            onClick={() => onNightAction(target.username)}
                            className={`flex min-h-[54px] items-center justify-between gap-2.5 rounded-xl border p-2.5 text-start transition active:scale-[0.98] ${
                              isSelected
                                ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                                : 'border-white/10 bg-[#1A2336] text-slate-100 hover:border-[#10B981]/50'
                            } disabled:opacity-70`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {target.avatar ? (
                                <img
                                  src={target.avatar}
                                  alt={target.displayName}
                                  className="h-9 w-9 shrink-0 rounded-full border border-[#10B981]/60 object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#10B981]/60 bg-[#121927] text-sm font-black text-[#34D399]">
                                  {getInitialsAvatar(target.displayName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-sm font-extrabold">
                                  #{target.seatNumber} {target.displayName}
                                  {target.username === myUsername ? tr(' (أنت)', ' (You)') : ''}
                                </div>
                                {mafiaPicks.length > 0 && (
                                  <div className="text-[11px] font-bold text-rose-300">
                                    {tr('اختاره:', 'Picked by:')} {mafiaPicks.join(', ')}
                                  </div>
                                )}
                              </div>
                            </div>

                            <span className="shrink-0 text-xs font-black text-[#34D399]">
                              {isSelected
                                ? tr('محدد ✓', 'Picked ✓')
                                : myRole === 'doctor'
                                ? tr('حماية', 'Protect')
                                : myRole === 'detective'
                                ? tr('فحص', 'Check')
                                : tr('استهداف', 'Target')}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {myRole === 'detective' && privateState.detectiveClues.length > 0 && (
                <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-950/30 p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                    <Search className="h-4 w-4" />
                    <span>{tr('نتائج تحقيقاتك السرية:', 'Your Investigation Results:')}</span>
                  </div>
                  <div className="space-y-1">
                    {privateState.detectiveClues.map((clue, i) => (
                      <div key={i} className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-200">
                          {tr(`الليلة ${clue.round}:`, `Night ${clue.round}:`)} {clue.targetName}
                        </span>
                        <span className={clue.isMafia ? 'text-rose-400' : 'text-emerald-400'}>
                          {clue.isMafia ? tr('⚠️ من المافيا!', '⚠️ MAFIA!') : tr('✓ بريء', '✓ Innocent')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Day */}
          {room.phase === 'day' && (
            <div className="space-y-3">
              {!isImposterGame && room.dawnClues.length > 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-[#121927]/95 p-3.5 shadow-xl">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-amber-300 sm:text-sm">
                      <FileSearch className="h-4 w-4" />
                      <span>{tr('دليل الصباح الجنائي', 'Morning Forensic Clue')}</span>
                    </div>
                    {room.dawnClues.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setShowAllClues((v) => !v)}
                        className="text-[11px] font-bold text-slate-400 hover:text-white"
                      >
                        {showAllClues
                          ? tr('الأحدث فقط', 'Latest only')
                          : tr(`كل الأدلة (${room.dawnClues.length})`, `All clues (${room.dawnClues.length})`)}
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {visibleClues.map((clue) => (
                      <div
                        key={clue.id}
                        className="rounded-xl border border-white/10 bg-[#0A0F1A]/85 px-3 py-2 text-xs sm:text-sm"
                      >
                        <div className="font-black text-amber-300">
                          {tr(`الليلة ${clue.round}`, `Night ${clue.round}`)} · {clue.title}
                        </div>
                        <p className="mt-0.5 leading-relaxed text-slate-200">{clue.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isImposterGame && (
                <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#121927]/95 p-3.5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#34D399] sm:text-sm">
                      <Lightbulb className="h-4 w-4" />
                      <span>{tr(`تلميحات الجولة ${room.round}`, `Round ${room.round} Hints`)}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{room.activeCategoryLabel}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {currentRoundHints.map((hint) => (
                      <div
                        key={`${hint.username}_${hint.round}`}
                        className="rounded-xl border border-white/10 bg-[#1A2336] px-3 py-2"
                      >
                        <div className="truncate text-[11px] font-extrabold text-[#34D399]">
                          {hint.displayName}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-white sm:text-sm">
                          &quot;{hint.text}&quot;
                        </div>
                      </div>
                    ))}
                  </div>

                  {room.imposterPrompt && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-xs font-bold text-amber-200">
                      <span className="text-amber-300">{tr('سؤال المواجهة:', 'Prompt:')} </span>
                      {room.imposterPrompt}
                    </div>
                  )}
                </div>
              )}

              {/* Suspect Players & Accusation */}
              <div className="rounded-2xl border border-white/10 bg-[#121927]/95 p-4 shadow-xl">
                <h3 className="mb-2.5 text-sm font-black text-[#34D399]">
                  {tr('اللاعبون — اضغط «شكّيت فيه» لبناء الحجة', 'Players — Tap "Accuse" to call out suspects')}
                </h3>

                <div className="grid gap-2 sm:grid-cols-2">
                  {room.players.map((p) => {
                    const isSelf = p.username === myUsername;
                    const count = suspicionCounts[p.username] || 0;
                    const isPicking = accuseTarget?.username === p.username;

                    return (
                      <div
                        key={p.username}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                          !p.alive
                            ? 'border-white/5 bg-[#0A0F1A]/70 opacity-50'
                            : count >= 2
                            ? 'border-rose-500/60 bg-rose-950/25'
                            : 'border-white/10 bg-[#1A2336]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {p.avatar ? (
                            <img
                              src={p.avatar}
                              alt={p.displayName}
                              className="h-8 w-8 shrink-0 rounded-full border border-[#10B981]/50 object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#10B981]/50 bg-[#121927] text-xs font-black text-[#34D399]">
                              {getInitialsAvatar(p.displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="font-latin text-[11px] font-black text-[#34D399]">
                                #{p.seatNumber}
                              </span>
                              <span className="truncate text-xs font-bold text-white sm:text-sm">
                                {p.displayName}
                                {isSelf ? tr(' (أنت)', ' (You)') : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span>
                                {p.alive
                                  ? p.online
                                    ? tr('حي', 'Alive')
                                    : tr('منقطع', 'Offline')
                                  : tr('خارج ☠️', 'Out ☠️')}
                              </span>
                              {count > 0 && p.alive && (
                                <span className="font-black text-rose-400 tabular-nums">
                                  · {tr('شكوك', 'Sus')} {count}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {p.micActive && p.alive && <Mic className="h-3.5 w-3.5 text-emerald-400" />}
                          {myAlive && p.alive && !isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setAccuseTarget(
                                  isPicking ? null : { username: p.username, displayName: p.displayName }
                                )
                              }
                              className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-black transition ${
                                isPicking
                                  ? 'bg-[#10B981] text-black'
                                  : 'border border-rose-500/40 bg-rose-950/60 text-rose-200 hover:bg-rose-900'
                              }`}
                            >
                              {tr('شكّيت فيه', 'Accuse')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {accuseTarget && (
                  <div className="mt-3 rounded-xl border border-[#10B981]/40 bg-[#0A0F1A] p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs font-black text-[#34D399]">
                      <span>
                        {tr(`سبب شكّك في ${accuseTarget.displayName}:`, `Why suspect ${accuseTarget.displayName}?`)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAccuseTarget(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        {tr('إلغاء', 'Cancel')}
                      </button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {accuseReasons.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => {
                            onAccuse(accuseTarget.username, reason);
                            setAccuseTarget(null);
                          }}
                          className="min-h-[38px] rounded-lg border border-white/10 bg-[#1A2336] px-3 py-1.5 text-start text-xs font-bold text-slate-100 transition hover:border-[#10B981] hover:text-[#34D399]"
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {room.accusations.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{tr('الشكوك المسجّلة:', 'Recorded Suspicions:')}</span>
                    </div>
                    {room.accusations.map((acc) => (
                      <div
                        key={acc.id}
                        className="rounded-lg bg-[#0A0F1A]/85 px-3 py-1.5 text-xs text-slate-200"
                      >
                        <strong className="text-[#34D399]">{acc.accuserName}</strong> →{' '}
                        <strong className="text-rose-300">{acc.targetName}</strong>: {acc.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {room.voteHistory.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#121927]/95 p-3.5 shadow-xl">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-[#34D399]">
                    <History className="h-4 w-4" />
                    <span>{tr('سجل التصويت السابق', 'Past Vote History')}</span>
                  </div>
                  <div className="space-y-2">
                    {room.voteHistory.map((hist) => (
                      <div key={hist.round} className="rounded-xl border border-white/10 bg-[#0A0F1A] p-2.5 text-xs">
                        <div className="font-black text-white">
                          {tr(`الجولة ${hist.round}:`, `Round ${hist.round}:`)}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-slate-300">
                          {hist.votes.map((v) => (
                            <span key={v.voterUsername}>
                              <strong className="text-[#34D399]">{v.voterName}</strong> →{' '}
                              <span className={v.targetUsername === 'skip' ? 'text-slate-400' : 'text-rose-300'}>
                                {v.targetName}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Voting */}
          {room.phase === 'voting' && (
            <div className="rounded-2xl border border-rose-500/35 bg-[#121927]/95 p-4 shadow-xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white sm:text-base">
                  {isImposterGame
                    ? tr('صوّت على من تظن أنه الإمبوستر:', 'Vote for who you think is the Imposter:')
                    : tr('صوّت على من تريد طرده:', 'Vote who to eliminate:')}
                </h3>
                <span className="text-xs font-bold text-slate-300 tabular-nums">
                  {Object.values(room.votesSummary).reduce((a, b) => a + b, 0) + room.skipVotes} /{' '}
                  {alivePlayers.length}
                </span>
              </div>

              {!myAlive && (
                <div className="mb-3 rounded-xl bg-[#0A0F1A] p-3 text-center text-xs font-bold text-slate-400">
                  {tr('أنت متفرج الآن ولا يمكنك التصويت.', 'Spectators cannot vote.')}
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                {alivePlayers.map((target) => {
                  const votesForTarget = room.votesSummary[target.username] || 0;
                  const iVotedHere = privateState.dayVoteChoice === target.username;
                  return (
                    <button
                      key={target.username}
                      type="button"
                      disabled={!myAlive}
                      onClick={() => onCastVote(target.username)}
                      className={`flex min-h-[54px] items-center justify-between gap-2.5 rounded-xl border p-2.5 text-start transition active:scale-[0.98] ${
                        iVotedHere
                          ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                          : 'border-white/10 bg-[#1A2336] text-slate-100 hover:border-rose-400/60'
                      } disabled:cursor-default disabled:opacity-75`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {target.avatar ? (
                          <img
                            src={target.avatar}
                            alt={target.displayName}
                            className="h-9 w-9 shrink-0 rounded-full border border-[#10B981]/60 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#10B981]/60 bg-[#121927] text-sm font-black text-[#34D399]">
                            {getInitialsAvatar(target.displayName)}
                          </div>
                        )}
                        <span className="truncate text-sm font-extrabold">
                          #{target.seatNumber} {target.displayName}
                          {target.username === myUsername ? tr(' (أنت)', ' (You)') : ''}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {votesForTarget > 0 && (
                          <span className="rounded-lg bg-[#F43F5E] px-2 py-0.5 font-latin text-xs font-black text-white tabular-nums">
                            {votesForTarget}
                          </span>
                        )}
                        {iVotedHere && <CheckCircle2 className="h-4 w-4 text-[#34D399]" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {myAlive && (
                <button
                  type="button"
                  onClick={() => onCastVote('skip')}
                  className={`mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-extrabold transition sm:text-sm ${
                    privateState.dayVoteChoice === 'skip'
                      ? 'border-[#10B981] bg-[#10B981] text-black'
                      : 'border-white/10 bg-[#1A2336] text-slate-200 hover:bg-[#232f47]'
                  }`}
                >
                  <FastForward className="h-4 w-4" />
                  {tr(`تخطي التصويت (${room.skipVotes})`, `Skip Vote (${room.skipVotes})`)}
                </button>
              )}
            </div>
          )}

          {/* Caught Imposter Last-Chance Guess */}
          {isImposterGame && room.phase === 'imposter_guess' && (
            <div className="rounded-2xl border border-rose-500/45 bg-[#121927]/95 p-5 text-center shadow-xl">
              <Sparkles className="mx-auto mb-2 h-9 w-9 text-[#34D399]" />
              {myImposterRole === 'imposter' && !myAlive ? (
                <>
                  <h3 className="text-base font-black text-[#34D399] sm:text-lg">
                    {tr('كشفوك! هذه فرصتك الأخيرة لسرقة الفوز!', 'You were caught! Last chance to steal the win!')}
                  </h3>
                  <p className="mt-1 text-xs font-bold text-slate-300">
                    {tr(
                      `اختر الكلمة السرية من فئة (${room.activeCategoryLabel}) خلال ${timerSeconds} ثانية:`,
                      `Pick the secret word (${room.activeCategoryLabel}) within ${timerSeconds}s:`
                    )}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {room.imposterGuessOptions.map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => onGuessWord(word)}
                        className="min-h-[48px] rounded-xl border border-[#10B981]/40 bg-[#0A0F1A] px-3 text-sm font-black text-white transition hover:bg-[#10B981] hover:text-black active:scale-[0.98]"
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-base font-black text-[#34D399] sm:text-lg">
                    {tr(`تم كشف الإمبوستر (${room.caughtImposterName})!`, `Imposter (${room.caughtImposterName}) Caught!`)}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                    {tr(
                      `يحاول الآن تخمين الكلمة السرية خلال ${timerSeconds} ثانية ليسرق الفوز!`,
                      `Trying to guess the secret word in ${timerSeconds}s to steal the win!`
                    )}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Chat Column */}
        <div
          className={`${
            mobileTab === 'chat' ? 'flex h-[56dvh]' : 'hidden'
          } flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121927]/95 shadow-xl lg:col-span-5 lg:flex lg:h-[580px]`}
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-[#0A0F1A]/75 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#34D399]">
              <MessageSquare className="h-4 w-4" />
              <span>
                {myAlive || room.phase === 'gameover'
                  ? tr('شات الغرفة', 'Room Chat')
                  : tr('شات المتفرجين', 'Spectator Chat')}
              </span>
            </div>
            {!isImposterGame && room.phase === 'night' && myAlive && (
              <span className="text-xs font-bold text-sky-300">{tr('مغلق ليلاً', 'Locked at night')}</span>
            )}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {displayMessages.map((msg) => {
              if (msg.channel === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-[92%] rounded-lg border border-[#10B981]/25 bg-[#10B981]/10 px-3 py-1.5 text-center text-xs font-bold text-[#34D399]"
                  >
                    {msg.text}
                  </div>
                );
              }
              const mine = msg.senderUsername === myUsername;
              const isSpec = msg.channel === 'spectator';
              return (
                <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl border px-3.5 py-2 text-sm ${
                      isSpec
                        ? 'border-slate-600 bg-slate-900 text-slate-300'
                        : mine
                        ? 'border-[#10B981]/40 bg-[#10B981]/20 text-white'
                        : 'border-white/10 bg-[#1A2336] text-slate-100'
                    }`}
                  >
                    <div className="mb-0.5 text-[11px] font-bold text-[#34D399]">
                      {mine ? tr('أنت', 'You') : msg.senderName}
                    </div>
                    <div className="break-words leading-relaxed">{msg.text}</div>
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="flex gap-2 border-t border-white/10 bg-[#0A0F1A]/80 p-2.5">
            <input
              type="text"
              value={chatText}
              disabled={!isImposterGame && room.phase === 'night' && myAlive}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={
                !isImposterGame && room.phase === 'night' && myAlive
                  ? tr('الشات العام مغلق أثناء الليل...', 'Chat locked during night...')
                  : !myAlive && room.phase !== 'gameover'
                  ? tr('رسالة في شات المتفرجين...', 'Message spectators...')
                  : tr('ناقش اللاعبين هنا...', 'Discuss with players...')
              }
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#1A2336] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isImposterGame && room.phase === 'night' && myAlive}
              aria-label={tr('إرسال', 'Send')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#10B981] text-black transition hover:bg-[#34D399] active:scale-95 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Floating Compact Mic Toggle */}
      <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleMic}
          title={micActive ? tr('كتم المايك', 'Mute Mic') : tr('تشغيل المايك', 'Turn On Mic')}
          aria-label={micActive ? tr('كتم المايك', 'Mute Mic') : tr('تشغيل المايك', 'Turn On Mic')}
          className={`relative flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-2xl transition active:scale-95 sm:h-14 sm:w-14 ${
            micActive
              ? 'border-white bg-[#10B981] text-black'
              : 'border-[#10B981]/80 bg-[#121927] text-[#34D399]'
          }`}
        >
          {micActive && micLevel > 12 && (
            <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-emerald-400/80 animate-ping" />
          )}
          {micActive ? <Mic className="h-5 w-5 sm:h-6 sm:w-6" /> : <MicOff className="h-5 w-5 sm:h-6 sm:w-6" />}
        </button>

        {needsAudioUnlock && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="flex min-h-[42px] items-center gap-1.5 rounded-full border border-amber-300 bg-amber-400 px-3.5 text-xs font-black text-black shadow-xl"
          >
            <Volume2 className="h-4 w-4" />
            {tr('تفعيل السماعة', 'Enable Audio')}
          </button>
        )}
      </div>

      {/* 3D Role Card Flip Overlay */}
      {showRoleModal && (roleInfo || imposterRoleInfo) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm">
          <div className="perspective-1500 w-full max-w-[320px]">
            <div
              className={`preserve-3d relative h-[470px] w-full transition-transform duration-700 ${
                roleCardFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-[#10B981] bg-gradient-to-b from-[#1A2336] to-[#0A0F1A] p-6 text-center shadow-[0_0_50px_rgba(16,185,129,0.2)]">
                <Shield className="mb-4 h-14 w-14 text-[#34D399]" />
                <div className="mb-2 text-5xl font-black text-[#34D399]/25">?</div>
                <h3 className="text-xl font-black text-white">
                  {isImposterGame ? tr('بدأت لعبة إمبوستر!', 'Imposter Match Started!') : tr('بدأت لعبة المافيا!', 'Mafia Match Started!')}
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  {tr('تأكد أن لا أحد ينظر إلى شاشتك ثم اضغط لكشف بطاقتك', 'Make sure nobody sees your screen, then tap to flip')}
                </p>
                <button
                  type="button"
                  onClick={onFlipRoleCard}
                  className="mt-6 min-h-[48px] rounded-xl bg-[#10B981] px-8 text-base font-black text-black shadow-lg transition hover:bg-[#34D399]"
                >
                  {tr('اكشف بطاقتي', 'Reveal Card')}
                </button>
              </div>

              {/* Back */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 overflow-hidden rounded-2xl border-2 border-[#10B981] bg-black shadow-[0_0_50px_rgba(16,185,129,0.25)]">
                <img
                  src={isImposterGame ? imposterRoleInfo!.image : roleInfo!.image}
                  alt={isImposterGame ? imposterRoleInfo!.title : roleInfo!.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-center">
                  {isImposterGame && imposterRoleInfo ? (
                    <>
                      <div className="text-xs font-extrabold text-slate-300">
                        {tr('الفئة:', 'Category:')}{' '}
                        <span className="text-amber-300">{room.activeCategoryLabel}</span>
                      </div>
                      <h3
                        className={`mt-1 text-2xl font-black ${
                          myImposterRole === 'imposter' ? 'text-rose-400' : 'text-[#34D399]'
                        }`}
                      >
                        {tr(imposterRoleInfo.title, imposterRoleInfo.english)}
                      </h3>
                      {myImposterRole === 'insider' && privateState.secretWord && (
                        <div className="mt-2.5 rounded-xl border border-[#10B981] bg-black/80 px-4 py-2.5">
                          <div className="text-[11px] font-bold text-slate-400">
                            {tr('الكلمة السرية هي:', 'The secret word is:')}
                          </div>
                          <div className="mt-0.5 text-xl font-black text-[#34D399]">
                            {privateState.secretWord}
                          </div>
                        </div>
                      )}
                      {myImposterRole === 'imposter' && privateState.imposterTeammates.length > 0 && (
                        <div className="mt-2 text-xs font-bold text-rose-300">
                          {tr('زميلك الإمبوستر:', 'Fellow Imposter:')}{' '}
                          {privateState.imposterTeammates
                            .map((u) => room.players.find((p) => p.username === u)?.displayName || u)
                            .join(', ')}
                        </div>
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-slate-100">
                        {tr(
                          imposterRoleInfo.description,
                          myImposterRole === 'imposter'
                            ? 'You do not know the word! Blend in, and if voted out guess the word to steal the win.'
                            : 'You know the secret word! Give a clever hint and spot the Imposter.'
                        )}
                      </p>
                    </>
                  ) : (
                    roleInfo && (
                      <>
                        <div className="font-latin text-xs font-black tracking-[0.25em] text-slate-300">
                          {roleInfo.english}
                        </div>
                        <h3 className="mt-1 text-3xl font-black text-[#34D399]">
                          {tr(roleInfo.title, roleInfo.english)}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-100">
                          {tr(
                            roleInfo.description,
                            myRole === 'mafia'
                              ? 'Eliminate town players secretly at night.'
                              : myRole === 'doctor'
                              ? 'Protect one player each night from elimination.'
                              : myRole === 'detective'
                              ? 'Investigate one player each night.'
                              : 'Use morning clues and vote history to catch the Mafia.'
                          )}
                        </p>
                      </>
                    )
                  )}

                  <button
                    type="button"
                    onClick={onCloseRoleModal}
                    className="mt-4 min-h-[46px] w-full rounded-xl bg-[#10B981] text-sm font-black text-black transition hover:bg-[#34D399]"
                  >
                    {tr('فهمت، ابدأ اللعب', 'Got it, Start Playing')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dead Overlay */}
      {!myAlive && !spectatingDead && room.phase !== 'gameover' && room.phase !== 'imposter_guess' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#1c0913]/88 p-6 text-center backdrop-blur-sm">
          <div className="mb-3 text-6xl">☠️</div>
          <div className="mb-3 rounded-2xl border border-rose-500 bg-[#0A0F1A] px-6 py-2.5 text-xl font-black text-white">
            {tr('لقد خرجت من الجولة!', 'You Are Out!')}
          </div>
          <p className="mb-6 max-w-md text-sm font-bold leading-relaxed text-rose-200">
            {privateState.deathReason || tr('تم استبعادك في هذه الجولة.', 'You were eliminated this round.')}
          </p>
          <div className="flex w-full max-w-xs flex-col gap-3">
            <button
              type="button"
              onClick={onSpectateGame}
              className="min-h-[48px] rounded-xl bg-[#10B981] text-sm font-black text-black"
            >
              {tr('متابعة كمتفرج', 'Spectate Match')}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="min-h-[48px] rounded-xl bg-[#F43F5E] text-sm font-black text-white"
            >
              {tr('العودة للرئيسية', 'Back Home')}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {room.phase === 'gameover' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#10B981]/60 bg-[#121927] p-5 text-center shadow-2xl">
            <Trophy
              className={`mx-auto mb-2.5 h-11 w-11 ${
                room.winner === 'mafia' || room.winner === 'imposter' ? 'text-rose-500' : 'text-[#34D399]'
              }`}
            />
            <h2 className="text-xl font-black text-white sm:text-2xl">
              {room.winner === 'mafia' && tr('فازت المافيا!', 'Mafia Wins!')}
              {room.winner === 'town' && tr('انتصر المواطنون!', 'Town Wins!')}
              {room.winner === 'imposter' && tr('فاز الإمبوستر!', 'Imposter Wins!')}
              {room.winner === 'insiders' && tr('فاز اللاعبون (داخل السالفة)!', 'Insiders Win!')}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">{room.lastEventText}</p>

            {isImposterGame && room.secretWordRevealed && (
              <div className="mt-3.5 rounded-xl border border-[#10B981]/40 bg-[#0A0F1A] p-3">
                <div className="text-xs font-bold text-slate-400">
                  {tr(`الكلمة السرية كانت (${room.activeCategoryLabel}):`, `Secret Word (${room.activeCategoryLabel}):`)}
                </div>
                <div className="mt-0.5 text-xl font-black text-[#34D399]">{room.secretWordRevealed}</div>
              </div>
            )}

            <div className="mt-4 space-y-2 text-start">
              <div className="text-xs font-bold text-slate-400">{tr('أدوار اللاعبين:', 'Player Roles:')}</div>
              {room.players.map((p) => {
                const pRole = !isImposterGame && p.role ? ROLE_META[p.role] : null;
                const pImpRole = isImposterGame && p.imposterRole ? IMPOSTER_ROLE_META[p.imposterRole] : null;
                return (
                  <div
                    key={p.username}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1A2336] px-3.5 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-latin text-xs font-black text-slate-400">#{p.seatNumber}</span>
                      <span className="text-sm font-extrabold text-white">{p.displayName}</span>
                      {!p.alive && <span className="text-xs text-rose-400">{tr('(خارج)', '(Out)')}</span>}
                    </div>
                    {pRole && (
                      <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-black ${pRole.badgeBg}`}>
                        {tr(pRole.title, pRole.english)}
                      </span>
                    )}
                    {pImpRole && (
                      <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-black ${pImpRole.badgeBg}`}>
                        {tr(pImpRole.title, pImpRole.english)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              {isHost && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 text-sm font-black text-black transition hover:bg-[#34D399]"
                >
                  <RotateCcw className="h-4 w-4" />
                  {tr('جولة جديدة (اللوبي)', 'Play Again (Lobby)')}
                </button>
              )}
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-black text-white transition hover:bg-[#fb7185]"
              >
                {tr('العودة للرئيسية', 'Back Home')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
