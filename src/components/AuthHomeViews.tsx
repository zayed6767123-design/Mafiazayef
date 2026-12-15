import React, { useState } from 'react';
import {
  Camera,
  DoorOpen,
  Eye,
  EyeOff,
  LogIn,
  PlusCircle,
  Share2,
  ShieldCheck,
  Skull,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useLang } from '../i18n.tsx';
import { APP_LOGO_SRC, type GameType, type PublicUser } from '../types.ts';
import { compressAvatarFile } from '../utils/sound.ts';

interface AuthViewProps {
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AuthView({ onAuthSuccess, onNotify }: AuthViewProps) {
  const { tr } = useLang();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [avatar, setAvatar] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setAvatar(compressed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : tr('تعذر تحميل الصورة', 'Failed to load image'), true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      onNotify(tr('يرجى إدخال اسم المستخدم وكلمة المرور.', 'Please enter username and password.'), true);
      return;
    }

    setLoading(true);
    try {
      const endpoint = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        tab === 'login'
          ? { username, password }
          : { username, displayName: displayName.trim() || username.trim(), password, avatar };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data?.error || tr('حدث خطأ أثناء العملية.', 'Something went wrong.'), true);
        return;
      }
      onNotify(
        tab === 'login'
          ? tr('تم تسجيل الدخول بنجاح!', 'Signed in successfully!')
          : tr('تم إنشاء الحساب بنجاح!', 'Account created successfully!')
      );
      onAuthSuccess(data.token, data.user);
    } catch {
      onNotify(tr('تعذر الاتصال بالخادم.', 'Could not connect to server.'), true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-6 sm:py-10">
      <div className="mb-5 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt={tr('المُشتبه', 'SUSPECT')}
          referrerPolicy="no-referrer"
          className="mb-3 h-24 w-24 rounded-3xl border border-white/10 object-cover shadow-2xl shadow-emerald-950/40 sm:h-28 sm:w-28"
        />
        <h1 className="text-2xl font-black tracking-tight text-white">
          {tr('المُشتبه', 'SUSPECT')}
        </h1>
        <p className="mt-1 text-xs font-bold text-slate-400 sm:text-sm">
          {tr(
            'مافيا وإمبوستر أونلاين بالصوت والدردشة الفورية',
            'Online Mafia & Imposter with live voice & chat'
          )}
        </p>
      </div>

      <div className="w-full rounded-2xl border border-white/10 bg-[#121927]/95 p-5 shadow-2xl sm:p-6">
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#0A0F1A] p-1">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`min-h-[44px] rounded-lg text-sm font-extrabold transition ${
              tab === 'login' ? 'bg-[#10B981] text-black shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tr('دخول', 'Sign In')}
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`min-h-[44px] rounded-lg text-sm font-extrabold transition ${
              tab === 'register'
                ? 'bg-[#10B981] text-black shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tr('حساب جديد', 'Sign Up')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'register' && (
            <div className="flex flex-col items-center gap-2 pb-1">
              <label className="group flex cursor-pointer flex-col items-center gap-2">
                <div className="relative h-20 w-20 overflow-hidden rounded-full border-2 border-[#10B981] bg-[#0A0F1A]">
                  {avatar ? (
                    <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-500">
                      <Camera className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <span className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-white/10 bg-[#1A2336] px-3.5 py-1 text-xs font-bold text-[#34D399] transition group-hover:bg-[#232f47]">
                  <Camera className="h-4 w-4" />
                  {tr('صورة شخصية (اختياري)', 'Profile Photo (optional)')}
                </span>
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarPick} />
              </label>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-400">
              {tr('اسم المستخدم (إنجليزي وأرقام)', 'Username (letters & numbers)')}
            </label>
            <input
              type="text"
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="player_01"
              autoComplete="username"
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0A0F1A] px-4 text-left font-latin text-base text-white placeholder:text-slate-600 focus:border-[#10B981] focus:outline-none"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-400">
                {tr('الاسم الظاهر في اللعب (اختياري)', 'Display Name (optional)')}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={tr('اسمك في اللعب', 'Your nickname')}
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0A0F1A] px-4 text-base text-white placeholder:text-slate-600 focus:border-[#10B981] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-400">
              {tr('كلمة المرور', 'Password')}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0A0F1A] pr-4 pl-12 text-left font-latin text-base text-white placeholder:text-slate-600 focus:border-[#10B981] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? tr('إخفاء كلمة المرور', 'Hide password') : tr('إظهار كلمة المرور', 'Show password')}
                className="absolute inset-y-0 left-1 flex min-w-[44px] items-center justify-center text-[#34D399]"
              >
                {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 text-base font-black text-black shadow-lg shadow-emerald-950/40 transition hover:bg-[#34D399] active:scale-[0.98] disabled:opacity-60"
          >
            {tab === 'login' ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            {loading
              ? tr('جاري التحقق...', 'Checking...')
              : tab === 'login'
              ? tr('دخول للعبة', 'Enter Game')
              : tr('إنشاء الحساب والدخول', 'Create Account')}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-white/10 pt-3.5 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-[#34D399]" />
          <span>{tr('حساب واحد يفتح المافيا وإمبوستر والأصدقاء', 'One account for Mafia, Imposter & Friends')}</span>
        </div>
      </div>
    </div>
  );
}

interface HomeViewProps {
  user: PublicUser;
  initialRoomCode?: string;
  onCreateRoom: (gameType: GameType) => void;
  onJoinRoom: (code: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  busy: boolean;
}

export function HomeView({
  user,
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onNotify,
  busy,
}: HomeViewProps) {
  const { tr } = useLang();
  const [roomCode, setRoomCode] = useState(initialRoomCode);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    onJoinRoom(roomCode.trim().toUpperCase());
  };

  const handleShareApp = async () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin.replace('https://ais-dev-', 'https://ais-pre-')
        : '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: tr('المُشتبه | المافيا وإمبوستر', 'SUSPECT | Mafia & Imposter'),
          text: tr('انضم معي لنلعب المافيا وإمبوستر أونلاين بالصوت!', 'Join me to play Mafia & Imposter online with voice!'),
          url: origin,
        });
        return;
      } catch {
        // user cancelled or fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(origin);
      onNotify(tr('تم نسخ رابط اللعبة لمشاركته مع أصدقائك!', 'Game link copied to share with friends!'));
    } catch {
      onNotify(origin);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-4 sm:py-8">
      {/* Compact Header Welcome */}
      <div className="mb-5 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt={tr('المُشتبه', 'SUSPECT')}
          referrerPolicy="no-referrer"
          className="mb-2.5 h-20 w-20 rounded-2xl border border-white/10 object-cover shadow-xl sm:h-24 sm:w-24"
        />
        <h1 className="text-xl font-black text-white sm:text-2xl">
          {tr('أهلاً بك،', 'Welcome,')} <span className="text-[#34D399]">{user.displayName}</span>
        </h1>
        <p className="mt-1 text-xs font-bold text-slate-400">
          {tr('انضم بكود غرفة صديقك أو أنشئ غرفة جديدة', 'Join a friend’s room or host a new match')}
        </p>
      </div>

      {/* Join Existing Room by Code + Quick Share */}
      <div className="mx-auto mb-5 max-w-xl rounded-2xl border border-white/10 bg-[#121927]/95 p-4 shadow-xl">
        <form onSubmit={handleJoin} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            dir="ltr"
            maxLength={8}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder={tr('كود الغرفة (مثال A7K2P)', 'Room code (e.g. A7K2P)')}
            className="min-h-[48px] flex-1 rounded-xl border border-white/10 bg-[#0A0F1A] px-4 text-center font-latin text-lg font-black tracking-[0.18em] text-[#34D399] uppercase placeholder:text-xs placeholder:font-bold placeholder:tracking-normal placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !roomCode.trim()}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 text-sm font-black text-black transition hover:bg-[#34D399] active:scale-[0.98] disabled:opacity-45 sm:flex-none"
            >
              <DoorOpen className="h-5 w-5" />
              {tr('دخول', 'Join')}
            </button>
            <button
              type="button"
              onClick={() => void handleShareApp()}
              title={tr('مشاركة رابط اللعبة مع أصدقائك', 'Share game link with friends')}
              aria-label={tr('مشاركة رابط اللعبة', 'Share game link')}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1A2336] px-4 text-xs font-extrabold text-slate-200 transition hover:border-[#10B981]/50 hover:text-[#34D399]"
            >
              <Share2 className="h-4 w-4 text-[#34D399]" />
              <span>{tr('شير', 'Share')}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Two Game Modes Selection */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Game 1: Mafia */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121927]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]">
                  <Skull className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">{tr('المافيا', 'Mafia')}</h2>
                  <div className="font-latin text-[11px] font-bold text-[#34D399]">
                    {tr('تحقيق واستنتاج ليلي ونهاري', 'SOCIAL DEDUCTION')}
                  </div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-300 tabular-nums">
                {tr('4 – 14 لاعب', '4 – 14 players')}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              {tr(
                'مافيا، طبيب، محقق، ومواطنون — مع أدلة جنائية كل صباح، سجل تصويت، ونظام توجيه الشك.',
                'Mafia, Doctor, Detective & Citizens — with morning forensic clues, vote history, and accusation tools.'
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('mafia')}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 text-sm font-black text-black shadow-lg shadow-emerald-950/30 transition hover:bg-[#34D399] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            {tr('إنشاء غرفة مافيا', 'Create Mafia Room')}
          </button>
        </div>

        {/* Game 2: Imposter */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121927]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">{tr('إمبوستر', 'Imposter')}</h2>
                  <div className="font-latin text-[11px] font-bold text-rose-400">
                    {tr('مين اللي برا السالفة؟', 'WHO IS OUT OF THE LOOP?')}
                  </div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-300 tabular-nums">
                {tr('3 – 12 لاعب', '3 – 12 players')}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              {tr(
                'الجميع يعرف الكلمة السرية عدا الإمبوستر (برا السالفة)! قدّم تلميحك وكشفه قبل ما يخمنها.',
                'Everyone knows the secret word except the Imposter! Drop clever hints and catch them before they guess it.'
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('imposter')}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-black text-white shadow-lg shadow-rose-950/30 transition hover:bg-[#fb7185] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            {tr('إنشاء غرفة إمبوستر', 'Create Imposter Room')}
          </button>
        </div>
      </div>
    </div>
  );
}
