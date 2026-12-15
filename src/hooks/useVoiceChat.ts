import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { RoomPlayer } from '../types.ts';

interface UseVoiceChatOptions {
  socket: Socket | null;
  token: string | null;
  myUsername: string | null;
  roomCode: string | null;
  players: RoomPlayer[];
  globalMute: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function useVoiceChat({
  socket,
  token,
  myUsername,
  roomCode,
  players,
  globalMute,
  onNotify,
}: UseVoiceChatOptions) {
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [mutedPeers, setMutedPeers] = useState<Set<string>>(new Set());
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [connectedPeersCount, setConnectedPeersCount] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);
  const mutedPeersRef = useRef<Set<string>>(mutedPeers);
  const globalMuteRef = useRef<boolean>(globalMute);
  const meterStopRef = useRef<(() => void) | null>(null);

  mutedPeersRef.current = mutedPeers;
  globalMuteRef.current = globalMute;

  const getAudioContainer = useCallback(() => {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('voice-audio-sink');
    if (!el) {
      el = document.createElement('div');
      el.id = 'voice-audio-sink';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    return el;
  }, []);

  const syncConnectedCount = useCallback(() => {
    let count = 0;
    for (const pc of peersRef.current.values()) {
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        count += 1;
      }
    }
    setConnectedPeersCount(count);
  }, []);

  const tryPlayAudioElement = useCallback((audio: HTMLAudioElement) => {
    audio
      .play()
      .then(() => {
        setNeedsAudioUnlock(false);
      })
      .catch(() => {
        setNeedsAudioUnlock(true);
      });
  }, []);

  const unlockAudio = useCallback(() => {
    const els = [...audioElsRef.current.values()];
    if (els.length === 0) {
      setNeedsAudioUnlock(false);
      return;
    }
    Promise.allSettled(els.map((audio) => audio.play())).then((results) => {
      const anyBlocked = results.some((r) => r.status === 'rejected');
      setNeedsAudioUnlock(anyBlocked);
    });
  }, []);

  // Automatically attempt unlock on user interaction whenever browser blocked autoplay
  useEffect(() => {
    if (!needsAudioUnlock) return;
    const handleTap = () => unlockAudio();
    window.addEventListener('pointerdown', handleTap, { passive: true });
    window.addEventListener('keydown', handleTap, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleTap);
      window.removeEventListener('keydown', handleTap);
    };
  }, [needsAudioUnlock, unlockAudio]);

  // Fetch ICE/TURN config once authenticated
  useEffect(() => {
    if (!token) return;
    fetch('/api/ice-servers', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.iceServers && Array.isArray(data.iceServers)) {
          iceServersRef.current = data.iceServers;
        }
      })
      .catch(() => {});
  }, [token]);

  // Apply mute state to all active remote audio elements
  useEffect(() => {
    for (const [peer, audio] of audioElsRef.current.entries()) {
      audio.muted = globalMute || mutedPeers.has(peer);
    }
  }, [globalMute, mutedPeers]);

  // Live microphone input level meter
  useEffect(() => {
    if (!micActive || !localStreamRef.current) {
      meterStopRef.current?.();
      meterStopRef.current = null;
      setMicLevel(0);
      return;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    let stopped = false;
    let rafId = 0;
    const ctx = new Ctx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const source = ctx.createMediaStreamSource(localStreamRef.current);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    let lastUpdate = 0;
    const tick = (ts: number) => {
      if (stopped) return;
      if (ts - lastUpdate > 90) {
        lastUpdate = ts;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 64) * 100)));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const stopFn = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      source.disconnect();
      analyser.disconnect();
      ctx.close().catch(() => {});
    };
    meterStopRef.current = stopFn;

    return stopFn;
  }, [micActive]);

  const cleanupPeer = useCallback(
    (peerUsername: string) => {
      pendingIceRef.current.delete(peerUsername);
      const pc = peersRef.current.get(peerUsername);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
        peersRef.current.delete(peerUsername);
      }
      const audio = audioElsRef.current.get(peerUsername);
      if (audio) {
        audio.srcObject = null;
        audio.remove();
        audioElsRef.current.delete(peerUsername);
      }
      syncConnectedCount();
    },
    [syncConnectedCount]
  );

  const cleanupAllPeers = useCallback(() => {
    for (const peer of [...peersRef.current.keys()]) {
      cleanupPeer(peer);
    }
  }, [cleanupPeer]);

  const flushPendingIce = useCallback(async (peerUsername: string, pc: RTCPeerConnection) => {
    const queue = pendingIceRef.current.get(peerUsername);
    if (!queue || queue.length === 0 || !pc.remoteDescription) return;
    pendingIceRef.current.delete(peerUsername);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerUsername: string, initiator: boolean) => {
      if (!socket || !myUsername || peerUsername === myUsername) return null;

      const existing = peersRef.current.get(peerUsername);
      if (existing) {
        if (
          existing.connectionState === 'failed' ||
          existing.connectionState === 'closed' ||
          existing.connectionState === 'disconnected'
        ) {
          cleanupPeer(peerUsername);
        } else {
          return existing;
        }
      }

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
        iceCandidatePoolSize: 4,
      });
      peersRef.current.set(peerUsername, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('webrtc:signal', {
            targetUsername: peerUsername,
            type: 'ice',
            data: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate,
          });
        }
      };

      pc.ontrack = (ev) => {
        let audio = audioElsRef.current.get(peerUsername);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          const container = getAudioContainer();
          if (container) {
            container.appendChild(audio);
          }
          audioElsRef.current.set(peerUsername, audio);
        }
        const [stream] = ev.streams;
        audio.srcObject = stream || new MediaStream([ev.track]);
        audio.muted = globalMuteRef.current || mutedPeersRef.current.has(peerUsername);
        tryPlayAudioElement(audio);
      };

      pc.onconnectionstatechange = () => {
        syncConnectedCount();
        if (pc.connectionState === 'failed') {
          // Attempt ICE restart if initiator
          if (myUsername < peerUsername && pc.signalingState === 'stable') {
            pc.createOffer({ iceRestart: true })
              .then((offer) => pc.setLocalDescription(offer))
              .then(() => {
                if (pc.localDescription) {
                  socket.emit('webrtc:signal', {
                    targetUsername: peerUsername,
                    type: 'offer',
                    data: pc.localDescription,
                  });
                }
              })
              .catch(() => cleanupPeer(peerUsername));
          }
        } else if (pc.connectionState === 'closed') {
          cleanupPeer(peerUsername);
        }
      };

      pc.oniceconnectionstatechange = () => {
        syncConnectedCount();
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            if (pc.localDescription) {
              socket.emit('webrtc:signal', {
                targetUsername: peerUsername,
                type: 'offer',
                data: pc.localDescription,
              });
            }
          })
          .catch(() => {});
      }

      return pc;
    },
    [cleanupPeer, getAudioContainer, myUsername, socket, syncConnectedCount, tryPlayAudioElement]
  );

  // Maintain peer mesh for online room players
  useEffect(() => {
    if (!roomCode || !socket || !myUsername) {
      cleanupAllPeers();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setMicActive(false);
      setNeedsAudioUnlock(false);
      return;
    }

    const activeOnlineOthers = new Set(
      players.filter((p) => p.username !== myUsername && p.online).map((p) => p.username)
    );

    for (const peer of [...peersRef.current.keys()]) {
      if (!activeOnlineOthers.has(peer)) {
        cleanupPeer(peer);
      }
    }

    for (const peerUsername of activeOnlineOthers) {
      if (!peersRef.current.has(peerUsername)) {
        const shouldInitiate = myUsername < peerUsername;
        createPeerConnection(peerUsername, shouldInitiate);
      }
    }
  }, [roomCode, players, socket, myUsername, cleanupAllPeers, cleanupPeer, createPeerConnection]);

  // Listen to WebRTC signaling events
  useEffect(() => {
    if (!socket || !myUsername) return;

    const handleSignal = async (payload: {
      fromUsername: string;
      type: 'offer' | 'answer' | 'ice';
      data: unknown;
    }) => {
      const from = payload.fromUsername;
      if (!from || from === myUsername) return;

      let pc = peersRef.current.get(from);
      if (!pc) {
        pc = createPeerConnection(from, false) || undefined;
      }
      if (!pc) return;

      try {
        if (payload.type === 'offer') {
          const polite = myUsername > from;
          if (pc.signalingState !== 'stable') {
            if (!polite) return;
            await pc.setLocalDescription({ type: 'rollback' });
          }
          await pc.setRemoteDescription(new RTCSessionDescription(payload.data as RTCSessionDescriptionInit));
          await flushPendingIce(from, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('webrtc:signal', {
            targetUsername: from,
            type: 'answer',
            data: pc.localDescription,
          });
        } else if (payload.type === 'answer') {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.data as RTCSessionDescriptionInit));
            await flushPendingIce(from, pc);
          }
        } else if (payload.type === 'ice' && payload.data) {
          const candidate = payload.data as RTCIceCandidateInit;
          if (!pc.remoteDescription) {
            const list = pendingIceRef.current.get(from) || [];
            list.push(candidate);
            pendingIceRef.current.set(from, list);
          } else {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
        }
      } catch {
        // Ignore transient signaling race
      }
    };

    // Only initiate if we don't already have an active healthy peer connection!
    // Prevents destroying an offer that just arrived from the newcomer.
    const handlePeerJoined = (payload: { username: string }) => {
      if (!payload?.username || payload.username === myUsername) return;
      const existing = peersRef.current.get(payload.username);
      if (
        existing &&
        existing.connectionState !== 'failed' &&
        existing.connectionState !== 'closed' &&
        existing.connectionState !== 'disconnected'
      ) {
        return;
      }
      cleanupPeer(payload.username);
      const shouldInitiate = myUsername < payload.username;
      createPeerConnection(payload.username, shouldInitiate);
    };

    const handlePeerLeft = (payload: { username: string }) => {
      if (payload?.username) {
        cleanupPeer(payload.username);
      }
    };

    socket.on('webrtc:signal', handleSignal);
    socket.on('webrtc:peer-joined', handlePeerJoined);
    socket.on('webrtc:peer-left', handlePeerLeft);

    return () => {
      socket.off('webrtc:signal', handleSignal);
      socket.off('webrtc:peer-joined', handlePeerJoined);
      socket.off('webrtc:peer-left', handlePeerLeft);
    };
  }, [socket, myUsername, cleanupPeer, createPeerConnection, flushPendingIce]);

  // Toggle Local Microphone
  const toggleMic = useCallback(async () => {
    if (!socket || !roomCode) return;

    // Also unlock any pending remote audio elements on mic tap
    unlockAudio();

    if (micActive) {
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      }
      setMicActive(false);
      socket.emit('voice:mic-state', { active: false });
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onNotify(
        'متصفحك الحالي لا يدعم المايك هنا. افتح اللعبة من Google Chrome أو ثبّت التطبيق من Chrome.',
        true
      );
      return;
    }

    try {
      if (!localStreamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        localStreamRef.current = stream;

        const track = stream.getAudioTracks()[0];
        if (track) {
          for (const [peerUsername, pc] of peersRef.current.entries()) {
            try {
              const transceiver = pc
                .getTransceivers()
                .find((t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio');
              if (transceiver) {
                transceiver.direction = 'sendrecv';
                await transceiver.sender.replaceTrack(track);
              } else {
                pc.addTrack(track, stream);
              }

              if (pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
              }
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              if (pc.localDescription) {
                socket.emit('webrtc:signal', {
                  targetUsername: peerUsername,
                  type: 'offer',
                  data: pc.localDescription,
                });
              }
            } catch {
              // Continue renegotiating remaining peers
            }
          }
        }
      } else {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      }

      setMicActive(true);
      socket.emit('voice:mic-state', { active: true });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        onNotify(
          'تم رفض إذن المايك! اسمح بإذن الميكروفون للموقع أو التطبيق من إعدادات الجهاز ثم أعد المحاولة.',
          true
        );
      } else if (name === 'NotFoundError') {
        onNotify('لم يتم العثور على ميكروفون متصل بالجهاز.', true);
      } else if (name === 'NotReadableError') {
        onNotify('الميكروفون مستخدم حالياً من تطبيق آخر. أغلقه وجرب مجدداً.', true);
      } else {
        onNotify('تعذر تشغيل المايك. تأكد من فتح اللعبة في Chrome ومنح إذن الميكروفون.', true);
      }
    }
  }, [micActive, onNotify, roomCode, socket, unlockAudio]);

  const reconnectVoice = useCallback(() => {
    if (!socket || !roomCode || !myUsername) return;
    unlockAudio();
    cleanupAllPeers();
    const others = players.filter((p) => p.username !== myUsername && p.online);
    for (const p of others) {
      createPeerConnection(p.username, true);
    }
    onNotify('تم تحديث اتصالات الصوت مع اللاعبين.');
  }, [cleanupAllPeers, createPeerConnection, myUsername, onNotify, players, roomCode, socket, unlockAudio]);

  const togglePeerMute = useCallback((peerUsername: string) => {
    setMutedPeers((prev) => {
      const next = new Set(prev);
      if (next.has(peerUsername)) {
        next.delete(peerUsername);
      } else {
        next.add(peerUsername);
      }
      return next;
    });
  }, []);

  const stopMicAndPeers = useCallback(() => {
    cleanupAllPeers();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setMicActive(false);
    setNeedsAudioUnlock(false);
    socket?.emit('voice:mic-state', { active: false });
  }, [cleanupAllPeers, socket]);

  return {
    micActive,
    micLevel,
    mutedPeers,
    needsAudioUnlock,
    connectedPeersCount,
    unlockAudio,
    reconnectVoice,
    toggleMic,
    togglePeerMute,
    stopMicAndPeers,
  };
}
