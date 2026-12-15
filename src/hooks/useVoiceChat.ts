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
  const [mutedPeers, setMutedPeers] = useState<Set<string>>(new Set());

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>([{ urls: 'stun:stun.l.google.com:19302' }]);
  const mutedPeersRef = useRef<Set<string>>(mutedPeers);
  const globalMuteRef = useRef<boolean>(globalMute);

  mutedPeersRef.current = mutedPeers;
  globalMuteRef.current = globalMute;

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

  const cleanupPeer = useCallback((peerUsername: string) => {
    const pc = peersRef.current.get(peerUsername);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      peersRef.current.delete(peerUsername);
    }
    const audio = audioElsRef.current.get(peerUsername);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audioElsRef.current.delete(peerUsername);
    }
  }, []);

  const cleanupAllPeers = useCallback(() => {
    for (const peer of [...peersRef.current.keys()]) {
      cleanupPeer(peer);
    }
  }, [cleanupPeer]);

  const createPeerConnection = useCallback(
    (peerUsername: string, initiator: boolean) => {
      if (!socket || !myUsername || peerUsername === myUsername) return null;

      const existing = peersRef.current.get(peerUsername);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      peersRef.current.set(peerUsername, pc);

      // Attach local mic tracks if currently available
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        // Receive-only audio transceiver so we can still hear others without mic enabled
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('webrtc:signal', {
            targetUsername: peerUsername,
            type: 'ice',
            data: ev.candidate,
          });
        }
      };

      pc.ontrack = (ev) => {
        let audio = audioElsRef.current.get(peerUsername);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audioElsRef.current.set(peerUsername, audio);
        }
        const [stream] = ev.streams;
        if (stream) {
          audio.srcObject = stream;
        } else {
          const fallbackStream = new MediaStream([ev.track]);
          audio.srcObject = fallbackStream;
        }
        audio.muted = globalMuteRef.current || mutedPeersRef.current.has(peerUsername);
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupPeer(peerUsername);
        }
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
    [cleanupPeer, myUsername, socket]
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
      return;
    }

    const activeOnlineOthers = new Set(
      players.filter((p) => p.username !== myUsername && p.online).map((p) => p.username)
    );

    // Close departed/offline peers
    for (const peer of [...peersRef.current.keys()]) {
      if (!activeOnlineOthers.has(peer)) {
        cleanupPeer(peer);
      }
    }

    // Open connections with online peers (deterministic initiator prevents offer collision)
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
          }
        } else if (payload.type === 'ice' && payload.data) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.data as RTCIceCandidateInit));
        }
      } catch {
        // Ignore transient signaling race
      }
    };

    const handlePeerJoined = (payload: { username: string }) => {
      if (!payload?.username || payload.username === myUsername) return;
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
  }, [socket, myUsername, cleanupPeer, createPeerConnection]);

  // Toggle Local Microphone
  const toggleMic = useCallback(async () => {
    if (!socket || !roomCode) return;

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

        // Renegotiate peers to carry live mic audio track
        const track = stream.getAudioTracks()[0];
        if (track) {
          for (const [peerUsername, pc] of peersRef.current.entries()) {
            const transceiver = pc
              .getTransceivers()
              .find((t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio');
            if (transceiver) {
              transceiver.direction = 'sendrecv';
              await transceiver.sender.replaceTrack(track);
            } else {
              pc.addTrack(track, stream);
            }
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('webrtc:signal', {
              targetUsername: peerUsername,
              type: 'offer',
              data: pc.localDescription,
            });
          }
        }
      } else {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = true;
        });
      }

      setMicActive(true);
      socket.emit('voice:mic-state', { active: true });
    } catch {
      onNotify('تعذر الوصول إلى الميكروفون. تأكد من منح إذن الصوت للمتصفح.', true);
    }
  }, [micActive, onNotify, roomCode, socket]);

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
    socket?.emit('voice:mic-state', { active: false });
  }, [cleanupAllPeers, socket]);

  return {
    micActive,
    mutedPeers,
    toggleMic,
    togglePeerMute,
    stopMicAndPeers,
  };
}
