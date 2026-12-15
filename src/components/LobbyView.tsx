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
  Send,
  UserMinus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomStatePayload } from '../types.ts';
import { getInitialsAvatar } from '../utils/sound.ts';

interface LobbyViewProps {
  room: RoomStatePayload;
  myUsername: string;
  micActive: boolean;
  mutedPeers: Set<string>;
  onToggleMic: () => void;
  onTogglePeerMute: (username: string) => void;
  onKickPlayer: (username: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function LobbyView({
  room,
  myUsername,
  micActive,
  mutedPeers,
  onToggleMic,
  onTogglePeerMute,
  onKickPlayer,
  onStartGame,
  onLeaveRoom,
  onSendChat,
  onNotify,
}: LobbyViewProps) {
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isHost = room.hostUsername === myUsername;
  const canStart = room.players.length >= 4;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.roomMessages.length]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      onNotify(`تم نسخ كود الغرفة: ${room.code}`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(`كود الغرفة: ${room.code}`);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 lg:grid-cols-12">
      {/* Left/Main Column: Room Header + Players Roster */}
      <div className="space-y-4 lg:col-span-7">
        {/* Room Code & Controls Card */}
        <div className="rounded-2xl border border-[#FFC928]/35 bg-[#141418]/95 p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-zinc-400">كود الغرفة</div>
              <div className="mt-1 flex items-center gap-3">
                <span className="font-latin text-3xl font-black tracking-[0.2em] text-[#FFC928]">
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FFC928]/40 bg-black/50 px-3 text-xs font-bold text-[#FFC928] transition hover:bg-[#FFC928]/15"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'تم النسخ' : 'نسخ الكود'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleMic}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-extrabold transition active:scale-95 ${
                  micActive
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                    : 'border border-white/15 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {micActive ? 'المايك مفتوح' : 'تشغيل المايك'}
              </button>

              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 text-sm font-bold text-rose-200 transition hover:bg-rose-900/70"
              >
                <LogOut className="h-4 w-4" />
                مغادرة
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-xs sm:text-sm">
            <span className="font-bold text-zinc-300">
              اللاعبون المتواجدون:{' '}
              <span className="font-black text-[#FFC928]">{room.players.length}</span> / 14
            </span>
            <span className={canStart ? 'font-bold text-emerald-400' : 'font-bold text-amber-300'}>
              {canStart
                ? 'الغرفة جاهزة للبدء!'
                : `مطلوب ${4 - room.players.length} لاعبين إضافيين للبدء (الحد الأدنى 4)`}
            </span>
          </div>
        </div>

        {/* Players List */}
        <div className="rounded-2xl border border-white/10 bg-[#141418]/95 p-5 shadow-xl">
          <h2 className="mb-3 text-base font-extrabold text-[#FFC928]">قائمة اللاعبين في اللوبي</h2>
          <div className="space-y-2.5">
            {room.players.map((player) => {
              const isSelf = player.username === myUsername;
              const isPeerMuted = mutedPeers.has(player.username);

              return (
                <div
                  key={player.username}
                  className={`flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1d1d24] p-3 transition ${
                    !player.online ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {player.avatar ? (
                      <img
                        src={player.avatar}
                        alt={player.displayName}
                        className="h-11 w-11 shrink-0 rounded-full border-2 border-[#FFC928] object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#FFC928] bg-[#90002F] text-base font-black text-[#FFC928]">
                        {getInitialsAvatar(player.displayName)}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-white sm:text-base">
                          {player.displayName}
                          {isSelf ? ' (أنت)' : ''}
                        </span>
                        {player.isHost && (
                          <span
                            title="مضيف الغرفة"
                            className="inline-flex items-center gap-1 rounded-md bg-[#FFC928]/20 px-1.5 py-0.5 text-[11px] font-bold text-[#FFC928]"
                          >
                            <Crown className="h-3.5 w-3.5" />
                            مضيف
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                        <span className="font-latin">@{player.username}</span>
                        <span>·</span>
                        <span className={player.online ? 'font-bold text-emerald-400' : 'font-bold text-rose-400'}>
                          {player.online ? 'متصل' : 'يعيد الاتصال...'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Voice & Host Controls */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      title={player.micActive ? 'المايك مفتوح' : 'المايك مكتوم'}
                      className={`flex h-10 w-10 items-center justify-center rounded-full ${
                        player.micActive
                          ? 'bg-emerald-600/25 text-emerald-400'
                          : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {player.micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    </span>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => onTogglePeerMute(player.username)}
                        title={isPeerMuted ? 'إلغاء كتم صوته' : 'كتم صوته لديك'}
                        aria-label={isPeerMuted ? 'إلغاء كتم صوت اللاعب' : 'كتم صوت اللاعب'}
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition ${
                          isPeerMuted
                            ? 'bg-rose-600/25 text-rose-400 hover:bg-rose-600/40'
                            : 'bg-[#FFC928]/15 text-[#FFC928] hover:bg-[#FFC928]/25'
                        }`}
                      >
                        {isPeerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>
                    )}

                    {isHost && !isSelf && (
                      <button
                        type="button"
                        onClick={() => onKickPlayer(player.username)}
                        title="طرد من اللوبي"
                        aria-label="طرد اللاعب من اللوبي"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-800 text-zinc-300 transition hover:bg-rose-900 hover:text-white"
                      >
                        <UserMinus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={onStartGame}
              disabled={!canStart}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC928] px-5 text-base font-black text-black shadow-lg transition hover:bg-[#ffd54f] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-5 w-5 fill-current" />
              ابدأ اللعبة الآن
            </button>
          ) : (
            <div className="mt-5 rounded-xl border border-[#FFC928]/25 bg-black/40 p-3.5 text-center text-sm font-bold text-[#FFC928]">
              في انتظار مضيف الغرفة لبدء الجولة...
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Live Lobby Chat */}
      <div className="flex h-[440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418]/95 shadow-xl lg:col-span-5 lg:h-[560px]">
        <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#FFC928]">
            <MessageSquare className="h-4 w-4" />
            <span>شات الغرفة المباشر</span>
          </div>
          <span className="text-xs text-zinc-400">{room.roomMessages.length} رسالة</span>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {room.roomMessages.map((msg) => {
            if (msg.channel === 'system') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-[90%] rounded-lg border border-[#FFC928]/20 bg-[#FFC928]/10 px-3 py-1.5 text-center text-xs font-bold text-[#FFC928]"
                >
                  {msg.text}
                </div>
              );
            }
            const mine = msg.senderUsername === myUsername;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                    mine
                      ? 'border-r-2 border-[#FFC928] bg-[#90002F] text-white'
                      : 'border-l-2 border-[#FFC928] bg-[#22222b] text-zinc-100'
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
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleChatSubmit} className="flex gap-2 border-t border-white/10 bg-black/60 p-3">
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="اكتب رسالة للاعبين..."
            className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#1b1b22] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FFC928] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="إرسال رسالة"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#FFC928] text-black transition hover:bg-[#ffd54f] active:scale-95"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
