import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Send,
  Share2,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IMPOSTER_CATEGORY_LABELS, type ImposterCategoryId } from '../data/imposterWords.ts';
import { useLang } from '../i18n.tsx';
import type { RoomStatePayload } from '../types.ts';
import { getInitialsAvatar } from '../utils/sound.ts';

interface LobbyViewProps {
  room: RoomStatePayload;
  myUsername: string;
  micActive: boolean;
  micLevel: number;
  needsAudioUnlock: boolean;
  connectedPeersCount: number;
  mutedPeers: Set<string>;
  onToggleMic: () => void;
  onUnlockAudio: () => void;
  onReconnectVoice: () => void;
  onTogglePeerMute: (username: string) => void;
  onKickPlayer: (username: string) => void;
  onUpdateImposterSettings: (settings: {
    imposterCategory?: ImposterCategoryId;
    imposterCountSetting?: 1 | 2;
  }) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function LobbyView({
  room,
  myUsername,
  micActive,
  micLevel,
  needsAudioUnlock,
  connectedPeersCount,
  mutedPeers,
  onToggleMic,
  onUnlockAudio,
  onReconnectVoice,
  onTogglePeerMute,
  onKickPlayer,
  onUpdateImposterSettings,
  onStartGame,
  onLeaveRoom,
  onSendChat,
  onNotify,
}: LobbyViewProps) {
  const { tr } = useLang();
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<'players' | 'chat'>('players');
  const [seenMsgCount, setSeenMsgCount] = useState(room.roomMessages.length);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isHost = room.hostUsername === myUsername;
  const isImposter = room.gameType === 'imposter';
  const minPlayers = isImposter ? 3 : 4;
  const maxPlayers = isImposter ? 12 : 14;
  const canStart = room.players.length >= minPlayers;

  const unreadChat = mobileTab === 'chat' ? 0 : Math.max(0, room.roomMessages.length - seenMsgCount);

  useEffect(() => {
    if (mobileTab === 'chat') {
      setSeenMsgCount(room.roomMessages.length);
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.roomMessages.length, mobileTab]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin.replace('https://ais-dev-', 'https://ais-pre-')}/?room=${encodeURIComponent(room.code)}`
      : '';

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      onNotify(tr(`تم نسخ كود الغرفة: ${room.code}`, `Room code copied: ${room.code}`));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(tr(`كود الغرفة: ${room.code}`, `Room code: ${room.code}`));
    }
  };

  const handleShareRoom = async () => {
    const shareTitle = isImposter
      ? tr('انضم لغرفة إمبوستر', 'Join Imposter Room')
      : tr('انضم لغرفة المافيا', 'Join Mafia Room');
    const shareText = tr(
      `انضم معي في لعبة ${isImposter ? 'إمبوستر' : 'المافيا'}! كود الغرفة: ${room.code}`,
      `Join my ${isImposter ? 'Imposter' : 'Mafia'} match! Room code: ${room.code}`
    );

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${inviteUrl}`);
      onNotify(tr('تم نسخ رابط الدعوة لمشاركته مع أصدقائك!', 'Invite link copied to share!'));
    } catch {
      onNotify(inviteUrl);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-3 pb-24 sm:px-4 sm:py-5 lg:pb-8">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-3 lg:col-span-7">
          {/* Compact Room Header */}
          <div className="rounded-2xl border border-white/10 bg-[#121927]/95 p-3.5 shadow-xl sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-400">
                  {isImposter ? tr('غرفة إمبوستر', 'Imposter Room') : tr('غرفة المافيا', 'Mafia Room')} ·{' '}
                  {tr('كود الغرفة', 'Room Code')}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-latin text-2xl font-black tracking-[0.16em] text-[#34D399] sm:text-3xl">
                    {room.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/10 bg-[#1A2336] px-2.5 text-xs font-bold text-slate-200 transition hover:border-[#10B981]/50 hover:text-[#34D399]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? tr('نُسخ', 'Copied') : tr('نسخ', 'Copy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareRoom()}
                    className="flex min-h-[36px] items-center gap-1 rounded-xl bg-[#10B981]/15 px-3 text-xs font-extrabold text-[#34D399] transition hover:bg-[#10B981]/25"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{tr('دعوة أصدقاء', 'Invite')}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 text-xs font-extrabold text-rose-200 transition hover:bg-rose-900/60"
              >
                <LogOut className="h-4 w-4" />
                <span>{tr('خروج', 'Leave')}</span>
              </button>
            </div>

            {/* Voice Row */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={onToggleMic}
                className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-black transition active:scale-[0.98] sm:flex-none sm:px-4 ${
                  micActive
                    ? 'bg-[#10B981] text-black shadow-md shadow-emerald-950/40'
                    : 'border border-white/10 bg-[#1A2336] text-slate-200 hover:bg-[#232f47]'
                }`}
              >
                {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {micActive ? tr('المايك مفتوح', 'Mic On') : tr('تشغيل المايك', 'Turn On Mic')}
              </button>

              <button
                type="button"
                onClick={onReconnectVoice}
                title={tr('تحديث الصوت', 'Refresh Voice')}
                aria-label={tr('تحديث الصوت', 'Refresh Voice')}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#1A2336] px-3 text-xs font-bold text-[#34D399] transition hover:bg-[#232f47]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{tr('تحديث الصوت', 'Refresh Voice')}</span>
              </button>

              {needsAudioUnlock && (
                <button
                  type="button"
                  onClick={onUnlockAudio}
                  className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-black text-black sm:w-auto"
                >
                  <Volume2 className="h-4 w-4" />
                  {tr('تفعيل السماعة', 'Enable Speaker')}
                </button>
              )}
            </div>

            {micActive && (
              <div className="mt-2.5 flex items-center gap-2.5 text-[11px] text-slate-400">
                <span className="font-bold text-emerald-400">{tr('الصوت:', 'Mic level:')}</span>
                <div className="h-1.5 max-w-[110px] flex-1 overflow-hidden rounded-full bg-[#0A0F1A]">
                  <div
                    className="h-full bg-emerald-400 transition-transform duration-100 ltr:origin-left rtl:origin-right"
                    style={{ transform: `scaleX(${Math.max(0.08, micLevel / 100)})` }}
                  />
                </div>
                <span className="tabular-nums">
                  {tr(`متصلين: ${connectedPeersCount}`, `Connected: ${connectedPeersCount}`)}
                </span>
              </div>
            )}
          </div>

          {/* Mobile Tab Switcher */}
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#121927] p-1 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('players')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-black transition ${
                mobileTab === 'players' ? 'bg-[#10B981] text-black shadow' : 'text-slate-300'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>
                {tr('اللاعبون', 'Players')} ({room.players.length}/{maxPlayers})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileTab('chat');
                setSeenMsgCount(room.roomMessages.length);
              }}
              className={`relative flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-black transition ${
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

          {/* Players & Settings Tab Content */}
          <div className={mobileTab === 'players' ? 'space-y-3' : 'hidden lg:block lg:space-y-3'}>
            {isImposter && (
              <div className="rounded-2xl border border-white/10 bg-[#121927]/95 p-3.5 shadow-xl">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-400">
                      {tr('فئة الكلمات', 'Word Category')}
                    </label>
                    {isHost ? (
                      <select
                        value={room.imposterCategory}
                        onChange={(e) =>
                          onUpdateImposterSettings({ imposterCategory: e.target.value as ImposterCategoryId })
                        }
                        className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#0A0F1A] px-2.5 text-xs font-bold text-white focus:border-[#10B981] focus:outline-none"
                      >
                        {Object.entries(IMPOSTER_CATEGORY_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex min-h-[42px] items-center rounded-xl border border-white/10 bg-[#0A0F1A] px-3 text-xs font-bold text-white">
                        {room.activeCategoryLabel}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-400">
                      {tr('عدد الإمبوستر', 'Imposters')}
                    </label>
                    {isHost ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateImposterSettings({ imposterCountSetting: 1 })}
                          className={`min-h-[42px] rounded-xl text-xs font-black transition ${
                            room.imposterCountSetting === 1
                              ? 'bg-[#10B981] text-black'
                              : 'border border-white/10 bg-[#0A0F1A] text-slate-300'
                          }`}
                        >
                          1
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateImposterSettings({ imposterCountSetting: 2 })}
                          className={`min-h-[42px] rounded-xl text-xs font-black transition ${
                            room.imposterCountSetting === 2
                              ? 'bg-[#F43F5E] text-white'
                              : 'border border-white/10 bg-[#0A0F1A] text-slate-300'
                          }`}
                        >
                          2 (7+)
                        </button>
                      </div>
                    ) : (
                      <div className="flex min-h-[42px] items-center rounded-xl border border-white/10 bg-[#0A0F1A] px-3 text-xs font-bold text-white">
                        {room.imposterCountSetting === 2 && room.players.length >= 7
                          ? tr('2 إمبوستر', '2 Imposters')
                          : tr('1 إمبوستر', '1 Imposter')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#121927]/95 p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between text-xs">
                <h2 className="font-black text-[#34D399]">
                  {tr('اللاعبون', 'Players')} ({room.players.length} / {maxPlayers})
                </h2>
                <span className={canStart ? 'font-bold text-emerald-400' : 'font-bold text-amber-300'}>
                  {canStart
                    ? tr('جاهزون للبدء', 'Ready to start')
                    : tr(
                        `باقي ${minPlayers - room.players.length} للبدء`,
                        `Need ${minPlayers - room.players.length} more`
                      )}
                </span>
              </div>

              <div className="space-y-2">
                {room.players.map((player) => {
                  const isSelf = player.username === myUsername;
                  const isPeerMuted = mutedPeers.has(player.username);

                  return (
                    <div
                      key={player.username}
                      className={`flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1A2336] px-3 py-2.5 ${
                        !player.online ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {player.avatar ? (
                          <img
                            src={player.avatar}
                            alt={player.displayName}
                            className="h-10 w-10 shrink-0 rounded-full border border-[#10B981]/70 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#10B981]/70 bg-[#121927] text-sm font-black text-[#34D399]">
                            {getInitialsAvatar(player.displayName)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-latin text-xs font-black text-slate-400">
                              #{player.seatNumber}
                            </span>
                            <span className="truncate text-sm font-extrabold text-white">
                              {player.displayName}
                              {isSelf ? tr(' (أنت)', ' (You)') : ''}
                            </span>
                            {player.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            <span className={player.online ? 'text-emerald-400' : 'text-rose-400'}>
                              {player.online ? tr('متصل', 'Online') : tr('يعيد الاتصال', 'Reconnecting')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                            player.micActive ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {player.micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                        </span>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onTogglePeerMute(player.username)}
                            aria-label={isPeerMuted ? tr('إلغاء كتم اللاعب', 'Unmute player') : tr('كتم اللاعب', 'Mute player')}
                            className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg transition ${
                              isPeerMuted
                                ? 'bg-rose-600/20 text-rose-400'
                                : 'bg-[#10B981]/15 text-[#34D399]'
                            }`}
                          >
                            {isPeerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                          </button>
                        )}

                        {isHost && !isSelf && (
                          <button
                            type="button"
                            onClick={() => onKickPlayer(player.username)}
                            aria-label={tr('طرد اللاعب', 'Kick player')}
                            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-950 hover:text-rose-300"
                          >
                            <UserMinus className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 hidden lg:block">
                {isHost ? (
                  <button
                    type="button"
                    onClick={onStartGame}
                    disabled={!canStart}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 text-base font-black text-black shadow-lg transition hover:bg-[#34D399] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    {isImposter ? tr('ابدأ جولة إمبوستر الآن', 'Start Imposter Match') : tr('ابدأ لعبة المافيا الآن', 'Start Mafia Match')}
                  </button>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-[#0A0F1A] p-3 text-center text-sm font-bold text-[#34D399]">
                    {tr('في انتظار مضيف الغرفة لبدء الجولة...', 'Waiting for host to start...')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Chat Column */}
        <div
          className={`${
            mobileTab === 'chat' ? 'flex h-[58dvh]' : 'hidden'
          } flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121927]/95 shadow-xl lg:col-span-5 lg:flex lg:h-[560px]`}
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-[#0A0F1A]/75 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#34D399]">
              <MessageSquare className="h-4 w-4" />
              <span>{tr('شات الغرفة', 'Room Chat')}</span>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">{room.roomMessages.length}</span>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {room.roomMessages.map((msg) => {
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
              return (
                <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl border px-3.5 py-2 text-sm ${
                      mine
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
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="flex gap-2 border-t border-white/10 bg-[#0A0F1A]/80 p-2.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={tr('اكتب رسالة للاعبين...', 'Message players...')}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#1A2336] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none"
            />
            <button
              type="submit"
              aria-label={tr('إرسال رسالة', 'Send message')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#10B981] text-black transition hover:bg-[#34D399] active:scale-95"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Mobile Sticky Bottom Start / Status Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0A0F1A]/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
        {isHost ? (
          <button
            type="button"
            onClick={onStartGame}
            disabled={!canStart}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 text-sm font-black text-black shadow-lg transition hover:bg-[#34D399] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" />
            {canStart
              ? isImposter
                ? tr('ابدأ جولة إمبوستر الآن', 'Start Imposter Match')
                : tr('ابدأ لعبة المافيا الآن', 'Start Mafia Match')
              : tr(
                  `مطلوب ${minPlayers - room.players.length} لاعبين إضافيين للبدء`,
                  `Need ${minPlayers - room.players.length} more players to start`
                )}
          </button>
        ) : (
          <div className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#121927] px-4 text-xs font-bold text-[#34D399]">
            {tr(
              `في انتظار ${room.players.find((p) => p.isHost)?.displayName || 'المضيف'} لبدء اللعبة...`,
              `Waiting for ${room.players.find((p) => p.isHost)?.displayName || 'host'} to start...`
            )}
          </div>
        )}
      </div>
    </div>
  );
}
