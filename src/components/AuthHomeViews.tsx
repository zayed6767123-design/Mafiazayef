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
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-6 sm:py-10">
      <div className="mb-4 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt="ألعاب زايد — المافيا وإمبوستر"
          referrerPolicy="no-referrer"
          className="mb-2 h-24 w-24 object-contain mix-blend-screen sm:h-28 sm:w-28"
        />
        <p className="text-xs font-bold text-slate-400 sm:text-sm">
          مافيا زايد وإمبوستر زايد أونلاين بالصوت والدردشة
        </p>
      </div>

      <div className="w-full rounded-2xl border border-white/10 bg-[#12151e]/95 p-5 shadow-2xl sm:p-6">
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#090b10] p-1">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`min-h-[44px] rounded-lg text-sm font-extrabold transition ${
              tab === 'login'
                ? 'bg-[#F5B82E] text-black shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            دخول
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`min-h-[44px] rounded-lg text-sm font-extrabold transition ${
              tab === 'register'
                ? 'bg-[#F5B82E] text-black shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'register' && (
            <div className="flex flex-col items-center gap-2 pb-1">
              <label className="group flex cursor-pointer flex-col items-center gap-2">
                <div className="relative h-20 w-20 overflow-hidden rounded-full border-2 border-[#F5B82E] bg-[#080a0f]">
                  {avatar ? (
                    <img src={avatar} alt="معاينة الصورة" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-500">
                      <Camera className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <span className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-white/10 bg-[#181c28] px-3.5 py-1 text-xs font-bold text-[#F5B82E] transition group-hover:bg-[#222838]">
                  <Camera className="h-4 w-4" />
                  صورة شخصية (اختياري)
                </span>
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarPick} />
              </label>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-400">
              اسم المستخدم (إنجليزي وأرقام)
            </label>
            <input
              type="text"
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="zayed_01"
              autoComplete="username"
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#090b10] px-4 text-left font-latin text-base text-white placeholder:text-slate-600 focus:border-[#F5B82E] focus:outline-none"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-400">
                الاسم الظاهر في اللعب (اختياري)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="زايد"
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#090b10] px-4 text-base text-white placeholder:text-slate-600 focus:border-[#F5B82E] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-400">كلمة المرور</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#090b10] pr-4 pl-12 text-left font-latin text-base text-white placeholder:text-slate-600 focus:border-[#F5B82E] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute inset-y-0 left-1 flex min-w-[44px] items-center justify-center text-[#F5B82E]"
              >
                {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#F5B82E] px-5 text-base font-black text-black shadow-lg shadow-[#F5B82E]/15 transition hover:bg-[#ffd15c] active:scale-[0.98] disabled:opacity-60"
          >
            {tab === 'login' ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            {loading ? 'جاري التحقق...' : tab === 'login' ? 'دخول للعبة' : 'إنشاء الحساب والدخول'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-white/10 pt-3.5 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-[#F5B82E]" />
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
    <div className="mx-auto w-full max-w-4xl px-4 py-4 sm:py-8">
      {/* Compact Header Welcome */}
      <div className="mb-5 flex flex-col items-center text-center">
        <img
          src={APP_LOGO_SRC}
          alt="ألعاب زايد"
          referrerPolicy="no-referrer"
          className="mb-1.5 h-20 w-20 object-contain mix-blend-screen sm:h-24 sm:w-24"
        />
        <h1 className="text-xl font-black text-white sm:text-2xl">
          أهلاً بك، <span className="text-[#F5B82E]">{user.displayName}</span>
        </h1>
        <p className="mt-1 text-xs font-bold text-slate-400">
          انضم بكود غرفة صديقك أو أنشئ غرفة جديدة
        </p>
      </div>

      {/* Join Existing Room by Code (Quick Thumb Access First on Mobile) */}
      <div className="mx-auto mb-5 max-w-xl rounded-2xl border border-white/10 bg-[#12151e]/95 p-4 shadow-xl">
        <form onSubmit={handleJoin} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            dir="ltr"
            maxLength={8}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="كود الغرفة (مثال A7K2P)"
            className="min-h-[48px] flex-1 rounded-xl border border-white/10 bg-[#090b10] px-4 text-center font-latin text-lg font-black tracking-[0.18em] text-[#F5B82E] uppercase placeholder:text-xs placeholder:font-bold placeholder:tracking-normal placeholder:text-slate-500 focus:border-[#F5B82E] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !roomCode.trim()}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1f2637] px-6 text-sm font-black text-white transition hover:bg-[#2a3349] active:scale-[0.98] disabled:opacity-45"
          >
            <DoorOpen className="h-5 w-5 text-[#F5B82E]" />
            دخول للغرفة
          </button>
        </form>
      </div>

      {/* Two Game Modes Selection */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Game 1: Mafia Zayed */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#12151e]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#9F1239]/25 text-[#F5B82E] border border-[#F5B82E]/30">
                  <Skull className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#F5B82E]">مافيا زايد</h2>
                  <div className="font-latin text-[11px] font-bold text-slate-400">MAFIA ZAYED</div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-300 tabular-nums">4 – 14 لاعب</span>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              مافيا، طبيب، محقق، ومواطنون — مع أدلة جنائية كل صباح، سجل تصويت، ونظام توجيه الشك.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('mafia')}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F5B82E] px-4 text-sm font-black text-black shadow-lg shadow-[#F5B82E]/15 transition hover:bg-[#ffd15c] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            إنشاء غرفة مافيا
          </button>
        </div>

        {/* Game 2: Imposter Zayed */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#12151e]/95 p-5 shadow-xl">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#9F1239]/30 text-rose-300 border border-rose-500/30">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">إمبوستر زايد</h2>
                  <div className="font-latin text-[11px] font-bold text-rose-400">IMPOSTER ZAYED</div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-slate-300 tabular-nums">3 – 12 لاعب</span>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              الجميع يعرف الكلمة السرية عدا الإمبوستر (برا السالفة)! قدّم تلميحك وكشفه قبل ما يخمنها.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom('imposter')}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#9F1239] px-4 text-sm font-black text-white shadow-lg shadow-rose-950/30 transition hover:bg-[#be123c] active:scale-[0.98] disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            إنشاء غرفة إمبوستر
          </button>
        </div>
      </div>
    </div>
  );
}
