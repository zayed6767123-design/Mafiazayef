export type RoleType = 'mafia' | 'doctor' | 'detective' | 'citizen';

export type GamePhase = 'lobby' | 'reveal' | 'night' | 'day' | 'voting' | 'gameover';

export interface PublicUser {
  username: string;
  displayName: string;
  avatar: string;
  friends: string[];
  lastUsernameChange: number;
  online?: boolean;
}

export interface SearchUserItem {
  username: string;
  displayName: string;
  avatar: string;
  isFriend: boolean;
  online: boolean;
}

export interface RoomPlayer {
  username: string;
  displayName: string;
  avatar: string;
  isHost: boolean;
  online: boolean;
  alive: boolean;
  micActive: boolean;
  hasActed: boolean;
  hasVoted: boolean;
  role?: RoleType; // Only populated at gameover or privately for self/mafia
}

export interface ChatMessage {
  id: string;
  senderUsername: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  timestamp: number;
  channel: 'room' | 'mafia' | 'spectator' | 'system';
}

export interface DirectMessage {
  id: string;
  from: string;
  to: string;
  text: string;
  timestamp: number;
}

export interface DetectiveClue {
  targetUsername: string;
  targetName: string;
  isMafia: boolean;
  round: number;
}

export interface RoomStatePayload {
  code: string;
  hostUsername: string;
  phase: GamePhase;
  round: number;
  timerSeconds: number;
  phaseEndsAt: number | null;
  lastEventText: string;
  winner: 'mafia' | 'town' | null;
  players: RoomPlayer[];
  votesSummary: Record<string, number>;
  skipVotes: number;
  roomMessages: ChatMessage[];
}

export interface PrivateGameStatePayload {
  role: RoleType | null;
  mafiaTeammates: string[];
  mafiaVotes: Record<string, string>; // mafiaUsername -> targetUsername
  nightChoice: string | null;
  dayVoteChoice: string | null; // username or 'skip'
  detectiveClues: DetectiveClue[];
  mafiaMessages: ChatMessage[];
  spectatorMessages: ChatMessage[];
  deathReason: string | null;
}

export const ROLE_META: Record<
  RoleType,
  {
    title: string;
    english: string;
    description: string;
    image: string;
    accentColor: string;
    badgeBg: string;
  }
> = {
  mafia: {
    title: 'المافيا',
    english: 'MAFIA',
    description: 'اعمل سراً مع فريقك لتصفية أهل المدينة ليلاً دون أن يكشفك أحد نهاراً.',
    image: '/src/assets/images/role_mafia_1797334150750.jpg',
    accentColor: '#ff3b5c',
    badgeBg: 'bg-rose-950/90 border-rose-500 text-rose-200',
  },
  doctor: {
    title: 'الطبيب',
    english: 'DOCTOR',
    description: 'اختر شخصاً كل ليلة لحمايته من هجوم المافيا، ويمكنك حماية نفسك أيضاً.',
    image: '/src/assets/images/role_doctor_1797334151670.jpg',
    accentColor: '#34d399',
    badgeBg: 'bg-emerald-950/90 border-emerald-500 text-emerald-200',
  },
  detective: {
    title: 'المحقق',
    english: 'DETECTIVE',
    description: 'افحص هوية لاعب واحد كل ليلة لتعرف إن كان من المافيا أم بريئاً.',
    image: '/src/assets/images/role_detective_1797334152127.jpg',
    accentColor: '#60a5fa',
    badgeBg: 'bg-sky-950/90 border-sky-500 text-sky-200',
  },
  citizen: {
    title: 'المواطن',
    english: 'CITIZEN',
    description: 'استمع للنقاش، حلل التلميحات، وصوّت نهاراً لكشف المافيا وحماية المدينة.',
    image: '/src/assets/images/role_citizen_1797334151202.jpg',
    accentColor: '#FFC928',
    badgeBg: 'bg-amber-950/90 border-amber-400 text-amber-200',
  },
};

export const APP_LOGO_SRC = '/assets/aistudio/logo_ceab797f.png';
