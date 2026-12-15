import React, { useState } from 'react';
import {
  Camera,
  DoorOpen,
  Eye,
  EyeOff,
  LogIn,
  PlusCircle,
  ShieldCheck,
  Skull,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { APP_LOGO_SRC, type GameType, type PublicUser } from '../types.ts';
import { compressAvatarFile } from '../utils/sound.ts';

interface AuthViewProps {
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AuthView({ onAuthSuccess, onNotify }: AuthViewProps) {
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
      onNotify(err instanceof Error ? err.message : 'تعذر تحميل الصورة', true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      onNotify('يرجى إدخال اسم المستخدم وكلمة المرور.', true);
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
        onNotify(data?.error || 'حدث خطأ أثناء العملية.', true);
        return;
      }
      onNotify(tab === 'login' ? 'تم تسجيل الدخول بنجاح!' : 'تم إنشاء الحساب بنجاح!');
      onAuthSuccess(data.token, data.user);
    } catch {
      onNotify('تعذر الاتصال بالخادم.', true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-8 sm:py-12">
      <div className="mb-5 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt="ألعاب زايد — المافيا وإمبوستر"
          referrerPolicy="no-referrer"
          className="mb-2 h-28 w-28 object-contain mix-blend-screen"
        />
        <p className="text-xs font-bold text-zinc-400 sm:text-sm">
          مافيا زايد وإمبوستر زايد أونلاين بالصوت والدردشة
        </p>
      </div>

      <div className="w-full rounded-2xl border border-[#FFC928]/30 bg-[#141418]/95 p-6 shadow-2xl">
        <div className="mb-6 grid grid-cols-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`min-h-[44px] pb-3 text-base font-extrabold transition ${
              tab === 'login'
                ? 'border-b-2 border-[#FFC928] text-[#FFC928]'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            دخول
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`min-h-[44px] pb-3 text-base font-extrabold transition ${
              tab === 'register'
                ? 'border-b-2 border-[#FFC928] text-[#FFC928]'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'register' && (
            <div className="flex flex-col items-center gap-2 pb-2">
              <label className="group flex cursor-pointer flex-col items-center gap-2">
                <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-[#FFC928] bg-[#0b0b0e]">
                  {avatar ? (
                    <img src={avatar} alt="معاينة الصورة" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-500">
                      <Camera className="h-8 w-8" />
                    </div>
                  )}
                </div>
                <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[#FFC928]/50 bg-zinc-900 px-4 py-1.5 text-xs font-bold text-[#FFC928] transition group-hover:bg-zinc-800">
                  <Camera className="h-4 w-4" />
                  اختر صورة شخصية (اختياري)
                </span>
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarPick} />
              </label>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-400">
              اسم المستخدم (إنجليزي وأرقام)
            </label>
            <input
              type="text"
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="zayed_01"
              autoComplete="username"
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-black/70 px-4 text-left font-latin text-base text-white placeholder:text-zinc-600 focus:border-[#FFC928] focus:outline-none"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-zinc-400">
                الاسم الظاهر في اللعب (اختياري)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="زايد"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-black/70 px-4 text-base text-white placeholder:text-zinc-600 focus:border-[#FFC928] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-zinc-400">كلمة المرور</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-black/70 pr-4 pl-12 text-left font-latin text-base text-white placeholder:text-zinc-600 focus:border-[#FFC928] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute inset-y-0 left-1 flex min-w-[44px] items-center justify-center text-[#FFC928]"
              >
                {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC928] px-5 text-base font-black text-black shadow-lg shadow-[#FFC928]/15 transition hover:bg-[#ffd54f] active:scale-[0.98] disabled:opacity-60"
          >
            {tab === 'login' ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            {loading ? 'جاري التحقق...' : tab === 'login' ? 'دخول للعبة' : 'إنشاء الحساب والدخول'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-2 border-t border-white/10 pt-4 text-xs text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-[#FFC928]" />
          <span>حساب واحد يفتح لك المافيا وإمبوستر والأصدقاء</span>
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
  busy: boolean;
}

export function HomeView({ user, initialRoomCode = '', onCreateRoom, onJoinRoom, busy }: HomeViewProps) {
  const [roomCode, setRoomCode] = useState(initialRoomCode);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    onJoinRoom(roomCode.trim().toUpperCase());
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      {/* Header Welcome */}
      <div className="mb-6 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt="ألعاب زايد"
          referrerPolicy="no-referrer"
          className="mb-2 h-24 w-24 object-contain mix-blend-screen"
        />
        <h1 className="text-2xl font-black text-white sm:text-3xl">
          أهلاً بك، <span className="text-[#FFC928]">{user.displayName}</span>
        </h1>
        <p className="mt-1 text-xs font-bold text-zinc-400 sm:text-sm">
          اختر اللعبة التي تريد إنشاء غرفة لها، أو انضم بكود غرفة صديقك
        </p>
      </div>

      {/* Two Game Modes Selection */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Game 1: Mafia Zayed */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#FFC928]/40 bg-[#141418]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#90002F] text-[#FFC928]">
                  <Skull className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#FFC928]">لعبة المافيا</h2>
                  <div className="font-latin text-xs font-bold text-zinc-400">MAFIA ZAYED</div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-zinc-300 tabular-nums">4 – 14 لاعب</span>
            </div>

            <p className="text-sm leading-relaxed text-zinc-300">
              أدوار سرية (مافيا، طبيب، محقق، مواطن). تتناوب بين الليل السري والنهار مع{' '}
              <strong className="text-white">أدلة جنائية، سجل التصويت، ونظام توجيه الشك</strong> لكشف القاتل.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('mafia')}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC928] px-4 text-sm font-black text-black shadow-lg shadow-[#FFC928]/15 transition hover:bg-[#ffd54f] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            إنشاء غرفة مافيا زايد
          </button>
        </div>

        {/* Game 2: Imposter Zayed */}
        <div className="flex flex-col justify-between rounded-2xl border border-rose-500/45 bg-[#141418]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-950 text-rose-400 border border-rose-500/40">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">لعبة إمبوستر زايد</h2>
                  <div className="font-latin text-xs font-bold text-rose-400">IMPOSTER ZAYED</div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-zinc-300 tabular-nums">3 – 12 لاعب</span>
            </div>

            <p className="text-sm leading-relaxed text-zinc-300">
              الجميع يعرف الكلمة السرية ما عدا <strong className="text-rose-300">الإمبوستر (برا السالفة)</strong>!
              قدّم تلميحاً ذكياً، اسأل واستجوب بالمايك، وصوّت لكشفه قبل أن يخمن الكلمة.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('imposter')}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#90002F] px-4 text-sm font-black text-white shadow-lg shadow-rose-950/30 transition hover:bg-[#ad0039] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            إنشاء غرفة إمبوستر زايد
          </button>
        </div>
      </div>

      {/* Join Existing Room by Code (Works for both games) */}
      <div className="mx-auto mt-5 max-w-md rounded-2xl border border-white/15 bg-[#141418]/95 p-5 shadow-xl">
        <form onSubmit={handleJoin} className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-extrabold text-[#FFC928]">الانضمام لغرفة أصدقائك</label>
            <span className="text-xs text-zinc-400">مافيا أو إمبوستر</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              maxLength={8}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="A7K2P"
              className="min-h-[48px] flex-1 rounded-xl border border-white/15 bg-black/70 px-4 text-center font-latin text-xl font-black tracking-[0.22em] text-[#FFC928] uppercase placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[#FFC928] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !roomCode.trim()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-zinc-800 px-5 text-sm font-black text-white transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-45"
            >
              <DoorOpen className="h-5 w-5 text-[#FFC928]" />
              انضمام
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
