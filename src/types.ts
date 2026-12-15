import type { ImposterCategoryId } from './data/imposterWords.ts';

export type GameType = 'mafia' | 'imposter';

export type RoleType = 'mafia' | 'doctor' | 'detective' | 'citizen';

export type ImposterRoleType = 'insider' | 'imposter';

export type GamePhase =
  | 'lobby'
  | 'reveal'
  | 'night'
  | 'hints'
  | 'day'
  | 'voting'
  | 'imposter_guess'
  | 'gameover';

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
  seatNumber: number;
  isHost: boolean;
  online: boolean;
  alive: boolean;
  micActive: boolean;
  hasActed: boolean;
  hasVoted: boolean;
  hasSubmittedHint: boolean;
  role?: RoleType; // Populated at gameover in Mafia
  imposterRole?: ImposterRoleType; // Populated at gameover in Imposter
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

export interface DawnClue {
  id: string;
  round: number;
  title: string;
  text: string;
}

export interface VoteDetailRecord {
  voterUsername: string;
  voterName: string;
  targetUsername: string; // username or 'skip'
  targetName: string;
}

export interface VotingRoundHistory {
  round: number;
  outcomeText: string;
  votes: VoteDetailRecord[];
}

export interface PlayerAccusation {
  id: string;
  accuserUsername: string;
  accuserName: string;
  targetUsername: string;
  targetName: string;
  reason: string;
  timestamp: number;
}

export interface ImposterHintEntry {
  username: string;
  displayName: string;
  text: string;
  viaVoice: boolean;
  round: number;
}

export interface RoomStatePayload {
  code: string;
  gameType: GameType;
  hostUsername: string;
  phase: GamePhase;
  round: number;
  timerSeconds: number;
  phaseEndsAt: number | null;
  lastEventText: string;
  winner: 'mafia' | 'town' | 'insiders' | 'imposter' | null;
  players: RoomPlayer[];
  votesSummary: Record<string, number>;
  skipVotes: number;
  roomMessages: ChatMessage[];
  // Mafia deduction & history
  dawnClues: DawnClue[];
  voteHistory: VotingRoundHistory[];
  accusations: PlayerAccusation[];
  // Imposter config & public state
  imposterCategory: ImposterCategoryId;
  activeCategoryLabel: string;
  imposterCountSetting: 1 | 2;
  imposterHints: ImposterHintEntry[];
  imposterPrompt: string;
  imposterGuessOptions: string[];
  imposterGuessedWord: string | null;
  secretWordRevealed: string | null;
  caughtImposterName: string | null;
}

export interface PrivateGameStatePayload {
  // Mafia private state
  role: RoleType | null;
  mafiaTeammates: string[];
  mafiaVotes: Record<string, string>;
  nightChoice: string | null;
  detectiveClues: DetectiveClue[];
  mafiaMessages: ChatMessage[];
  // Imposter private state
  imposterRole: ImposterRoleType | null;
  secretWord: string | null;
  imposterTeammates: string[];
  myHintSubmitted: boolean;
  myHintText: string | null;
  // Shared
  dayVoteChoice: string | null;
  spectatorMessages: ChatMessage[];
  deathReason: string | null;
}

export const ACCUSE_REASONS_MAFIA: string[] = [
  'ينطبق عليه الدليل الجنائي',
  'صوّت ضد لاعب بريء',
  'تخطّى التصويت بشكل مريب',
  'دفاعه ضعيف أو متوتر',
  'ساكت ويحاول يضيع النقاش',
  'يتهم الناس بدون سبب واضح',
];

export const ACCUSE_REASONS_IMPOSTER: string[] = [
  'تلميحه عام ومش محدد',
  'تلميحه بعيد عن الكلمة',
  'متردد أو يقلّد تلميحات غيره',
  'يحاول يغيّر الموضوع',
  'صوّت بشكل غريب ومريب',
  'إجابته عن السؤال ما تقنع',
];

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
    description: 'استمع للنقاش، حلل الأدلة الجنائية وسجل التصويت، وصوّت لكشف المافيا.',
    image: '/src/assets/images/role_citizen_1797334151202.jpg',
    accentColor: '#10b981',
    badgeBg: 'bg-amber-950/90 border-amber-400 text-amber-200',
  },
};

export const IMPOSTER_ROLE_META: Record<
  ImposterRoleType,
  {
    title: string;
    english: string;
    description: string;
    image: string;
    badgeBg: string;
  }
> = {
  insider: {
    title: 'داخل السالفة',
    english: 'INSIDER',
    description: 'أنت تعرف الكلمة السرية! أعطِ تلميحاً ذكياً لا يكشفها للإمبوستر، واكتشف من يتصنّع المعرفة.',
    image: '/src/assets/images/role_insider_1797339583364.jpg',
    badgeBg: 'bg-emerald-950/90 border-emerald-500 text-emerald-200',
  },
  imposter: {
    title: 'الإمبوستر (برا السالفة)',
    english: 'IMPOSTER',
    description: 'أنت لا تعرف الكلمة السرية! استنتجها من تلميحاتهم وموّه عليهم، ولو كشفوك حاول تخمين الكلمة لسرقة الفوز.',
    image: '/src/assets/images/role_imposter_1797339583569.jpg',
    badgeBg: 'bg-rose-950/90 border-rose-500 text-rose-200',
  },
};

export const APP_LOGO_SRC = '/src/assets/images/suspect_game_logo_1797341802225.jpg';
