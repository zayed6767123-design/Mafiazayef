import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { RefreshCw } from 'lucide-react';
import { AuthView, HomeView } from './components/AuthHomeViews.tsx';
import { GameView } from './components/GameView.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import {
  AboutModal,
  DMDrawer,
  FriendsModal,
  MafiaChatModal,
  QrShareModal,
  RulesModal,
  SearchUsersModal,
  SettingsModal,
} from './components/ModalsAndDrawers.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useVoiceChat } from './hooks/useVoiceChat.ts';
import type {
  DetectiveClue,
  DirectMessage,
  PrivateGameStatePayload,
  PublicUser,
  RoomStatePayload,
} from './types.ts';
import { playGameSound } from './utils/sound.ts';

type ActiveModal = 'about' | 'settings' | 'rules' | 'friends' | 'search' | 'qr' | null;

const INITIAL_PRIVATE_STATE: PrivateGameStatePayload = {
  role: null,
  mafiaTeammates: [],
  mafiaVotes: {},
  nightChoice: null,
  dayVoteChoice: null,
  detectiveClues: [],
  mafiaMessages: [],
  spectatorMessages: [],
  deathReason: null,
};

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [privateState, setPrivateState] = useState<PrivateGameStatePayload>(INITIAL_PRIVATE_STATE);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  const [globalMute, setGlobalMute] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showMafiaChat, setShowMafiaChat] = useState(false);

  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleCardFlipped, setRoleCardFlipped] = useState(false);
  const [spectatingDead, setSpectatingDead] = useState(false);

  // DM state
  const [dmOpen, setDmOpen] = useState(false);
  const [selectedDmPeer, setSelectedDmPeer] = useState<{
    username: string;
    displayName: string;
    avatar: string;
  } | null>(null);
  const [dmThreads, setDmThreads] = useState<Record<string, DirectMessage[]>>({});
  const [unreadDmCount, setUnreadDmCount] = useState(0);

  // Toast notification
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevRoundRef = useRef<number>(0);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const globalMuteRef = useRef(globalMute);
  globalMuteRef.current = globalMute;

  // Voice Chat Hook
  const voice = useVoiceChat({
    socket,
    token,
    myUsername: user?.username || null,
    roomCode: room?.code || null,
    players: room?.players || [],
    globalMute,
    onNotify: showToast,
  });

  // Connect Socket.IO whenever authenticated token changes
  useEffect(() => {
    if (!token || !user) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      setReconnecting(false);
      return;
    }

    const s = io({
      auth: { token },
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });

    setSocket(s);

    s.on('connect', () => {
      setReconnecting(false);
    });

    s.on('disconnect', () => {
      setReconnecting(true);
    });

    s.io.on('reconnect_attempt', () => {
      setReconnecting(true);
    });

    s.on('connect_error', (err) => {
      if (err.message === 'UNAUTHORIZED') {
        setReconnecting(false);
        setToken(null);
        setUser(null);
        setRoom(null);
        showToast('انتهت جلسة الدخول، يرجى تسجيل الدخول مجدداً.', true);
      } else {
        setReconnecting(true);
      }
    });

    s.on('room:state', (nextRoom: RoomStatePayload) => {
      setRoom(nextRoom);
    });

    s.on('game:private-state', (nextPrivate: PrivateGameStatePayload) => {
      setPrivateState(nextPrivate);
    });

    s.on('room:kicked', () => {
      setRoom(null);
      setPrivateState(INITIAL_PRIVATE_STATE);
      showToast('تم إخراجك من الغرفة بواسطة المضيف.', true);
    });

    s.on('chat:error', (payload: { error?: string }) => {
      if (payload?.error) showToast(payload.error, true);
    });

    s.on('dm:receive', (payload: { message: DirectMessage; senderDisplayName: string }) => {
      const msg = payload.message;
      const peer = msg.from === user.username ? msg.to : msg.from;
      setDmThreads((prev) => {
        const list = prev[peer] || [];
        if (list.some((x) => x.id === msg.id)) return prev;
        return { ...prev, [peer]: [...list, msg] };
      });
      if (msg.from !== user.username) {
        playGameSound('msg', globalMuteRef.current);
        setUnreadDmCount((c) => c + 1);
        showToast(`رسالة خاصة جديدة من ${payload.senderDisplayName}`);
      }
    });

    return () => {
      s.disconnect();
    };
  }, [token, user?.username, showToast]);

  // Live countdown ticker synced with server phaseEndsAt
  useEffect(() => {
    if (!room?.phaseEndsAt) {
      setTimerSeconds(0);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((room.phaseEndsAt! - Date.now()) / 1000));
      setTimerSeconds(left);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [room?.phaseEndsAt]);

  // Phase transition sound & role reveal card automation
  useEffect(() => {
    if (!room) {
      prevPhaseRef.current = null;
      prevRoundRef.current = 0;
      setSpectatingDead(false);
      setShowMafiaChat(false);
      setShowRoleModal(false);
      return;
    }

    const phaseChanged = prevPhaseRef.current !== room.phase || prevRoundRef.current !== room.round;
    if (phaseChanged) {
      prevPhaseRef.current = room.phase;
      prevRoundRef.current = room.round;

      if (room.phase === 'reveal') {
        setSpectatingDead(false);
        setRoleCardFlipped(false);
        setShowRoleModal(true);
        playGameSound('reveal', globalMute);
      } else if (room.phase === 'night') {
        setShowRoleModal(false);
        playGameSound('night', globalMute);
      } else if (room.phase === 'day') {
        setShowMafiaChat(false);
        playGameSound('day', globalMute);
      } else if (room.phase === 'voting') {
        playGameSound('vote', globalMute);
      } else if (room.phase === 'gameover') {
        setShowMafiaChat(false);
        const myRole = privateState.role;
        const won =
          (room.winner === 'mafia' && myRole === 'mafia') ||
          (room.winner === 'town' && myRole !== 'mafia');
        playGameSound(won ? 'win' : 'lose', globalMute);
      } else if (room.phase === 'lobby') {
        setSpectatingDead(false);
        setShowRoleModal(false);
        setShowMafiaChat(false);
      }
    }
  }, [room?.phase, room?.round, room?.winner, privateState.role, globalMute, room]);

  // Actions
  const handleCreateRoom = () => {
    if (!socket) return;
    setBusy(true);
    socket.emit('room:create', {}, (res: { ok: boolean; error?: string }) => {
      setBusy(false);
      if (!res?.ok) {
        showToast(res?.error || 'تعذر إنشاء الغرفة.', true);
      }
    });
  };

  const handleJoinRoom = (code: string) => {
    if (!socket) return;
    setBusy(true);
    socket.emit('room:join', { code }, (res: { ok: boolean; error?: string }) => {
      setBusy(false);
      if (!res?.ok) {
        showToast(res?.error || 'تعذر الانضمام للغرفة.', true);
      }
    });
  };

  const handleLeaveRoom = () => {
    voice.stopMicAndPeers();
    socket?.emit('room:leave', {}, () => {
      setRoom(null);
      setPrivateState(INITIAL_PRIVATE_STATE);
    });
  };

  const handleStartGame = () => {
    socket?.emit('game:start', {}, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        showToast(res?.error || 'تعذر بدء اللعبة.', true);
      }
    });
  };

  const handleNightAction = (targetUsername: string) => {
    socket?.emit(
      'game:night-action',
      { targetUsername },
      (res: { ok: boolean; error?: string; clue?: DetectiveClue }) => {
        if (!res?.ok) {
          showToast(res?.error || 'تعذر تنفيذ المهارة.', true);
          return;
        }
        if (res.clue) {
          showToast(
            res.clue.isMafia
              ? `نتيجة التحقيق: ${res.clue.targetName} من المافيا!`
              : `نتيجة التحقيق: ${res.clue.targetName} بريء.`,
            res.clue.isMafia
          );
        } else {
          showToast('تم تسجيل اختيارك الليلي بنجاح.');
        }
      }
    );
  };

  const handleCastVote = (targetUsername: string) => {
    socket?.emit('game:vote', { targetUsername }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        showToast(res?.error || 'تعذر تسجيل الصوت.', true);
      } else {
        playGameSound('vote', globalMute);
      }
    });
  };

  const handleLogout = () => {
    voice.stopMicAndPeers();
    socket?.disconnect();
    setActiveModal(null);
    setRoom(null);
    setPrivateState(INITIAL_PRIVATE_STATE);
    setUser(null);
    setToken(null);
    showToast('تم تسجيل الخروج بنجاح.');
  };

  const handleOpenDMDrawer = () => {
    setUnreadDmCount(0);
    setDmOpen(true);
  };

  const handleOpenDMWith = (peer: { username: string; displayName: string; avatar: string }) => {
    setUnreadDmCount(0);
    setSelectedDmPeer(peer);
    setDmOpen(true);
  };

  const handleSendDM = (to: string, text: string) => {
    socket?.emit('dm:send', { to, text }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) {
        showToast(res?.error || 'فشل إرسال الرسالة.', true);
      }
    });
  };

  const refreshFriends = async () => {
    if (!token) return;
    const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      if (data?.user) setUser(data.user);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        user={user}
        inRoom={Boolean(room)}
        globalMute={globalMute}
        unreadDmCount={unreadDmCount}
        onToggleMute={() => setGlobalMute((m) => !m)}
        onOpenModal={(m) => setActiveModal(m)}
        onGoHome={handleLeaveRoom}
      />

      {/* Reconnect Banner */}
      {reconnecting && user && (
        <div className="sticky top-14 z-30 flex items-center justify-center gap-2 bg-amber-400 px-4 py-2 text-xs font-black text-black shadow-lg">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>جاري إعادة الاتصال بالخادم واستعادة الغرفة...</span>
        </div>
      )}

      {/* Main Content Views */}
      <main className="flex-1">
        {!user || !token ? (
          <AuthView
            onAuthSuccess={(newToken, loggedUser) => {
              setToken(newToken);
              setUser(loggedUser);
            }}
            onNotify={showToast}
          />
        ) : !room ? (
          <HomeView
            user={user}
            initialRoomCode={
              typeof window !== 'undefined'
                ? (new URLSearchParams(window.location.search).get('room') || '').toUpperCase()
                : ''
            }
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            busy={busy}
          />
        ) : room.phase === 'lobby' ? (
          <LobbyView
            room={room}
            myUsername={user.username}
            micActive={voice.micActive}
            mutedPeers={voice.mutedPeers}
            onToggleMic={voice.toggleMic}
            onTogglePeerMute={voice.togglePeerMute}
            onKickPlayer={(targetUsername) => socket?.emit('room:kick', { targetUsername })}
            onStartGame={handleStartGame}
            onLeaveRoom={handleLeaveRoom}
            onSendChat={(text) => socket?.emit('chat:room', { text })}
            onNotify={showToast}
          />
        ) : (
          <GameView
            room={room}
            privateState={privateState}
            myUsername={user.username}
            timerSeconds={timerSeconds}
            micActive={voice.micActive}
            showRoleModal={showRoleModal}
            roleCardFlipped={roleCardFlipped}
            spectatingDead={spectatingDead}
            onFlipRoleCard={() => setRoleCardFlipped(true)}
            onCloseRoleModal={() => setShowRoleModal(false)}
            onOpenRoleModal={() => {
              setRoleCardFlipped(true);
              setShowRoleModal(true);
            }}
            onToggleMic={voice.toggleMic}
            onNightAction={handleNightAction}
            onSkipDay={() => socket?.emit('game:skip-day')}
            onCastVote={handleCastVote}
            onSendRoomChat={(text) => socket?.emit('chat:room', { text })}
            onOpenDM={handleOpenDMDrawer}
            onOpenMafiaChat={() => setShowMafiaChat(true)}
            onSpectateGame={() => setSpectatingDead(true)}
            onPlayAgain={() => socket?.emit('room:play-again')}
            onLeaveRoom={handleLeaveRoom}
          />
        )}
      </main>

      {/* Modals & Drawers */}
      {activeModal === 'about' && (
        <AboutModal onClose={() => setActiveModal(null)} onNotify={showToast} />
      )}
      {activeModal === 'rules' && <RulesModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'qr' && (
        <QrShareModal
          roomCode={room?.code || null}
          onClose={() => setActiveModal(null)}
          onNotify={showToast}
        />
      )}

      {activeModal === 'settings' && user && token && (
        <SettingsModal
          user={user}
          token={token}
          onUpdateUser={(nextUser, nextToken) => {
            setUser(nextUser);
            if (nextToken) setToken(nextToken);
          }}
          onLogout={handleLogout}
          onClose={() => setActiveModal(null)}
          onNotify={showToast}
        />
      )}

      {activeModal === 'friends' && token && (
        <FriendsModal
          token={token}
          onOpenDMWith={handleOpenDMWith}
          onFriendsChanged={refreshFriends}
          onClose={() => setActiveModal(null)}
          onNotify={showToast}
        />
      )}

      {activeModal === 'search' && token && (
        <SearchUsersModal
          token={token}
          onOpenDMWith={handleOpenDMWith}
          onFriendsChanged={refreshFriends}
          onClose={() => setActiveModal(null)}
          onNotify={showToast}
        />
      )}

      {showMafiaChat && user && privateState.role === 'mafia' && (
        <MafiaChatModal
          messages={privateState.mafiaMessages}
          myUsername={user.username}
          onSend={(text) => socket?.emit('chat:mafia', { text })}
          onClose={() => setShowMafiaChat(false)}
        />
      )}

      {user && token && (
        <DMDrawer
          open={dmOpen}
          token={token}
          myUsername={user.username}
          selectedPeer={selectedDmPeer}
          onSelectPeer={setSelectedDmPeer}
          messagesByPeer={dmThreads}
          onLoadedThread={(peerUsername, msgs) =>
            setDmThreads((prev) => ({ ...prev, [peerUsername]: msgs }))
          }
          onSendDM={handleSendDM}
          onClose={() => setDmOpen(false)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 z-[100] w-[90%] max-w-sm -translate-x-1/2 rounded-xl border px-4 py-3 text-center text-sm font-extrabold shadow-2xl transition ${
            toast.isError
              ? 'border-rose-500 bg-rose-950/95 text-rose-200'
              : 'border-[#FFC928] bg-[#141418]/95 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
