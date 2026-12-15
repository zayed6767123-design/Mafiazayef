import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import type { Socket } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import type {
  ChatMessage,
  DetectiveClue,
  DirectMessage,
  GamePhase,
  PrivateGameStatePayload,
  PublicUser,
  RoleType,
  RoomPlayer,
  RoomStatePayload,
  SearchUserItem,
} from './src/types.ts';

// -------------------------
// Constants & Configuration
// -------------------------
const PORT = Number(process.env.PORT || 3000);
const NODE_ENV = process.env.NODE_ENV || 'development';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const USERNAME_COOLDOWN_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const DISCONNECT_GRACE_LOBBY_MS = 45_000;
const DISCONNECT_GRACE_GAME_MS = 90_000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'mafia-store.json');

const REVEAL_SECONDS = 10;
const NIGHT_SECONDS = 35;
const DAY_SECONDS = 45;
const VOTING_SECONDS = 35;
const MIN_PLAYERS_TO_START = 4;

// -------------------------
// Persistent Store Types
// -------------------------
interface StoredUser {
  username: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  avatar: string;
  friends: string[];
  lastUsernameChange: number;
  createdAt: number;
}

interface PersistentStore {
  users: Record<string, StoredUser>;
  dms: Record<string, DirectMessage[]>;
}

interface SessionTokenPayload {
  u: string;
  exp: number;
}

interface InternalPlayer {
  username: string;
  displayName: string;
  avatar: string;
  isHost: boolean;
  online: boolean;
  alive: boolean;
  micActive: boolean;
  role: RoleType | null;
  deathReason: string | null;
  detectiveClues: DetectiveClue[];
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface InternalRoom {
  code: string;
  hostUsername: string;
  phase: GamePhase;
  round: number;
  phaseEndsAt: number | null;
  timerHandle: ReturnType<typeof setInterval> | null;
  lastEventText: string;
  winner: 'mafia' | 'town' | null;
  players: Map<string, InternalPlayer>;
  mafiaTargets: Map<string, string>; // mafiaUsername -> targetUsername
  doctorTarget: string | null;
  detectiveTarget: string | null;
  dayVotes: Map<string, string>; // voterUsername -> targetUsername | 'skip'
  daySkipReady: Set<string>;
  roomMessages: ChatMessage[];
  mafiaMessages: ChatMessage[];
  spectatorMessages: ChatMessage[];
}

// -------------------------
// Load & Save Store Safely
// -------------------------
function ensureStoreLoaded(): PersistentStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: PersistentStore = { users: {}, dms: {} };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistentStore>;
    return {
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      dms: parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {},
    };
  } catch {
    return { users: {}, dms: {} };
  }
}

const store: PersistentStore = ensureStoreLoaded();

function persistStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

// -------------------------
// Security & Validation Helpers
// -------------------------
function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function isValidAvatar(raw: unknown): raw is string {
  if (raw === '') return true;
  if (typeof raw !== 'string') return false;
  if (raw.length > 480_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(username: string): string {
  const payload: SessionTokenPayload = {
    u: username,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed.u || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return store.users[parsed.u] ? parsed.u : null;
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser, isOnline = false): PublicUser {
  return {
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar,
    friends: [...user.friends],
    lastUsernameChange: user.lastUsernameChange,
    online: isOnline,
  };
}

function getDmKey(userA: string, userB: string): string {
  return userA < userB ? `${userA}::${userB}` : `${userB}::${userA}`;
}

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

function makeMessageId(): string {
  return `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// -------------------------
// Active In-Memory Multiplayer State
// -------------------------
const rooms = new Map<string, InternalRoom>();
const userActiveRoom = new Map<string, string>(); // username -> roomCode
const userSockets = new Map<string, Set<string>>(); // username -> Set<socket.id>

function isUserOnline(username: string): boolean {
  const set = userSockets.get(username);
  return Boolean(set && set.size > 0);
}

// -------------------------
// Game & Room Broadcast Helpers
// -------------------------
let io: SocketIOServer;

function getRoleArabicName(role: RoleType | null): string {
  switch (role) {
    case 'mafia':
      return 'المافيا';
    case 'doctor':
      return 'الطبيب';
    case 'detective':
      return 'المحقق';
    case 'citizen':
      return 'المواطن';
    default:
      return 'غير معروف';
  }
}

function buildPublicRoomState(room: InternalRoom): RoomStatePayload {
  const players: RoomPlayer[] = [];
  for (const p of room.players.values()) {
    const hasActed =
      room.phase === 'night' &&
      p.alive &&
      ((p.role === 'mafia' && room.mafiaTargets.has(p.username)) ||
        (p.role === 'doctor' && room.doctorTarget !== null) ||
        (p.role === 'detective' && room.detectiveTarget !== null));

    const hasVoted = room.phase === 'voting' && p.alive && room.dayVotes.has(p.username);

    players.push({
      username: p.username,
      displayName: p.displayName,
      avatar: p.avatar,
      isHost: p.username === room.hostUsername,
      online: p.online,
      alive: p.alive,
      micActive: p.micActive,
      hasActed,
      hasVoted,
      role: room.phase === 'gameover' ? p.role ?? undefined : undefined,
    });
  }

  const votesSummary: Record<string, number> = {};
  let skipVotes = 0;
  for (const target of room.dayVotes.values()) {
    if (target === 'skip') {
      skipVotes += 1;
    } else {
      votesSummary[target] = (votesSummary[target] || 0) + 1;
    }
  }

  const now = Date.now();
  const timerSeconds = room.phaseEndsAt ? Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000)) : 0;

  return {
    code: room.code,
    hostUsername: room.hostUsername,
    phase: room.phase,
    round: room.round,
    timerSeconds,
    phaseEndsAt: room.phaseEndsAt,
    lastEventText: room.lastEventText,
    winner: room.winner,
    players,
    votesSummary,
    skipVotes,
    roomMessages: room.roomMessages.slice(-80),
  };
}

function buildPrivateStateForPlayer(room: InternalRoom, username: string): PrivateGameStatePayload {
  const player = room.players.get(username);
  if (!player) {
    return {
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
  }

  const isMafia = player.role === 'mafia';
  const mafiaTeammates: string[] = [];
  if (isMafia) {
    for (const p of room.players.values()) {
      if (p.role === 'mafia' && p.username !== username) {
        mafiaTeammates.push(p.username);
      }
    }
  }

  const mafiaVotes: Record<string, string> = {};
  if (isMafia) {
    for (const [mUser, target] of room.mafiaTargets.entries()) {
      mafiaVotes[mUser] = target;
    }
  }

  let nightChoice: string | null = null;
  if (player.role === 'mafia') {
    nightChoice = room.mafiaTargets.get(username) || null;
  } else if (player.role === 'doctor') {
    nightChoice = room.doctorTarget;
  } else if (player.role === 'detective') {
    nightChoice = room.detectiveTarget;
  }

  return {
    role: player.role,
    mafiaTeammates,
    mafiaVotes,
    nightChoice,
    dayVoteChoice: room.dayVotes.get(username) || null,
    detectiveClues: [...player.detectiveClues],
    mafiaMessages: isMafia ? room.mafiaMessages.slice(-60) : [],
    spectatorMessages: !player.alive || room.phase === 'gameover' ? room.spectatorMessages.slice(-60) : [],
    deathReason: player.deathReason,
  };
}

function emitRoomState(room: InternalRoom): void {
  const publicState = buildPublicRoomState(room);
  io.to(`room:${room.code}`).emit('room:state', publicState);

  for (const player of room.players.values()) {
    const sockets = userSockets.get(player.username);
    if (!sockets) continue;
    const priv = buildPrivateStateForPlayer(room, player.username);
    for (const sid of sockets) {
      io.to(sid).emit('game:private-state', priv);
    }
  }
}

function pushSystemMessage(room: InternalRoom, text: string): void {
  room.roomMessages.push({
    id: makeMessageId(),
    senderUsername: 'system',
    senderName: 'النظام',
    senderAvatar: '',
    text,
    timestamp: Date.now(),
    channel: 'system',
  });
  if (room.roomMessages.length > 120) {
    room.roomMessages = room.roomMessages.slice(-100);
  }
}

function clearRoomTimer(room: InternalRoom): void {
  if (room.timerHandle) {
    clearInterval(room.timerHandle);
    room.timerHandle = null;
  }
}

function startPhaseTimer(room: InternalRoom, durationSeconds: number, onExpire: () => void): void {
  clearRoomTimer(room);
  room.phaseEndsAt = Date.now() + durationSeconds * 1000;
  room.timerHandle = setInterval(() => {
    if (!rooms.has(room.code)) {
      clearRoomTimer(room);
      return;
    }
    if (room.phaseEndsAt && Date.now() >= room.phaseEndsAt) {
      clearRoomTimer(room);
      onExpire();
    }
  }, 500);
}

function checkWinCondition(room: InternalRoom): 'mafia' | 'town' | null {
  let aliveMafia = 0;
  let aliveTown = 0;
  for (const p of room.players.values()) {
    if (!p.alive) continue;
    if (p.role === 'mafia') aliveMafia += 1;
    else aliveTown += 1;
  }
  if (aliveMafia === 0) return 'town';
  if (aliveMafia >= aliveTown) return 'mafia';
  return null;
}

function finishGame(room: InternalRoom, winner: 'mafia' | 'town', summary: string): void {
  clearRoomTimer(room);
  room.phase = 'gameover';
  room.phaseEndsAt = null;
  room.winner = winner;
  room.lastEventText = summary;
  pushSystemMessage(room, summary);
  emitRoomState(room);
}

function assignRolesForPlayers(playerUsernames: string[]): Map<string, RoleType> {
  const count = playerUsernames.length;
  const mafiaCount = count >= 9 ? 3 : count >= 6 ? 2 : 1;
  const roles: RoleType[] = [];

  for (let i = 0; i < mafiaCount; i += 1) roles.push('mafia');
  roles.push('doctor');
  roles.push('detective');
  while (roles.length < count) {
    roles.push('citizen');
  }

  const shuffledPlayers = shuffleArray(playerUsernames);
  const shuffledRoles = shuffleArray(roles);
  const map = new Map<string, RoleType>();
  shuffledPlayers.forEach((u, idx) => {
    map.set(u, shuffledRoles[idx]);
  });
  return map;
}

function enterNightPhase(room: InternalRoom): void {
  room.phase = 'night';
  room.round += 1;
  room.mafiaTargets.clear();
  room.doctorTarget = null;
  room.detectiveTarget = null;
  room.dayVotes.clear();
  room.daySkipReady.clear();
  room.lastEventText = `بدأت الليلة ${room.round}.. على المافيا والطبيب والمحقق تنفيذ مهامهم بسرية.`;
  pushSystemMessage(room, `🌙 حلّ الظلام — الليلة ${room.round}`);

  startPhaseTimer(room, NIGHT_SECONDS, () => resolveNightPhase(room));
  emitRoomState(room);
}

function areAllNightActionsComplete(room: InternalRoom): boolean {
  const aliveMafia = [...room.players.values()].filter((p) => p.alive && p.role === 'mafia' && p.online);
  const aliveDoctor = [...room.players.values()].find((p) => p.alive && p.role === 'doctor' && p.online);
  const aliveDetective = [...room.players.values()].find((p) => p.alive && p.role === 'detective' && p.online);

  const mafiaDone = aliveMafia.length === 0 || aliveMafia.every((m) => room.mafiaTargets.has(m.username));
  const doctorDone = !aliveDoctor || room.doctorTarget !== null;
  const detectiveDone = !aliveDetective || room.detectiveTarget !== null;

  return mafiaDone && doctorDone && detectiveDone;
}

function resolveNightPhase(room: InternalRoom): void {
  if (room.phase !== 'night') return;
  clearRoomTimer(room);

  // Tally Mafia target (plurality, last vote breaks tie)
  let chosenTarget: string | null = null;
  if (room.mafiaTargets.size > 0) {
    const counts = new Map<string, number>();
    for (const target of room.mafiaTargets.values()) {
      counts.set(target, (counts.get(target) || 0) + 1);
    }
    let bestCount = 0;
    for (const [target, c] of counts.entries()) {
      if (c >= bestCount) {
        bestCount = c;
        chosenTarget = target;
      }
    }
  }

  let dawnSummary = 'أشرق الصباح.. مرّت الليلة بهدوء دون أي إصابات.';
  if (chosenTarget) {
    const victim = room.players.get(chosenTarget);
    if (victim && victim.alive) {
      if (room.doctorTarget === chosenTarget) {
        dawnSummary = `أشرق الصباح! حاولت المافيا استهداف أحد السكان، لكن الطبيب أنقذه في اللحظة الحاسمة!`;
      } else {
        victim.alive = false;
        victim.deathReason = `تمت تصفيتك ليلاً على يد المافيا في الجولة ${room.round}.`;
        dawnSummary = `أشرق الصباح على خبر مفجع: تم العثور على ${victim.displayName} مقتولاً هذه الليلة!`;
      }
    }
  }

  pushSystemMessage(room, `☀️ ${dawnSummary}`);

  const win = checkWinCondition(room);
  if (win) {
    finishGame(
      room,
      win,
      win === 'mafia'
        ? `فازت المافيا! سيطرت العصابة على المدينة. (${dawnSummary})`
        : `انتصر المواطنون! تم القضاء على جميع أفراد المافيا. (${dawnSummary})`
    );
    return;
  }

  enterDayPhase(room, dawnSummary);
}

function enterDayPhase(room: InternalRoom, announcement: string): void {
  room.phase = 'day';
  room.dayVotes.clear();
  room.daySkipReady.clear();
  room.lastEventText = announcement;

  startPhaseTimer(room, DAY_SECONDS, () => enterVotingPhase(room));
  emitRoomState(room);
}

function enterVotingPhase(room: InternalRoom): void {
  if (room.phase === 'gameover' || room.phase === 'lobby') return;
  clearRoomTimer(room);
  room.phase = 'voting';
  room.dayVotes.clear();
  room.daySkipReady.clear();
  room.lastEventText = 'بدأ التصويت العلني! اختر من تشك بأنه من المافيا أو اختر تخطي التصويت.';
  pushSystemMessage(room, '⚖️ حان وقت التصويت لطرد المشتبه به.');

  startPhaseTimer(room, VOTING_SECONDS, () => resolveVotingPhase(room));
  emitRoomState(room);
}

function areAllAliveVotesCast(room: InternalRoom): boolean {
  const aliveOnline = [...room.players.values()].filter((p) => p.alive && p.online);
  return aliveOnline.length > 0 && aliveOnline.every((p) => room.dayVotes.has(p.username));
}

function resolveVotingPhase(room: InternalRoom): void {
  if (room.phase !== 'voting') return;
  clearRoomTimer(room);

  const tally = new Map<string, number>();
  let skipCount = 0;

  for (const target of room.dayVotes.values()) {
    if (target === 'skip') {
      skipCount += 1;
    } else {
      tally.set(target, (tally.get(target) || 0) + 1);
    }
  }

  let topTarget: string | null = null;
  let topVotes = 0;
  let isTie = false;

  for (const [target, count] of tally.entries()) {
    if (count > topVotes) {
      topVotes = count;
      topTarget = target;
      isTie = false;
    } else if (count === topVotes) {
      isTie = true;
    }
  }

  let voteSummary = '';
  if (!topTarget || isTie || skipCount >= topVotes) {
    voteSummary = 'انتهى التصويت دون طرد أي لاعب (تعادل أو أغلبية لتخطي التصويت).';
  } else {
    const exiled = room.players.get(topTarget);
    if (exiled && exiled.alive) {
      exiled.alive = false;
      exiled.deathReason = `قررت المدينة طردك بالتصويت في الجولة ${room.round}.`;
      voteSummary = `تم طرد ${exiled.displayName} بالتصويت! دوره الحقيقي كان: ${getRoleArabicName(exiled.role)}.`;
    } else {
      voteSummary = 'انتهى التصويت دون تنفيذ أي طرد.';
    }
  }

  pushSystemMessage(room, `🗳️ ${voteSummary}`);

  const win = checkWinCondition(room);
  if (win) {
    finishGame(
      room,
      win,
      win === 'mafia'
        ? `فازت المافيا! لم يعد عدد الأبرياء كافياً لإيقافهم. (${voteSummary})`
        : `انتصر المواطنون! تم كشف وطرد آخر عضو في المافيا. (${voteSummary})`
    );
    return;
  }

  room.lastEventText = voteSummary;
  enterNightPhase(room);
}

function removePlayerFromRoom(room: InternalRoom, username: string, reasonText?: string): void {
  const existing = room.players.get(username);
  if (!existing) return;

  if (existing.disconnectTimer) {
    clearTimeout(existing.disconnectTimer);
    existing.disconnectTimer = null;
  }

  room.players.delete(username);
  if (userActiveRoom.get(username) === room.code) {
    userActiveRoom.delete(username);
  }

  // Notify remaining WebRTC peers
  io.to(`room:${room.code}`).emit('webrtc:peer-left', { username });

  if (room.players.size === 0) {
    clearRoomTimer(room);
    rooms.delete(room.code);
    return;
  }

  // Transfer host if needed
  if (room.hostUsername === username) {
    const nextOnline = [...room.players.values()].find((p) => p.online) || [...room.players.values()][0];
    if (nextOnline) {
      room.hostUsername = nextOnline.username;
      nextOnline.isHost = true;
      pushSystemMessage(room, `👑 أصبح ${nextOnline.displayName} مضيف الغرفة الجديد.`);
    }
  }

  if (reasonText) {
    pushSystemMessage(room, reasonText);
  }

  // Check if active game needs win evaluation
  if (room.phase !== 'lobby' && room.phase !== 'gameover') {
    const win = checkWinCondition(room);
    if (win) {
      finishGame(
        room,
        win,
        win === 'mafia' ? 'فازت المافيا بعد انسحاب لاعبي المدينة!' : 'انتصر المواطنون بعد خروج المافيا!'
      );
      return;
    }
    if (room.phase === 'night' && areAllNightActionsComplete(room)) {
      resolveNightPhase(room);
      return;
    }
    if (room.phase === 'voting' && areAllAliveVotesCast(room)) {
      resolveVotingPhase(room);
      return;
    }
  }

  emitRoomState(room);
}

// -------------------------
// Express & Socket.IO Setup
// -------------------------
async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Auth Middleware for protected API routes
  function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
    const header = req.headers.authorization;
    const token = header && header.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    const username = verifyToken(token);
    if (!username) {
      res.status(401).json({ error: 'جلسة الدخول غير صالحة أو منتهية.' });
      return;
    }
    (req as express.Request & { authUsername: string }).authUsername = username;
    next();
  }

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, roomsCount: rooms.size });
  });

  // Register
  app.post('/api/auth/register', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = sanitizeDisplayName(req.body?.displayName, username);
    const avatar = req.body?.avatar ?? '';

    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'اسم المستخدم يجب أن يكون بالإنجليزية وأرقام (3 إلى 20 خانة).' });
      return;
    }
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 4 أحرف على الأقل.' });
      return;
    }
    if (!isValidAvatar(avatar)) {
      res.status(400).json({ error: 'صيغة الصورة غير مدعومة أو الحجم كبير جداً.' });
      return;
    }
    if (store.users[username]) {
      res.status(409).json({ error: 'اسم المستخدم مستخدم بالفعل.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);

    const newUser: StoredUser = {
      username,
      displayName,
      passwordHash,
      salt,
      avatar,
      friends: [],
      lastUsernameChange: 0,
      createdAt: Date.now(),
    };

    store.users[username] = newUser;
    persistStore();

    const token = signToken(username);
    res.status(201).json({ token, user: toPublicUser(newUser, true) });
  });

  // Login
  app.post('/api/auth/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const user = store.users[username];
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
      return;
    }

    const token = signToken(username);
    res.json({ token, user: toPublicUser(user, true) });
  });

  // Get Current User + Active Room Code
  app.get('/api/auth/me', requireAuth, (req, res) => {
    const username = (req as express.Request & { authUsername: string }).authUsername;
    const user = store.users[username];
    if (!user) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    res.json({
      user: toPublicUser(user, isUserOnline(username)),
      activeRoomCode: userActiveRoom.get(username) || null,
    });
  });

  // Update Display Name
  app.post('/api/profile/display-name', requireAuth, (req, res) => {
    const username = (req as express.Request & { authUsername: string }).authUsername;
    const user = store.users[username];
    if (!user) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    const nextName = sanitizeDisplayName(req.body?.displayName, '');
    if (!nextName) {
      res.status(400).json({ error: 'الاسم المستعار يجب أن لا يقل عن حرفين.' });
      return;
    }
    user.displayName = nextName;
    persistStore();

    const roomCode = userActiveRoom.get(username);
    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const rp = room.players.get(username);
      if (rp) {
        rp.displayName = nextName;
        emitRoomState(room);
      }
    }

    res.json({ user: toPublicUser(user, isUserOnline(username)) });
  });

  // Update Avatar
  app.post('/api/profile/avatar', requireAuth, (req, res) => {
    const username = (req as express.Request & { authUsername: string }).authUsername;
    const user = store.users[username];
    if (!user) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    const avatar = req.body?.avatar;
    if (!isValidAvatar(avatar)) {
      res.status(400).json({ error: 'صيغة الصورة غير مدعومة أو الحجم كبير جداً.' });
      return;
    }
    user.avatar = avatar;
    persistStore();

    const roomCode = userActiveRoom.get(username);
    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const rp = room.players.get(username);
      if (rp) {
        rp.avatar = avatar;
        emitRoomState(room);
      }
    }

    res.json({ user: toPublicUser(user, isUserOnline(username)) });
  });

  // Update Username (30-day cooldown)
  app.post('/api/profile/username', requireAuth, (req, res) => {
    const oldUsername = (req as express.Request & { authUsername: string }).authUsername;
    const user = store.users[oldUsername];
    if (!user) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }

    const newUsername = normalizeUsername(req.body?.newUsername);
    if (!isValidUsername(newUsername)) {
      res.status(400).json({ error: 'اسم المستخدم الجديد يجب أن يكون بالإنجليزية وأرقام (3-20 خانة).' });
      return;
    }
    if (newUsername === oldUsername) {
      res.status(400).json({ error: 'هذا هو اسم المستخدم الحالي بالفعل.' });
      return;
    }
    if (store.users[newUsername]) {
      res.status(409).json({ error: 'اسم المستخدم الجديد محجوز من لاعب آخر.' });
      return;
    }

    const activeRoom = userActiveRoom.get(oldUsername);
    if (activeRoom) {
      res.status(400).json({ error: 'يرجى الخروج من الغرفة الحالية قبل تغيير اسم المستخدم.' });
      return;
    }

    const now = Date.now();
    if (user.lastUsernameChange && now - user.lastUsernameChange < USERNAME_COOLDOWN_MS) {
      const daysLeft = Math.ceil((USERNAME_COOLDOWN_MS - (now - user.lastUsernameChange)) / (1000 * 60 * 60 * 24));
      res.status(429).json({ error: `يمكنك تغيير اسم المستخدم بعد ${daysLeft} يوم.` });
      return;
    }

    // Migrate user key
    delete store.users[oldUsername];
    user.username = newUsername;
    user.lastUsernameChange = now;
    store.users[newUsername] = user;

    // Update friends references across users
    for (const u of Object.values(store.users)) {
      u.friends = u.friends.map((f) => (f === oldUsername ? newUsername : f));
    }

    // Update DM keys & message senders
    const updatedDms: Record<string, DirectMessage[]> = {};
    for (const [dmKey, list] of Object.entries(store.dms)) {
      const [a, b] = dmKey.split('::');
      if (a === oldUsername || b === oldUsername) {
        const nextA = a === oldUsername ? newUsername : a;
        const nextB = b === oldUsername ? newUsername : b;
        const newKey = getDmKey(nextA, nextB);
        const mapped = list.map((m) => ({
          ...m,
          from: m.from === oldUsername ? newUsername : m.from,
          to: m.to === oldUsername ? newUsername : m.to,
        }));
        updatedDms[newKey] = [...(updatedDms[newKey] || []), ...mapped].sort((x, y) => x.timestamp - y.timestamp);
      } else {
        updatedDms[dmKey] = list;
      }
    }
    store.dms = updatedDms;

    // Migrate socket mapping
    const sockets = userSockets.get(oldUsername);
    if (sockets) {
      userSockets.delete(oldUsername);
      userSockets.set(newUsername, sockets);
      for (const sid of sockets) {
        const sock = io.sockets.sockets.get(sid);
        if (sock) {
          (sock.data as { username?: string }).username = newUsername;
        }
      }
    }

    persistStore();
    const token = signToken(newUsername);
    res.json({ token, user: toPublicUser(user, isUserOnline(newUsername)) });
  });

  // Search Users
  app.get('/api/users/search', requireAuth, (req, res) => {
    const me = (req as express.Request & { authUsername: string }).authUsername;
    const selfUser = store.users[me];
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    if (!selfUser) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }

    const results: SearchUserItem[] = Object.values(store.users)
      .filter((u) => {
        if (u.username === me) return false;
        if (!query) return true;
        return u.username.includes(query) || u.displayName.toLowerCase().includes(query);
      })
      .slice(0, 20)
      .map((u) => ({
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        isFriend: selfUser.friends.includes(u.username),
        online: isUserOnline(u.username),
      }));

    res.json({ users: results });
  });

  // Get Friends
  app.get('/api/friends', requireAuth, (req, res) => {
    const me = (req as express.Request & { authUsername: string }).authUsername;
    const selfUser = store.users[me];
    if (!selfUser) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }

    const friends: SearchUserItem[] = selfUser.friends
      .map((fName) => store.users[fName])
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => ({
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        isFriend: true,
        online: isUserOnline(u.username),
      }));

    res.json({ friends });
  });

  // Add Friend
  app.post('/api/friends/add', requireAuth, (req, res) => {
    const me = (req as express.Request & { authUsername: string }).authUsername;
    const target = normalizeUsername(req.body?.username);
    const selfUser = store.users[me];
    const targetUser = store.users[target];

    if (!selfUser || !targetUser) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    if (me === target) {
      res.status(400).json({ error: 'لا يمكنك إضافة نفسك.' });
      return;
    }
    if (!selfUser.friends.includes(target)) {
      selfUser.friends.push(target);
      persistStore();
    }

    res.json({ user: toPublicUser(selfUser, true) });
  });

  // Remove Friend
  app.post('/api/friends/remove', requireAuth, (req, res) => {
    const me = (req as express.Request & { authUsername: string }).authUsername;
    const target = normalizeUsername(req.body?.username);
    const selfUser = store.users[me];
    if (!selfUser) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    selfUser.friends = selfUser.friends.filter((f) => f !== target);
    persistStore();
    res.json({ user: toPublicUser(selfUser, true) });
  });

  // Get DM Thread History
  app.get('/api/dm/:peer', requireAuth, (req, res) => {
    const me = (req as express.Request & { authUsername: string }).authUsername;
    const peer = normalizeUsername(req.params.peer);
    if (!store.users[peer]) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    const key = getDmKey(me, peer);
    const messages = (store.dms[key] || []).slice(-100);
    res.json({
      peer: {
        username: store.users[peer].username,
        displayName: store.users[peer].displayName,
        avatar: store.users[peer].avatar,
        online: isUserOnline(peer),
      },
      messages,
    });
  });

  // WebRTC ICE Servers (supports optional TURN env config)
  app.get('/api/ice-servers', requireAuth, (_req, res) => {
    const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ];
    if (process.env.TURN_URL) {
      iceServers.push({
        urls: process.env.TURN_URL,
        username: process.env.TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || undefined,
      });
    }
    res.json({ iceServers });
  });

  const httpServer = http.createServer(app);

  io = new SocketIOServer(httpServer, {
    cors: { origin: false },
    pingInterval: 10000,
    pingTimeout: 15000,
  });

  io.use((socket, next) => {
    const token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;
    const username = verifyToken(token);
    if (!username) {
      next(new Error('UNAUTHORIZED'));
      return;
    }
    (socket.data as { username?: string }).username = username;
    next();
  });

  function joinSocketToRoomChannels(socket: Socket, room: InternalRoom, username: string): void {
    socket.join(`room:${room.code}`);
    const player = room.players.get(username);
    if (player?.role === 'mafia') {
      socket.join(`mafia:${room.code}`);
    } else {
      socket.leave(`mafia:${room.code}`);
    }
  }

  io.on('connection', (socket) => {
    const getUsername = (): string => (socket.data as { username: string }).username;
    const username = getUsername();

    if (!userSockets.has(username)) {
      userSockets.set(username, new Set());
    }
    userSockets.get(username)!.add(socket.id);

    // Auto-restore active room on socket connect / reconnect
    const existingRoomCode = userActiveRoom.get(username);
    if (existingRoomCode && rooms.has(existingRoomCode)) {
      const room = rooms.get(existingRoomCode)!;
      const player = room.players.get(username);
      if (player) {
        if (player.disconnectTimer) {
          clearTimeout(player.disconnectTimer);
          player.disconnectTimer = null;
        }
        player.online = true;
        joinSocketToRoomChannels(socket, room, username);
        emitRoomState(room);
        socket.to(`room:${room.code}`).emit('webrtc:peer-joined', { username });
      }
    }

    // Create Room
    socket.on('room:create', (_payload, ack?: (res: { ok: boolean; code?: string; error?: string }) => void) => {
      const currentUser = getUsername();
      const userRecord = store.users[currentUser];
      if (!userRecord) {
        ack?.({ ok: false, error: 'الحساب غير موجود.' });
        return;
      }

      const prevCode = userActiveRoom.get(currentUser);
      if (prevCode && rooms.has(prevCode)) {
        const prevRoom = rooms.get(prevCode)!;
        socket.leave(`room:${prevCode}`);
        socket.leave(`mafia:${prevCode}`);
        removePlayerFromRoom(prevRoom, currentUser, `غادر ${userRecord.displayName} الغرفة.`);
      }

      let code = randomRoomCode();
      while (rooms.has(code)) {
        code = randomRoomCode();
      }

      const player: InternalPlayer = {
        username: userRecord.username,
        displayName: userRecord.displayName,
        avatar: userRecord.avatar,
        isHost: true,
        online: true,
        alive: true,
        micActive: false,
        role: null,
        deathReason: null,
        detectiveClues: [],
        disconnectTimer: null,
      };

      const room: InternalRoom = {
        code,
        hostUsername: currentUser,
        phase: 'lobby',
        round: 0,
        phaseEndsAt: null,
        timerHandle: null,
        lastEventText: 'بانتظار انضمام اللاعبين...',
        winner: null,
        players: new Map([[currentUser, player]]),
        mafiaTargets: new Map(),
        doctorTarget: null,
        detectiveTarget: null,
        dayVotes: new Map(),
        daySkipReady: new Set(),
        roomMessages: [],
        mafiaMessages: [],
        spectatorMessages: [],
      };

      pushSystemMessage(room, `أنشأ ${userRecord.displayName} الغرفة بنجاح.`);
      rooms.set(code, room);
      userActiveRoom.set(currentUser, code);
      joinSocketToRoomChannels(socket, room, currentUser);
      emitRoomState(room);
      ack?.({ ok: true, code });
    });

    // Join Room
    socket.on('room:join', (payload: { code?: string }, ack?: (res: { ok: boolean; code?: string; error?: string }) => void) => {
      const currentUser = getUsername();
      const userRecord = store.users[currentUser];
      const code = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';

      if (!userRecord) {
        ack?.({ ok: false, error: 'الحساب غير موجود.' });
        return;
      }
      if (!code || !rooms.has(code)) {
        ack?.({ ok: false, error: 'كود الغرفة غير صحيح أو الغرفة انتهت.' });
        return;
      }

      const room = rooms.get(code)!;
      const existingPlayer = room.players.get(currentUser);

      // Rejoin same room cleanly
      if (existingPlayer) {
        if (existingPlayer.disconnectTimer) {
          clearTimeout(existingPlayer.disconnectTimer);
          existingPlayer.disconnectTimer = null;
        }
        existingPlayer.online = true;
        userActiveRoom.set(currentUser, code);
        joinSocketToRoomChannels(socket, room, currentUser);
        emitRoomState(room);
        socket.to(`room:${room.code}`).emit('webrtc:peer-joined', { username: currentUser });
        ack?.({ ok: true, code });
        return;
      }

      if (room.phase !== 'lobby') {
        ack?.({ ok: false, error: 'اللعبة قد بدأت بالفعل في هذه الغرفة.' });
        return;
      }
      if (room.players.size >= 14) {
        ack?.({ ok: false, error: 'الغرفة ممتلئة حالياً.' });
        return;
      }

      const prevCode = userActiveRoom.get(currentUser);
      if (prevCode && prevCode !== code && rooms.has(prevCode)) {
        socket.leave(`room:${prevCode}`);
        socket.leave(`mafia:${prevCode}`);
        removePlayerFromRoom(rooms.get(prevCode)!, currentUser, `غادر ${userRecord.displayName} الغرفة.`);
      }

      room.players.set(currentUser, {
        username: userRecord.username,
        displayName: userRecord.displayName,
        avatar: userRecord.avatar,
        isHost: false,
        online: true,
        alive: true,
        micActive: false,
        role: null,
        deathReason: null,
        detectiveClues: [],
        disconnectTimer: null,
      });

      userActiveRoom.set(currentUser, code);
      joinSocketToRoomChannels(socket, room, currentUser);
      pushSystemMessage(room, `انضم ${userRecord.displayName} إلى الغرفة.`);
      emitRoomState(room);
      socket.to(`room:${room.code}`).emit('webrtc:peer-joined', { username: currentUser });
      ack?.({ ok: true, code });
    });

    // Leave Room Explicitly
    socket.on('room:leave', (_payload, ack?: (res: { ok: boolean }) => void) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (code && rooms.has(code)) {
        const room = rooms.get(code)!;
        const p = room.players.get(currentUser);
        socket.leave(`room:${code}`);
        socket.leave(`mafia:${code}`);
        removePlayerFromRoom(room, currentUser, p ? `غادر ${p.displayName} الغرفة.` : undefined);
      }
      ack?.({ ok: true });
    });

    // Host Kick Player (lobby only)
    socket.on('room:kick', (payload: { targetUsername?: string }) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      if (room.hostUsername !== currentUser || room.phase !== 'lobby') return;

      const target = normalizeUsername(payload?.targetUsername);
      if (!target || target === currentUser || !room.players.has(target)) return;

      const targetPlayer = room.players.get(target)!;
      const targetSids = userSockets.get(target);
      if (targetSids) {
        for (const sid of targetSids) {
          const s = io.sockets.sockets.get(sid);
          s?.leave(`room:${code}`);
          s?.leave(`mafia:${code}`);
          io.to(sid).emit('room:kicked', { code });
        }
      }
      removePlayerFromRoom(room, target, `تم إخراج ${targetPlayer.displayName} من الغرفة.`);
    });

    // Start Game (Host only)
    socket.on('game:start', (_payload, ack?: (res: { ok: boolean; error?: string }) => void) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) {
        ack?.({ ok: false, error: 'أنت لست داخل غرفة.' });
        return;
      }
      const room = rooms.get(code)!;
      if (room.hostUsername !== currentUser) {
        ack?.({ ok: false, error: 'فقط مضيف الغرفة يمكنه بدء اللعبة.' });
        return;
      }
      if (room.phase !== 'lobby') {
        ack?.({ ok: false, error: 'اللعبة قيد التشغيل بالفعل.' });
        return;
      }
      if (room.players.size < MIN_PLAYERS_TO_START) {
        ack?.({ ok: false, error: `يجب وجود ${MIN_PLAYERS_TO_START} لاعبين على الأقل لبدء اللعبة.` });
        return;
      }

      const roleMap = assignRolesForPlayers([...room.players.keys()]);
      room.round = 0;
      room.winner = null;
      room.mafiaTargets.clear();
      room.doctorTarget = null;
      room.detectiveTarget = null;
      room.dayVotes.clear();
      room.daySkipReady.clear();
      room.mafiaMessages = [];
      room.spectatorMessages = [];

      for (const player of room.players.values()) {
        player.alive = true;
        player.role = roleMap.get(player.username) || 'citizen';
        player.deathReason = null;
        player.detectiveClues = [];

        const sids = userSockets.get(player.username);
        if (sids) {
          for (const sid of sids) {
            const sock = io.sockets.sockets.get(sid);
            if (sock) {
              joinSocketToRoomChannels(sock, room, player.username);
            }
          }
        }
      }

      room.phase = 'reveal';
      room.lastEventText = 'تم توزيع الأدوار السرية! اكشف بطاقتك الآن.';
      pushSystemMessage(room, '🎭 بدأت الجولة! تفقد دورك السري قبل حلول الليل.');

      startPhaseTimer(room, REVEAL_SECONDS, () => enterNightPhase(room));
      emitRoomState(room);
      ack?.({ ok: true });
    });

    // Play Again -> Reset Room to Lobby (Host only)
    socket.on('room:play-again', () => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      if (room.hostUsername !== currentUser) return;

      clearRoomTimer(room);
      room.phase = 'lobby';
      room.round = 0;
      room.phaseEndsAt = null;
      room.winner = null;
      room.lastEventText = 'عاد اللاعبون إلى اللوبي. استعدوا لجولة جديدة!';
      room.mafiaTargets.clear();
      room.doctorTarget = null;
      room.detectiveTarget = null;
      room.dayVotes.clear();
      room.daySkipReady.clear();
      room.mafiaMessages = [];
      room.spectatorMessages = [];

      for (const player of room.players.values()) {
        player.alive = true;
        player.role = null;
        player.deathReason = null;
        player.detectiveClues = [];
        const sids = userSockets.get(player.username);
        if (sids) {
          for (const sid of sids) {
            io.sockets.sockets.get(sid)?.leave(`mafia:${room.code}`);
          }
        }
      }

      pushSystemMessage(room, '🔄 تم تجهيز اللوبي لجولة جديدة!');
      emitRoomState(room);
    });

    // Night Action
    socket.on(
      'game:night-action',
      (payload: { targetUsername?: string }, ack?: (res: { ok: boolean; error?: string; clue?: DetectiveClue }) => void) => {
        const currentUser = getUsername();
        const code = userActiveRoom.get(currentUser);
        if (!code || !rooms.has(code)) {
          ack?.({ ok: false, error: 'الغرفة غير موجودة.' });
          return;
        }
        const room = rooms.get(code)!;
        if (room.phase !== 'night') {
          ack?.({ ok: false, error: 'المهارات الليلية متاحة أثناء الليل فقط.' });
          return;
        }

        const actor = room.players.get(currentUser);
        if (!actor || !actor.alive) {
          ack?.({ ok: false, error: 'اللاعبون الأحياء فقط يمكنهم تنفيذ المهام.' });
          return;
        }

        const targetUsername = normalizeUsername(payload?.targetUsername);
        const target = room.players.get(targetUsername);
        if (!target || !target.alive) {
          ack?.({ ok: false, error: 'يجب اختيار لاعب حي.' });
          return;
        }

        if (actor.role === 'mafia') {
          if (target.role === 'mafia') {
            ack?.({ ok: false, error: 'لا يمكنك استهداف زميلك في المافيا.' });
            return;
          }
          room.mafiaTargets.set(currentUser, targetUsername);
          emitRoomState(room);
          ack?.({ ok: true });
        } else if (actor.role === 'doctor') {
          room.doctorTarget = targetUsername;
          emitRoomState(room);
          ack?.({ ok: true });
        } else if (actor.role === 'detective') {
          if (targetUsername === currentUser) {
            ack?.({ ok: false, error: 'اختر لاعباً آخر للتحقيق معه.' });
            return;
          }
          if (room.detectiveTarget !== null) {
            ack?.({ ok: false, error: 'قمت بالتحقيق بالفعل في هذه الليلة.' });
            return;
          }
          room.detectiveTarget = targetUsername;
          const clue: DetectiveClue = {
            targetUsername: target.username,
            targetName: target.displayName,
            isMafia: target.role === 'mafia',
            round: room.round,
          };
          actor.detectiveClues.push(clue);
          emitRoomState(room);
          ack?.({ ok: true, clue });
        } else {
          ack?.({ ok: false, error: 'دورك لا يملك مهارة ليلية.' });
          return;
        }

        if (areAllNightActionsComplete(room)) {
          resolveNightPhase(room);
        }
      }
    );

    // Day Skip Discussion to Voting
    socket.on('game:skip-day', () => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      if (room.phase !== 'day') return;
      const player = room.players.get(currentUser);
      if (!player || !player.alive) return;

      room.daySkipReady.add(currentUser);
      const aliveOnline = [...room.players.values()].filter((p) => p.alive && p.online);
      if (currentUser === room.hostUsername || room.daySkipReady.size >= Math.ceil(aliveOnline.length / 2)) {
        enterVotingPhase(room);
      }
    });

    // Day Vote
    socket.on('game:vote', (payload: { targetUsername?: string }, ack?: (res: { ok: boolean; error?: string }) => void) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) {
        ack?.({ ok: false, error: 'الغرفة غير موجودة.' });
        return;
      }
      const room = rooms.get(code)!;
      if (room.phase !== 'voting') {
        ack?.({ ok: false, error: 'التصويت غير متاح الآن.' });
        return;
      }
      const voter = room.players.get(currentUser);
      if (!voter || !voter.alive) {
        ack?.({ ok: false, error: 'اللاعبون الأحياء فقط يصوتون.' });
        return;
      }

      const rawTarget = typeof payload?.targetUsername === 'string' ? payload.targetUsername.trim().toLowerCase() : '';
      if (rawTarget === 'skip') {
        room.dayVotes.set(currentUser, 'skip');
      } else {
        const target = room.players.get(rawTarget);
        if (!target || !target.alive) {
          ack?.({ ok: false, error: 'اختر لاعباً حياً للتصويت ضده.' });
          return;
        }
        room.dayVotes.set(currentUser, rawTarget);
      }

      emitRoomState(room);
      ack?.({ ok: true });

      if (areAllAliveVotesCast(room)) {
        resolveVotingPhase(room);
      }
    });

    // Room Chat Message
    socket.on('chat:room', (payload: { text?: string }) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      const sender = room.players.get(currentUser);
      if (!sender) return;

      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 300) : '';
      if (!text) return;

      // Dead players speak in spectator-only channel during active gameplay
      const isActivePlay = room.phase !== 'lobby' && room.phase !== 'gameover';
      if (isActivePlay && !sender.alive) {
        room.spectatorMessages.push({
          id: makeMessageId(),
          senderUsername: sender.username,
          senderName: `${sender.displayName} (متفرج)`,
          senderAvatar: sender.avatar,
          text,
          timestamp: Date.now(),
          channel: 'spectator',
        });
        if (room.spectatorMessages.length > 80) {
          room.spectatorMessages = room.spectatorMessages.slice(-60);
        }
        emitRoomState(room);
        return;
      }

      // Prevent living chat leakage during night
      if (room.phase === 'night') {
        socket.emit('chat:error', { error: 'الدردشة العامة مغلقة أثناء الليل!' });
        return;
      }

      room.roomMessages.push({
        id: makeMessageId(),
        senderUsername: sender.username,
        senderName: sender.displayName,
        senderAvatar: sender.avatar,
        text,
        timestamp: Date.now(),
        channel: 'room',
      });
      if (room.roomMessages.length > 120) {
        room.roomMessages = room.roomMessages.slice(-100);
      }
      emitRoomState(room);
    });

    // Secret Mafia Chat
    socket.on('chat:mafia', (payload: { text?: string }) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      const sender = room.players.get(currentUser);
      if (!sender || sender.role !== 'mafia') return;
      if (room.phase === 'lobby') return;

      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 300) : '';
      if (!text) return;

      room.mafiaMessages.push({
        id: makeMessageId(),
        senderUsername: sender.username,
        senderName: sender.displayName,
        senderAvatar: sender.avatar,
        text,
        timestamp: Date.now(),
        channel: 'mafia',
      });
      if (room.mafiaMessages.length > 80) {
        room.mafiaMessages = room.mafiaMessages.slice(-60);
      }
      emitRoomState(room);
    });

    // Private DM
    socket.on(
      'dm:send',
      (payload: { to?: string; text?: string }, ack?: (res: { ok: boolean; error?: string; message?: DirectMessage }) => void) => {
        const from = getUsername();
        const to = normalizeUsername(payload?.to);
        const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 500) : '';

        if (!to || !store.users[to] || to === from) {
          ack?.({ ok: false, error: 'المستلم غير صالح.' });
          return;
        }
        if (!text) {
          ack?.({ ok: false, error: 'الرسالة فارغة.' });
          return;
        }

        const msg: DirectMessage = {
          id: makeMessageId(),
          from,
          to,
          text,
          timestamp: Date.now(),
        };

        const key = getDmKey(from, to);
        if (!store.dms[key]) store.dms[key] = [];
        store.dms[key].push(msg);
        if (store.dms[key].length > 150) {
          store.dms[key] = store.dms[key].slice(-120);
        }
        persistStore();

        const recipientSockets = userSockets.get(to);
        if (recipientSockets) {
          for (const sid of recipientSockets) {
            io.to(sid).emit('dm:receive', {
              message: msg,
              senderDisplayName: store.users[from]?.displayName || from,
            });
          }
        }
        const senderSockets = userSockets.get(from);
        if (senderSockets) {
          for (const sid of senderSockets) {
            io.to(sid).emit('dm:receive', {
              message: msg,
              senderDisplayName: store.users[from]?.displayName || from,
            });
          }
        }
        ack?.({ ok: true, message: msg });
      }
    );

    // Voice Mic Status Sync
    socket.on('voice:mic-state', (payload: { active?: boolean }) => {
      const currentUser = getUsername();
      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      const p = room.players.get(currentUser);
      if (!p) return;
      p.micActive = Boolean(payload?.active);
      emitRoomState(room);
    });

    // WebRTC Mesh Signaling (scoped strictly to shared room)
    socket.on(
      'webrtc:signal',
      (payload: { targetUsername?: string; type?: string; data?: unknown }) => {
        const fromUsername = getUsername();
        const targetUsername = normalizeUsername(payload?.targetUsername);
        const code = userActiveRoom.get(fromUsername);
        if (!code || !rooms.has(code)) return;
        const room = rooms.get(code)!;
        if (!room.players.has(fromUsername) || !room.players.has(targetUsername)) return;

        const targetSockets = userSockets.get(targetUsername);
        if (!targetSockets) return;
        for (const sid of targetSockets) {
          io.to(sid).emit('webrtc:signal', {
            fromUsername,
            type: payload.type,
            data: payload.data,
          });
        }
      }
    );

    // Disconnect with Reconnect Grace Window
    socket.on('disconnect', () => {
      const currentUser = getUsername();
      const set = userSockets.get(currentUser);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          userSockets.delete(currentUser);
        }
      }

      if (isUserOnline(currentUser)) return;

      const code = userActiveRoom.get(currentUser);
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      const player = room.players.get(currentUser);
      if (!player) return;

      player.online = false;
      player.micActive = false;
      emitRoomState(room);

      const graceMs = room.phase === 'lobby' ? DISCONNECT_GRACE_LOBBY_MS : DISCONNECT_GRACE_GAME_MS;
      if (player.disconnectTimer) {
        clearTimeout(player.disconnectTimer);
      }
      player.disconnectTimer = setTimeout(() => {
        const latestRoom = rooms.get(code);
        const latestPlayer = latestRoom?.players.get(currentUser);
        if (latestRoom && latestPlayer && !latestPlayer.online) {
          removePlayerFromRoom(latestRoom, currentUser, `انقطع اتصال ${latestPlayer.displayName} وغادر الغرفة.`);
        }
      }, graceMs);
    });
  });

  // Mount Vite Dev Middleware or Static Production Build
  if (NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mafia server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
