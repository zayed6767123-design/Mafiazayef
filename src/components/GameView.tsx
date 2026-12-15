import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FastForward,
  FileSearch,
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
  const [chatText, setChatText] = useState('');
  const [hintText, setHintText] = useState('');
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.length]);

  useEffect(() => {
    if (room.phase !== 'day') {
      setAccuseTarget(null);
    }
    if (room.phase !== 'hints') {
      setHintText('');
    }
  }, [room.phase, room.round]);

  const phaseTitle = (() => {
    switch (room.phase) {
      case 'reveal':
        return isImposterGame ? 'كشف البطاقة السرية' : 'كشف الأدوار';
      case 'night':
        return `الليل — الجولة ${room.round}`;
      case 'hints':
        return `جولة التلميحات #${room.round}`;
      case 'day':
        return isImposterGame ? `النقاش والاستجواب — الجولة ${room.round}` : `النهار — النقاش (الجولة ${room.round})`;
      case 'voting':
        return isImposterGame ? `التصويت لكشف الإمبوستر — الجولة ${room.round}` : `التصويت العلني — الجولة ${room.round}`;
      case 'imposter_guess':
        return 'الفرصة الأخيرة للإمبوستر!';
      case 'gameover':
        if (room.winner === 'mafia') return 'انتهت اللعبة — فازت المافيا!';
        if (room.winner === 'town') return 'انتهت اللعبة — فاز المواطنون!';
        if (room.winner === 'imposter') return 'انتهت اللعبة — فاز الإمبوستر!';
        return 'انتهت اللعبة — فاز اللاعبون (داخل السالفة)!';
      default:
        return isImposterGame ? 'إمبوستر زايد' : 'مافيا زايد';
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
  const accuseReasons = isImposterGame ? ACCUSE_REASONS_IMPOSTER : ACCUSE_REASONS_MAFIA;
  const suspicionCounts = room.accusations.reduce<Record<string, number>>((acc, item) => {
    acc[item.targetUsername] = (acc[item.targetUsername] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 pb-24">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Arena Column */}
        <div className="space-y-4 lg:col-span-7">
          {/* Compact Game Header */}
          <div className="rounded-2xl border border-[#FFC928]/40 bg-[#141418]/95 p-4 text-center shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {room.phase === 'night' ? (
                  <Moon className="h-5 w-5 text-indigo-400" />
                ) : room.phase === 'voting' || room.phase === 'imposter_guess' ? (
                  <Vote className="h-5 w-5 text-rose-400" />
                ) : room.phase === 'hints' ? (
                  <Lightbulb className="h-5 w-5 text-[#FFC928]" />
                ) : (
                  <Sun className="h-5 w-5 text-[#FFC928]" />
                )}
                <h2 className="text-base font-black text-[#FFC928] sm:text-xl">{phaseTitle}</h2>
              </div>

              <div className="flex items-center gap-2">
                {room.phase !== 'gameover' && (
                  <span className="rounded-lg border border-[#FFC928]/35 bg-black/60 px-3 py-1 font-latin text-sm font-black text-white tabular-nums">
                    {timerSeconds} ثانية
                  </span>
                )}
                <span className="rounded-lg bg-zinc-800 px-3 py-1 text-xs font-bold text-zinc-200 tabular-nums">
                  الأحياء: {alivePlayers.length} / {room.players.length}
                </span>
              </div>
            </div>

            {isImposterGame && room.activeCategoryLabel && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-zinc-300">
                <span>
                  الفئة: <strong className="text-[#FFC928]">{room.activeCategoryLabel}</strong>
                </span>
                {myImposterRole === 'insider' && privateState.secretWord && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      الكلمة السرية: <strong className="text-emerald-300">{privateState.secretWord}</strong>
                    </span>
                  </>
                )}
                {myImposterRole === 'imposter' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-300">أنت الإمبوستر (برا السالفة)</span>
                  </>
                )}
              </div>
            )}

            {room.lastEventText && (
              <p className="mt-3 rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm font-bold leading-relaxed text-zinc-100">
                {room.lastEventText}
              </p>
            )}

            {/* Quick Action Toolbar */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onOpenRoleModal}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 px-3.5 text-xs font-extrabold text-white transition hover:bg-zinc-700"
              >
                <IdCard className="h-4 w-4 text-[#FFC928]" />
                {isImposterGame
                  ? myImposterRole === 'insider'
                    ? `كلمتي: ${privateState.secretWord || '—'}`
                    : 'بطاقتي (الإمبوستر)'
                  : `دوري (${roleInfo?.title || '—'})`}
              </button>

              <button
                type="button"
                onClick={onOpenDM}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 px-3.5 text-xs font-extrabold text-white transition hover:bg-zinc-700"
              >
                <MessageCircle className="h-4 w-4 text-[#FFC928]" />
                الخاص
              </button>

              {!isImposterGame && myRole === 'mafia' && (
                <button
                  type="button"
                  onClick={onOpenMafiaChat}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/60 bg-[#90002F] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#b0003a]"
                >
                  <Skull className="h-4 w-4" />
                  شات المافيا
                </button>
              )}

              <button
                type="button"
                onClick={onReconnectVoice}
                title="تحديث اتصال الصوت"
                aria-label="تحديث اتصال الصوت"
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 px-3 text-xs font-bold text-[#FFC928] transition hover:bg-zinc-700"
              >
                <RefreshCw className="h-4 w-4" />
                <span className="hidden sm:inline">تحديث الصوت</span>
              </button>

              {needsAudioUnlock && (
                <button
                  type="button"
                  onClick={onUnlockAudio}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-black text-white shadow"
                >
                  <Volume2 className="h-4 w-4" />
                  تفعيل السماعة
                </button>
              )}

              {room.phase === 'day' && myAlive && (
                <button
                  type="button"
                  onClick={onSkipDay}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FFC928] px-3.5 text-xs font-black text-black transition hover:bg-[#ffd54f]"
                >
                  <FastForward className="h-4 w-4" />
                  الانتقال للتصويت
                </button>
              )}
            </div>
          </div>

          {/* Phase: Reveal */}
          {room.phase === 'reveal' && (
            <div className="rounded-2xl border border-[#FFC928]/25 bg-[#141418]/90 p-6 text-center">
              <p className="text-base font-extrabold text-[#FFC928]">
                {isImposterGame
                  ? 'افحص بطاقتك الآن لتعرف الكلمة السرية أو إن كنت الإمبوستر!'
                  : 'استعدوا! يتم الآن كشف الأدوار السرية لكل لاعب...'}
              </p>
              <button
                type="button"
                onClick={onOpenRoleModal}
                className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FFC928] px-6 text-sm font-black text-black"
              >
                <Eye className="h-4 w-4" />
                عرض بطاقتي الآن
              </button>
            </div>
          )}

          {/* Phase: Imposter Hints Round */}
          {isImposterGame && room.phase === 'hints' && (
            <div className="space-y-4 rounded-2xl border border-[#FFC928]/30 bg-[#141418]/95 p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#FFC928]">
                  قدّم تلميحاً عن الكلمة (بدون أن تكشفها!)
                </h3>
                <span className="text-xs font-bold text-zinc-400 tabular-nums">
                  {currentRoundHints.length} / {alivePlayers.length} قدّموا التلميح
                </span>
              </div>

              {!myAlive ? (
                <div className="rounded-xl bg-black/50 p-3 text-center text-xs font-bold text-zinc-400">
                  أنت متفرج الآن. انتظر انتهاء اللاعبين من تقديم تلميحاتهم.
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
                          ? 'اكتب تلميحاً ذكياً متوافقاً مع الفئة...'
                          : `اكتب تلميحاً عن (${privateState.secretWord || 'الكلمة'})...`
                      }
                      className="min-h-[46px] flex-1 rounded-xl border border-white/15 bg-black/70 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FFC928] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!hintText.trim()}
                      className="min-h-[46px] rounded-xl bg-[#FFC928] px-4 text-xs font-black text-black transition hover:bg-[#ffd54f] disabled:opacity-45"
                    >
                      إرسال
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => onSubmitHint({ viaVoice: true })}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-800 px-4 text-xs font-extrabold text-zinc-100 transition hover:bg-zinc-700"
                  >
                    <Mic className="h-4 w-4 text-emerald-400" />
                    قدّمت تلميحي بالصوت عبر المايك
                  </button>

                  {privateState.myHintSubmitted && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>تم تسجيل تلميحك: &quot;{privateState.myHintText}&quot;</span>
                    </div>
                  )}
                </div>
              )}

              {/* Live Hint Submission Status */}
              <div className="grid gap-2 sm:grid-cols-2">
                {alivePlayers.map((p) => {
                  const submitted = currentRoundHints.find((h) => h.username === p.username);
                  return (
                    <div
                      key={p.username}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1d1d24] px-3 py-2.5 text-xs"
                    >
                      <span className="font-bold text-white">
                        #{p.seatNumber} {p.displayName}
                      </span>
                      {submitted ? (
                        <span className="font-black text-emerald-400">تم ✓</span>
                      ) : (
                        <span className="text-zinc-400">يفكر...</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Phase: Mafia Night Action Panel */}
          {!isImposterGame && room.phase === 'night' && (
            <div className="rounded-2xl border border-indigo-500/30 bg-[#141418]/95 p-5 shadow-xl">
              {!myAlive ? (
                <div className="py-6 text-center text-sm font-bold text-zinc-400">
                  أنت تتابع الجولة كمتفرج الآن. انتظر شروق الشمس!
                </div>
              ) : myRole === 'citizen' ? (
                <div className="py-6 text-center">
                  <Moon className="mx-auto mb-2 h-9 w-9 text-indigo-400" />
                  <h3 className="text-base font-black text-[#FFC928]">المدينة نائمة...</h3>
                  <p className="mt-1 text-sm text-zinc-300">
                    أنت مواطن صالح، استرح الآن وانتظر الصباح لمتابعة الأدلة الجنائية وكشف المافيا.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-black text-[#FFC928]">
                      {myRole === 'mafia' && 'اختر الضحية التي ستستهدفها المافيا الليلة:'}
                      {myRole === 'doctor' && 'اختر اللاعب الذي تريد حمايته الليلة:'}
                      {myRole === 'detective' && 'اختر لاعباً للتحقيق في هويته الليلة:'}
                    </h3>
                    {privateState.nightChoice && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-950 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        تم تسجيل اختيارك
                      </span>
                    )}
                  </div>

                  {myRole === 'mafia' && privateState.mafiaTeammates.length > 0 && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-200">
                      فريق المافيا معك:{' '}
                      {privateState.mafiaTeammates
                        .map((u) => room.players.find((p) => p.username === u)?.displayName || u)
                        .join('، ')}
                    </div>
                  )}

                  <div className="grid gap-2.5 sm:grid-cols-2">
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
                            className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl border p-3 text-right transition active:scale-[0.98] ${
                              isSelected
                                ? 'border-[#FFC928] bg-[#FFC928]/20 text-white'
                                : 'border-white/10 bg-[#1e1e26] text-zinc-100 hover:border-[#FFC928]/50'
                            } disabled:opacity-70`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {target.avatar ? (
                                <img
                                  src={target.avatar}
                                  alt={target.displayName}
                                  className="h-9 w-9 shrink-0 rounded-full border border-[#FFC928]/60 object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FFC928]/60 bg-[#90002F] text-sm font-black text-[#FFC928]">
                                  {getInitialsAvatar(target.displayName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-sm font-extrabold">
                                  #{target.seatNumber} {target.displayName}
                                  {target.username === myUsername ? ' (أنت)' : ''}
                                </div>
                                {mafiaPicks.length > 0 && (
                                  <div className="text-[11px] font-bold text-rose-300">
                                    اختاره: {mafiaPicks.join('، ')}
                                  </div>
                                )}
                              </div>
                            </div>

                            <span className="shrink-0 text-xs font-black text-[#FFC928]">
                              {isSelected ? 'محدد ✓' : myRole === 'doctor' ? 'حماية' : myRole === 'detective' ? 'فحص' : 'استهداف'}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {myRole === 'detective' && privateState.detectiveClues.length > 0 && (
                <div className="mt-4 rounded-xl border border-sky-500/35 bg-sky-950/30 p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                    <Search className="h-4 w-4" />
                    <span>نتائج تحقيقاتك السرية:</span>
                  </div>
                  <div className="space-y-1.5">
                    {privateState.detectiveClues.map((clue, i) => (
                      <div key={i} className="flex items-center justify-between text-xs font-bold">
                        <span className="text-zinc-200">
                          الليلة {clue.round}: {clue.targetName}
                        </span>
                        <span className={clue.isMafia ? 'text-rose-400' : 'text-emerald-400'}>
                          {clue.isMafia ? '⚠️ من المافيا!' : '✓ بريء (ليس مافيا)'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Phase: Day Discussion (Mafia & Imposter) */}
          {room.phase === 'day' && (
            <div className="space-y-4">
              {/* Mafia Dawn Forensic Clues Box */}
              {!isImposterGame && room.dawnClues.length > 0 && (
                <div className="rounded-2xl border border-[#FFC928]/35 bg-[#141418]/95 p-4 shadow-xl">
                  <div className="mb-2.5 flex items-center gap-2 text-sm font-black text-[#FFC928]">
                    <FileSearch className="h-4 w-4" />
                    <span>ملف الأدلة الجنائية (لماذا تشك بأحدهم؟)</span>
                  </div>
                  <div className="space-y-2">
                    {room.dawnClues.map((clue) => (
                      <div
                        key={clue.id}
                        className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-xs sm:text-sm"
                      >
                        <div className="font-black text-[#FFC928]">
                          الليلة {clue.round} · {clue.title}
                        </div>
                        <p className="mt-1 leading-relaxed text-zinc-200">{clue.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Imposter Hints Board + Interrogation Prompt */}
              {isImposterGame && (
                <div className="space-y-3 rounded-2xl border border-[#FFC928]/35 bg-[#141418]/95 p-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-black text-[#FFC928]">
                      <Lightbulb className="h-4 w-4" />
                      <span>لوحة التلميحات — الجولة {room.round}</span>
                    </div>
                    <span className="text-xs text-zinc-400">{room.activeCategoryLabel}</span>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {currentRoundHints.map((hint) => (
                      <div
                        key={`${hint.username}_${hint.round}`}
                        className="rounded-xl border border-white/10 bg-[#1d1d24] px-3.5 py-2.5"
                      >
                        <div className="text-xs font-extrabold text-[#FFC928]">{hint.displayName}</div>
                        <div className="mt-1 text-sm font-bold text-white">&quot;{hint.text}&quot;</div>
                      </div>
                    ))}
                  </div>

                  {room.imposterPrompt && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-950/25 px-3.5 py-2.5 text-xs font-bold text-rose-200">
                      <span className="text-[#FFC928]">سؤال للمواجهة: </span>
                      {room.imposterPrompt}
                    </div>
                  )}
                </div>
              )}

              {/* Players & Suspicion / Accuse Panel */}
              <div className="rounded-2xl border border-white/10 bg-[#141418]/95 p-5 shadow-xl">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-black text-[#FFC928]">
                    اللاعبون في النقاش — اضغط &quot;شكّيت فيه&quot; لبناء الحجة
                  </h3>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {room.players.map((p) => {
                    const isSelf = p.username === myUsername;
                    const count = suspicionCounts[p.username] || 0;
                    const isPicking = accuseTarget?.username === p.username;

                    return (
                      <div
                        key={p.username}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                          !p.alive
                            ? 'border-white/5 bg-black/50 opacity-55'
                            : count >= 2
                            ? 'border-rose-500/60 bg-rose-950/25'
                            : 'border-white/10 bg-[#1d1d24]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {p.avatar ? (
                            <img
                              src={p.avatar}
                              alt={p.displayName}
                              className="h-9 w-9 shrink-0 rounded-full border border-[#FFC928]/50 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FFC928]/50 bg-[#90002F] text-sm font-black text-[#FFC928]">
                              {getInitialsAvatar(p.displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-latin text-xs font-black text-[#FFC928]">
                                #{p.seatNumber}
                              </span>
                              <span className="truncate text-sm font-bold text-white">
                                {p.displayName}
                                {isSelf ? ' (أنت)' : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                              <span>
                                {p.alive ? (p.online ? 'حي' : 'يعيد الاتصال') : 'خارج الجولة ☠️'}
                              </span>
                              {count > 0 && p.alive && (
                                <span className="font-black text-rose-400 tabular-nums">
                                  · شكوك: {count}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {p.micActive && p.alive && <Mic className="h-4 w-4 text-emerald-400" />}
                          {myAlive && p.alive && !isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setAccuseTarget(
                                  isPicking ? null : { username: p.username, displayName: p.displayName }
                                )
                              }
                              className={`min-h-[38px] rounded-lg px-2.5 text-xs font-black transition ${
                                isPicking
                                  ? 'bg-[#FFC928] text-black'
                                  : 'border border-rose-500/45 bg-rose-950/60 text-rose-200 hover:bg-rose-900'
                              }`}
                            >
                              شكّيت فيه
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Accusation Reason Picker */}
                {accuseTarget && (
                  <div className="mt-4 rounded-xl border border-[#FFC928]/45 bg-black/70 p-4">
                    <div className="mb-2.5 flex items-center justify-between text-xs font-black text-[#FFC928]">
                      <span>ما سبب شكّك في {accuseTarget.displayName}؟</span>
                      <button
                        type="button"
                        onClick={() => setAccuseTarget(null)}
                        className="text-zinc-400 hover:text-white"
                      >
                        إلغاء
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {accuseReasons.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => {
                            onAccuse(accuseTarget.username, reason);
                            setAccuseTarget(null);
                          }}
                          className="min-h-[40px] rounded-lg border border-white/15 bg-[#1d1d24] px-3 py-2 text-right text-xs font-bold text-zinc-100 transition hover:border-[#FFC928] hover:text-[#FFC928]"
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active Accusations Feed */}
                {room.accusations.length > 0 && (
                  <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>الشكوك المسجّلة الآن:</span>
                    </div>
                    {room.accusations.map((acc) => (
                      <div
                        key={acc.id}
                        className="rounded-lg bg-black/50 px-3 py-2 text-xs text-zinc-200"
                      >
                        <strong className="text-[#FFC928]">{acc.accuserName}</strong> يشك في{' '}
                        <strong className="text-rose-300">{acc.targetName}</strong> — السبب: {acc.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Public Voting History Trail */}
              {room.voteHistory.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#141418]/95 p-4 shadow-xl">
                  <div className="mb-2.5 flex items-center gap-2 text-sm font-black text-[#FFC928]">
                    <History className="h-4 w-4" />
                    <span>سجل التصويت السابق (لمعرفة من حمى من)</span>
                  </div>
                  <div className="space-y-2.5">
                    {room.voteHistory.map((hist) => (
                      <div key={hist.round} className="rounded-xl border border-white/10 bg-black/50 p-3 text-xs">
                        <div className="font-black text-white">الجولة {hist.round}:</div>
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-zinc-300">
                          {hist.votes.map((v) => (
                            <span key={v.voterUsername}>
                              <strong className="text-[#FFC928]">{v.voterName}</strong> ←{' '}
                              <span className={v.targetUsername === 'skip' ? 'text-zinc-400' : 'text-rose-300'}>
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

          {/* Phase: Voting Panel */}
          {room.phase === 'voting' && (
            <div className="rounded-2xl border border-rose-500/35 bg-[#141418]/95 p-5 shadow-xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-[#FFC928]">
                  {isImposterGame
                    ? 'صوّت على من تظن أنه الإمبوستر (برا السالفة):'
                    : 'صوّت على من تريد طرده من المدينة:'}
                </h3>
                <span className="text-xs font-bold text-zinc-300 tabular-nums">
                  تم التصويت: {Object.values(room.votesSummary).reduce((a, b) => a + b, 0) + room.skipVotes} /{' '}
                  {alivePlayers.length}
                </span>
              </div>

              {!myAlive && (
                <div className="mb-3 rounded-xl bg-black/50 p-3 text-center text-xs font-bold text-zinc-400">
                  أنت متفرج الآن ولا يمكنك التصويت.
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2">
                {alivePlayers.map((target) => {
                  const votesForTarget = room.votesSummary[target.username] || 0;
                  const iVotedHere = privateState.dayVoteChoice === target.username;
                  return (
                    <button
                      key={target.username}
                      type="button"
                      disabled={!myAlive}
                      onClick={() => onCastVote(target.username)}
                      className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl border p-3 text-right transition active:scale-[0.98] ${
                        iVotedHere
                          ? 'border-[#FFC928] bg-[#FFC928]/20 text-white'
                          : 'border-white/10 bg-[#1e1e26] text-zinc-100 hover:border-rose-400/60'
                      } disabled:cursor-default disabled:opacity-75`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {target.avatar ? (
                          <img
                            src={target.avatar}
                            alt={target.displayName}
                            className="h-9 w-9 shrink-0 rounded-full border border-[#FFC928]/60 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FFC928]/60 bg-[#90002F] text-sm font-black text-[#FFC928]">
                            {getInitialsAvatar(target.displayName)}
                          </div>
                        )}
                        <span className="truncate text-sm font-extrabold">
                          #{target.seatNumber} {target.displayName}
                          {target.username === myUsername ? ' (أنت)' : ''}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {votesForTarget > 0 && (
                          <span className="rounded-lg bg-rose-600/80 px-2 py-0.5 font-latin text-xs font-black text-white tabular-nums">
                            {votesForTarget}
                          </span>
                        )}
                        {iVotedHere && <CheckCircle2 className="h-4 w-4 text-[#FFC928]" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {myAlive && (
                <button
                  type="button"
                  onClick={() => onCastVote('skip')}
                  className={`mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border text-sm font-extrabold transition ${
                    privateState.dayVoteChoice === 'skip'
                      ? 'border-[#FFC928] bg-[#FFC928] text-black'
                      : 'border-white/15 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                  }`}
                >
                  <FastForward className="h-4 w-4" />
                  تخطي التصويت ({room.skipVotes})
                </button>
              )}
            </div>
          )}

          {/* Phase: Caught Imposter Last-Chance Word Guess */}
          {isImposterGame && room.phase === 'imposter_guess' && (
            <div className="rounded-2xl border border-rose-500/50 bg-[#141418]/95 p-5 text-center shadow-xl">
              <Sparkles className="mx-auto mb-2 h-9 w-9 text-[#FFC928]" />
              {myImposterRole === 'imposter' && !myAlive ? (
                <>
                  <h3 className="text-lg font-black text-[#FFC928]">
                    كشفوك! لكن لا تزال فرصتك لسرقة الفوز!
                  </h3>
                  <p className="mt-1 text-xs font-bold text-zinc-300">
                    اختر الكلمة السرية الصحيحة من فئة ({room.activeCategoryLabel}) خلال {timerSeconds} ثانية:
                  </p>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {room.imposterGuessOptions.map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => onGuessWord(word)}
                        className="min-h-[48px] rounded-xl border border-[#FFC928]/45 bg-black/70 px-4 text-sm font-black text-white transition hover:bg-[#FFC928] hover:text-black active:scale-[0.98]"
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-black text-[#FFC928]">
                    تم كشف الإمبوستر ({room.caughtImposterName})!
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-200">
                    يحاول الآن تخمين الكلمة السرية من بين 6 كلمات خلال{' '}
                    <span className="font-black text-[#FFC928] tabular-nums">{timerSeconds}</span> ثانية ليسرق الفوز!
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Public Room Chat / Spectator Chat */}
        <div className="flex h-[420px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418]/95 shadow-xl lg:col-span-5 lg:h-[580px]">
          <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#FFC928]">
              <MessageSquare className="h-4 w-4" />
              <span>{myAlive || room.phase === 'gameover' ? 'شات الغرفة' : 'شات الغرفة والمتفرجين'}</span>
            </div>
            {!isImposterGame && room.phase === 'night' && myAlive && (
              <span className="text-xs font-bold text-indigo-300">مغلق ليلاً</span>
            )}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
            {displayMessages.map((msg) => {
              if (msg.channel === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-[92%] rounded-lg border border-[#FFC928]/20 bg-[#FFC928]/10 px-3 py-1.5 text-center text-xs font-bold text-[#FFC928]"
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
                        ? 'border-zinc-600 bg-zinc-900 text-zinc-300'
                        : mine
                        ? 'border-[#FFC928]/40 bg-[#90002F] text-white'
                        : 'border-white/10 bg-[#22222b] text-zinc-100'
                    }`}
                  >
                    <div className="mb-0.5 text-[11px] font-bold text-[#FFC928]/90">
                      {mine ? 'أنت' : msg.senderName}
                    </div>
                    <div className="break-words leading-relaxed">{msg.text}</div>
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="flex gap-2 border-t border-white/10 bg-black/60 p-3">
            <input
              type="text"
              value={chatText}
              disabled={!isImposterGame && room.phase === 'night' && myAlive}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={
                !isImposterGame && room.phase === 'night' && myAlive
                  ? 'الشات العام مغلق أثناء الليل...'
                  : !myAlive && room.phase !== 'gameover'
                  ? 'رسالة في شات المتفرجين فقط...'
                  : 'ناقش اللاعبين هنا...'
              }
              className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#1b1b22] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FFC928] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isImposterGame && room.phase === 'night' && myAlive}
              aria-label="إرسال"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#FFC928] text-black transition hover:bg-[#ffd54f] active:scale-95 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Floating In-Game Mic Toggle with Voice Level Halo */}
      <div className="fixed bottom-5 left-5 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleMic}
          title={micActive ? 'كتم المايك' : 'تشغيل المايك'}
          aria-label={micActive ? 'كتم المايك' : 'تشغيل المايك'}
          className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 shadow-2xl transition active:scale-95 ${
            micActive
              ? 'border-white bg-[#FFC928] text-black'
              : 'border-[#FFC928] bg-[#141418] text-[#FFC928]'
          }`}
        >
          {micActive && micLevel > 12 && (
            <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-emerald-400/80 animate-ping" />
          )}
          {micActive ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
        </button>

        {needsAudioUnlock && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-600 px-4 text-xs font-black text-white shadow-xl"
          >
            <Volume2 className="h-4 w-4" />
            تفعيل السماعة
          </button>
        )}
      </div>

      {/* 3D Role Card Flip Reveal Overlay (Mafia OR Imposter) */}
      {showRoleModal && (roleInfo || imposterRoleInfo) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm">
          <div className="perspective-1500 w-full max-w-[320px]">
            <div
              className={`preserve-3d relative h-[480px] w-full transition-transform duration-700 ${
                roleCardFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front of Card */}
              <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-[#FFC928] bg-gradient-to-b from-[#1a1a22] to-black p-6 text-center shadow-[0_0_50px_rgba(255,201,40,0.2)]">
                <Shield className="mb-4 h-16 w-16 text-[#FFC928]" />
                <div className="mb-2 text-6xl font-black text-[#FFC928]/25">؟</div>
                <h3 className="text-2xl font-black text-[#FFC928]">
                  {isImposterGame ? 'بطاقتك في إمبوستر زايد' : 'بطاقة دورك السري'}
                </h3>
                <p className="mt-2 text-sm text-zinc-400">
                  تأكد أن لا أحد ينظر إلى شاشتك ثم اضغط لكشف بطاقتك
                </p>
                <button
                  type="button"
                  onClick={onFlipRoleCard}
                  className="mt-6 min-h-[48px] rounded-xl bg-[#FFC928] px-8 text-base font-black text-black shadow-lg transition hover:bg-[#ffd54f]"
                >
                  اكشف بطاقتي
                </button>
              </div>

              {/* Back of Card */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 overflow-hidden rounded-2xl border-2 border-[#FFC928] bg-black shadow-[0_0_50px_rgba(255,201,40,0.25)]">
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
                      <div className="text-xs font-extrabold text-zinc-300">
                        الفئة: <span className="text-[#FFC928]">{room.activeCategoryLabel}</span>
                      </div>
                      <h3
                        className={`mt-1 text-2xl font-black ${
                          myImposterRole === 'imposter' ? 'text-rose-400' : 'text-[#FFC928]'
                        }`}
                      >
                        {imposterRoleInfo.title}
                      </h3>
                      {myImposterRole === 'insider' && privateState.secretWord && (
                        <div className="mt-2.5 rounded-xl border border-[#FFC928] bg-black/80 px-4 py-2.5">
                          <div className="text-[11px] font-bold text-zinc-400">الكلمة السرية هي:</div>
                          <div className="mt-0.5 text-xl font-black text-[#FFC928]">
                            {privateState.secretWord}
                          </div>
                        </div>
                      )}
                      {myImposterRole === 'imposter' && privateState.imposterTeammates.length > 0 && (
                        <div className="mt-2 text-xs font-bold text-rose-300">
                          زميلك الإمبوستر:{' '}
                          {privateState.imposterTeammates
                            .map((u) => room.players.find((p) => p.username === u)?.displayName || u)
                            .join('، ')}
                        </div>
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-zinc-100">
                        {imposterRoleInfo.description}
                      </p>
                    </>
                  ) : (
                    roleInfo && (
                      <>
                        <div className="font-latin text-xs font-black tracking-[0.25em] text-zinc-300">
                          {roleInfo.english}
                        </div>
                        <h3 className="mt-1 text-3xl font-black text-[#FFC928]">{roleInfo.title}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-100">{roleInfo.description}</p>
                      </>
                    )
                  )}

                  <button
                    type="button"
                    onClick={onCloseRoleModal}
                    className="mt-4 min-h-[46px] w-full rounded-xl bg-[#FFC928] text-sm font-black text-black transition hover:bg-[#ffd54f]"
                  >
                    فهمت، إغلاق
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dead Overlay */}
      {!myAlive && !spectatingDead && room.phase !== 'gameover' && room.phase !== 'imposter_guess' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#32000a]/85 p-6 text-center backdrop-blur-sm">
          <div className="mb-3 text-7xl">☠️</div>
          <div className="mb-3 rounded-2xl border border-rose-500 bg-black px-6 py-2.5 text-2xl font-black text-white">
            لقد خرجت من الجولة!
          </div>
          <p className="mb-6 max-w-md text-sm font-bold leading-relaxed text-rose-200">
            {privateState.deathReason || 'تم استبعادك في هذه الجولة.'}
          </p>
          <div className="flex w-full max-w-xs flex-col gap-3">
            <button
              type="button"
              onClick={onSpectateGame}
              className="min-h-[48px] rounded-xl bg-[#FFC928] text-sm font-black text-black"
            >
              متابعة كمتفرج
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="min-h-[48px] rounded-xl bg-[#90002F] text-sm font-black text-white"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {room.phase === 'gameover' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#FFC928] bg-[#141418] p-6 text-center shadow-2xl">
            <Trophy
              className={`mx-auto mb-3 h-12 w-12 ${
                room.winner === 'mafia' || room.winner === 'imposter' ? 'text-rose-500' : 'text-[#FFC928]'
              }`}
            />
            <h2 className="text-2xl font-black text-[#FFC928]">
              {room.winner === 'mafia' && 'فازت المافيا!'}
              {room.winner === 'town' && 'انتصر المواطنون!'}
              {room.winner === 'imposter' && 'فاز الإمبوستر!'}
              {room.winner === 'insiders' && 'فاز اللاعبون (داخل السالفة)!'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-200">{room.lastEventText}</p>

            {isImposterGame && room.secretWordRevealed && (
              <div className="mt-4 rounded-xl border border-[#FFC928]/45 bg-black/60 p-3">
                <div className="text-xs font-bold text-zinc-400">الكلمة السرية كانت ({room.activeCategoryLabel}):</div>
                <div className="mt-1 text-xl font-black text-[#FFC928]">{room.secretWordRevealed}</div>
              </div>
            )}

            <div className="mt-5 space-y-2 text-right">
              <div className="text-xs font-bold text-zinc-400">كشف أدوار جميع اللاعبين:</div>
              {room.players.map((p) => {
                const pRole = !isImposterGame && p.role ? ROLE_META[p.role] : null;
                const pImpRole = isImposterGame && p.imposterRole ? IMPOSTER_ROLE_META[p.imposterRole] : null;
                return (
                  <div
                    key={p.username}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1d1d24] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-latin text-xs font-black text-zinc-400">#{p.seatNumber}</span>
                      <span className="text-sm font-extrabold text-white">{p.displayName}</span>
                      {!p.alive && <span className="text-xs text-rose-400">(خارج)</span>}
                    </div>
                    {pRole && (
                      <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-black ${pRole.badgeBg}`}>
                        {pRole.title}
                      </span>
                    )}
                    {pImpRole && (
                      <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-black ${pImpRole.badgeBg}`}>
                        {pImpRole.title}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {isHost && (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#FFC928] px-4 text-sm font-black text-black transition hover:bg-[#ffd54f]"
                >
                  <RotateCcw className="h-4 w-4" />
                  جولة جديدة (اللوبي)
                </button>
              )}
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#90002F] px-4 text-sm font-black text-white transition hover:bg-[#ad0039]"
              >
                العودة للرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
