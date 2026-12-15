import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  LogOut,
  MessageCircle,
  Search,
  Send,
  Skull,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  APP_LOGO_SRC,
  IMPOSTER_ROLE_META,
  ROLE_META,
  type ChatMessage,
  type DirectMessage,
  type PublicUser,
  type SearchUserItem,
} from '../types.ts';
import { compressAvatarFile, getInitialsAvatar } from '../utils/sound.ts';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#F5B82E]/60 bg-[#12151e] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="text-lg font-black text-[#F5B82E]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Settings Modal ---------------- */
interface SettingsModalProps {
  user: PublicUser;
  token: string;
  onUpdateUser: (nextUser: PublicUser, nextToken?: string) => void;
  onLogout: () => void;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SettingsModal({
  user,
  token,
  onUpdateUser,
  onLogout,
  onClose,
  onNotify,
}: SettingsModalProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [newUsername, setNewUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const avatar = await compressAvatarFile(file);
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatar }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data?.error || 'تعذر تحديث الصورة.', true);
        return;
      }
      onUpdateUser(data.user);
      onNotify('تم تحديث الصورة الشخصية!');
    } catch {
      onNotify('حدث خطأ أثناء رفع الصورة.', true);
    }
  };

  const handleSaveDisplayName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/profile/display-name', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName: displayName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data?.error || 'تعذر حفظ الاسم.', true);
        return;
      }
      onUpdateUser(data.user);
      onNotify('تم تحديث الاسم الظاهر!');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsername = async () => {
    if (!newUsername.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/profile/username', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newUsername: newUsername.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data?.error || 'تعذر تغيير اسم المستخدم.', true);
        return;
      }
      onUpdateUser(data.user, data.token);
      onNotify('تم تغيير اسم المستخدم بنجاح!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title="إعدادات الحساب" onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-2">
          <label className="group flex cursor-pointer flex-col items-center gap-2">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.displayName}
                className="h-24 w-24 rounded-full border-2 border-[#F5B82E] object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#F5B82E] bg-[#9F1239] text-3xl font-black text-[#F5B82E]">
                {getInitialsAvatar(user.displayName)}
              </div>
            )}
            <span className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F5B82E]/50 bg-zinc-900 px-4 text-xs font-bold text-[#F5B82E] group-hover:bg-zinc-800">
              <Camera className="h-4 w-4" />
              تغيير الصورة الشخصية
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </label>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-3.5">
          <label className="block text-xs font-bold text-zinc-400">الاسم الظاهر في الغرف</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#1b1b22] px-3 text-sm text-white focus:border-[#F5B82E] focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDisplayName}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#F5B82E] px-4 text-xs font-black text-black"
            >
              <Check className="h-4 w-4" />
              حفظ
            </button>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-3.5">
          <label className="block text-xs font-bold text-zinc-400">
            اسم المستخدم (يمكن تغييره مرة كل 30 يوماً خارج الغرف)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#1b1b22] px-3 text-left font-latin text-sm text-white focus:border-[#F5B82E] focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveUsername}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-zinc-700 px-4 text-xs font-extrabold text-white hover:bg-zinc-600"
            >
              تغيير
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#9F1239] text-sm font-black text-white transition hover:bg-[#ad0039]"
        >
          <LogOut className="h-4 w-4" />
          تسجيل الخروج
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- Rules Modal ---------------- */
export function RulesModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'mafia' | 'imposter'>('mafia');

  return (
    <ModalShell title="قوانين الألعاب" onClose={onClose}>
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-black/60 p-1">
        <button
          type="button"
          onClick={() => setTab('mafia')}
          className={`min-h-[40px] rounded-lg text-xs font-black transition ${
            tab === 'mafia' ? 'bg-[#F5B82E] text-black' : 'text-zinc-300 hover:text-white'
          }`}
        >
          مافيا زايد (4–14)
        </button>
        <button
          type="button"
          onClick={() => setTab('imposter')}
          className={`min-h-[40px] rounded-lg text-xs font-black transition ${
            tab === 'imposter' ? 'bg-[#9F1239] text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          إمبوستر زايد (3–12)
        </button>
      </div>

      {tab === 'mafia' ? (
        <div className="space-y-4 text-right text-sm leading-relaxed text-zinc-200">
          <p className="rounded-xl border border-[#F5B82E]/25 bg-[#F5B82E]/10 p-3 text-xs font-bold text-[#F5B82E]">
            الحد الأدنى 4 لاعبين. كل صباح يظهر دليل جنائي حقيقي (رقم المقعد، شهود العيان، سجل التصويت) لتشك في المافيا بحجة واضحة.
          </p>

          <div className="space-y-2.5">
            {(['mafia', 'doctor', 'detective', 'citizen'] as const).map((role) => {
              const info = ROLE_META[role];
              return (
                <div key={role} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#1c1c23] p-3">
                  <img
                    src={info.image}
                    alt={info.title}
                    referrerPolicy="no-referrer"
                    className="h-14 w-11 shrink-0 rounded-lg border border-[#F5B82E]/50 object-cover"
                  />
                  <div>
                    <div className="font-black text-[#F5B82E]">{info.title}</div>
                    <p className="mt-0.5 text-xs text-zinc-300">{info.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <ul className="list-disc space-y-1.5 pr-5 text-xs text-zinc-300">
            <li>أثناء النهار، اضغط &quot;شكّيت فيه&quot; على أي لاعب واختر السبب لتوجيه أنظار المدينة نحوه.</li>
            <li>راجع سجل التصويت السابق لتعرف من دافع عن المافيا أو صوّت ضد الأبرياء.</li>
            <li>تفوز المدينة بطرد كل المافيا، وتفوز المافيا إذا تساوى عددها مع الأبرياء.</li>
          </ul>
        </div>
      ) : (
        <div className="space-y-4 text-right text-sm leading-relaxed text-zinc-200">
          <p className="rounded-xl border border-rose-500/35 bg-rose-950/35 p-3 text-xs font-bold text-rose-200">
            من 3 إلى 12 لاعب. الجميع يرى الفئة والكلمة السرية ما عدا الإمبوستر (برا السالفة) يرى الفئة فقط!
          </p>

          <div className="space-y-2.5">
            {(['insider', 'imposter'] as const).map((role) => {
              const info = IMPOSTER_ROLE_META[role];
              return (
                <div key={role} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#1c1c23] p-3">
                  <img
                    src={info.image}
                    alt={info.title}
                    referrerPolicy="no-referrer"
                    className="h-14 w-11 shrink-0 rounded-lg border border-[#F5B82E]/50 object-cover"
                  />
                  <div>
                    <div className="font-black text-[#F5B82E]">{info.title}</div>
                    <p className="mt-0.5 text-xs text-zinc-300">{info.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <ul className="list-disc space-y-1.5 pr-5 text-xs text-zinc-300">
            <li>في جولة التلميحات، كل لاعب يكتب أو يقول تلميحاً واحداً يثبت أنه يعرف الكلمة بدون كشفها.</li>
            <li>في النقاش، استجوبوا أصحاب التلميحات الغامضة ووجّهوا الشكوك قبل التصويت.</li>
            <li>حتى لو تم كشف الإمبوستر، يحصل على فرصة أخيرة لاختيار الكلمة السرية من 6 خيارات لسرقة الفوز!</li>
          </ul>
        </div>
      )}
    </ModalShell>
  );
}

/* ---------------- About / Developer Contact Modal ---------------- */
export function AboutModal({
  onClose,
  onNotify,
}: {
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const [copiedUser, setCopiedUser] = useState(false);
  const snapUsername = 'T67I9L';

  const handleCopySnap = async () => {
    try {
      await navigator.clipboard.writeText(snapUsername);
      setCopiedUser(true);
      onNotify(`تم نسخ حساب السناب شات: ${snapUsername}`);
      setTimeout(() => setCopiedUser(false), 2000);
    } catch {
      onNotify(`حساب المطور على سناب شات: ${snapUsername}`);
    }
  };

  return (
    <ModalShell title="تواصل مع المطور" onClose={onClose}>
      <div className="space-y-4 text-center">
        <img
          src={APP_LOGO_SRC}
          alt="MAFIA ZAYED"
          className="mx-auto h-24 w-24 object-contain mix-blend-screen"
        />

        <div className="rounded-2xl border border-[#FFFC00]/45 bg-[#1b1b20] p-4 space-y-3">
          <div className="text-base font-black text-[#F5B82E]">
            عندك أي اقتراحات أو ملاحظات؟ تواصل مع المطور
          </div>
          <p className="text-xs leading-relaxed text-zinc-300">
            لإرسال أفكار جديدة، تبليغ عن أي مشكلة، أو التواصل المباشر عبر تطبيق سناب شات:
          </p>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[#FFFC00]/40 bg-black/70 px-4 py-2">
            <span className="text-xs font-bold text-zinc-400">سناب المطور:</span>
            <span dir="ltr" className="font-latin text-base font-black tracking-wider text-[#FFFC00]">
              {snapUsername}
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <a
              href={`snapchat://add/${snapUsername}`}
              target="_top"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFFC00] px-4 text-sm font-black text-black shadow-lg transition hover:bg-[#fff74d] active:scale-[0.98]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                <path d="M12.166 2c2.596.02 4.825 1.883 5.197 4.49.115.803.058 1.622-.01 2.41l-.024.28c.316.143.732.162 1.07.08.308-.075.647-.012.878.187.245.211.347.551.266.885-.102.419-.443.719-.843.873l-.207.078c-.312.118-.725.274-.827.583-.068.204.018.431.147.626.64.97 1.617 1.88 2.86 2.266.337.105.595.367.674.715.083.364-.048.742-.337.967-.464.361-1.08.567-1.693.714-.148.036-.299.071-.443.112-.116.033-.197.084-.229.181-.05.15-.023.346-.011.519.019.27-.11.53-.346.666-.27.155-.598.183-.922.212l-.287.026c-.626.062-1.262.17-1.801.515-.509.326-.953.751-1.503 1.057-.585.326-1.242.495-1.916.495h-.05c-.674 0-1.331-.169-1.916-.495-.55-.306-.994-.731-1.503-1.057-.539-.345-1.175-.453-1.801-.515l-.287-.026c-.324-.029-.652-.057-.922-.212a.725.725 0 0 1-.346-.666c.012-.173.039-.369-.011-.519-.032-.097-.113-.148-.229-.181a9.8 9.8 0 0 0-.443-.112c-.613-.147-1.229-.353-1.693-.714a.933.933 0 0 1-.337-.967.937.937 0 0 1 .674-.715c1.243-.386 2.22-1.296 2.86-2.266.129-.195.215-.422.147-.626-.102-.309-.515-.465-.827-.583l-.207-.078c-.4-.154-.741-.454-.843-.873-.081-.334.021-.674.266-.885.231-.199.57-.262.878-.187.338.082.754.063 1.07-.08l-.024-.28c-.068-.788-.125-1.607-.01-2.41C7.175 3.883 9.404 2.02 12 2h.166z" />
              </svg>
              فتح حساب السناب شات في التطبيق
            </a>

            <button
              type="button"
              onClick={handleCopySnap}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/50 text-xs font-extrabold text-zinc-200 transition hover:bg-white/10"
            >
              {copiedUser ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copiedUser ? 'تم نسخ اليوزر' : `نسخ اليوزر (${snapUsername})`}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[46px] w-full rounded-xl bg-zinc-800 text-sm font-black text-white hover:bg-zinc-700"
        >
          إغلاق
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- QR Share Modal ---------------- */
interface QrShareModalProps {
  roomCode: string | null;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function QrShareModal({ roomCode, onClose, onNotify }: QrShareModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isDevPreview =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');

  const shareUrl = (() => {
    if (typeof window === 'undefined') return '';
    const origin = window.location.origin.replace('https://ais-dev-', 'https://ais-pre-');
    return roomCode ? `${origin}/?room=${encodeURIComponent(roomCode)}` : origin;
  })();

  useEffect(() => {
    if (!shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('تم نسخ الرابط!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('تعذر النسخ التلقائي، يمكنك تحديد الرابط ونسخه.', true);
    }
  };

  return (
    <ModalShell title="فتح اللعبة على جوال آخر" onClose={onClose}>
      <div className="space-y-4 text-center">
        <p className="text-xs font-bold leading-relaxed text-zinc-300 sm:text-sm">
          وجّه كاميرا الجوال الثاني نحو رمز الـ QR لفتح اللعبة مباشرة بدون كتابة الرابط
          {roomCode ? ` (سيتم تعبئة كود الغرفة ${roomCode} تلقائياً)` : ''}.
        </p>

        {qrDataUrl && (
          <div className="mx-auto inline-block rounded-2xl border-2 border-[#F5B82E] bg-white p-3 shadow-lg">
            <img src={qrDataUrl} alt="رمز QR لرابط اللعبة" className="h-52 w-52" />
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-black/60 p-3">
          <div dir="ltr" className="break-all font-latin text-xs text-zinc-300">
            {shareUrl}
          </div>
        </div>

        {isDevPreview && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-950/35 p-2.5 text-xs font-bold leading-relaxed text-amber-200">
            ملاحظة: إذا ظهر خطأ 403 للآخرين، اضغط زر Share أو Deploy في أعلى AI Studio لتفعيل الوصول العام أو نشر التطبيق.
          </p>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F5B82E] text-sm font-black text-black transition hover:bg-[#ffd54f]"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'تم نسخ الرابط' : 'نسخ رابط اللعبة'}
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- Friends Modal ---------------- */
interface FriendsModalProps {
  token: string;
  onOpenDMWith: (peer: { username: string; displayName: string; avatar: string }) => void;
  onFriendsChanged: () => void;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function FriendsModal({
  token,
  onOpenDMWith,
  onFriendsChanged,
  onClose,
  onNotify,
}: FriendsModalProps) {
  const [friends, setFriends] = useState<SearchUserItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFriends = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/friends', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.friends)) {
        setFriends(data.friends);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFriends();
  }, []);

  const handleRemove = async (username: string) => {
    const res = await fetch('/api/friends/remove', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ username }),
    });
    if (res.ok) {
      setFriends((prev) => prev.filter((f) => f.username !== username));
      onFriendsChanged();
      onNotify('تمت إزالة الصديق من القائمة.');
    }
  };

  return (
    <ModalShell title="قائمة الأصدقاء" onClose={onClose}>
      {loading ? (
        <div className="py-8 text-center text-sm text-zinc-400">جاري تحميل الأصدقاء...</div>
      ) : friends.length === 0 ? (
        <div className="py-8 text-center text-sm text-zinc-400">
          <Users className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
          لا يوجد أصدقاء مضافون بعد. ابحث عن اللاعبين لإضافتهم!
        </div>
      ) : (
        <div className="space-y-2.5">
          {friends.map((f) => (
            <div
              key={f.username}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#181c28] p-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {f.avatar ? (
                  <img
                    src={f.avatar}
                    alt={f.displayName}
                    className="h-10 w-10 shrink-0 rounded-full border border-[#F5B82E] object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F5B82E] bg-[#9F1239] font-black text-[#F5B82E]">
                    {getInitialsAvatar(f.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-white">{f.displayName}</div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <span className="font-latin">@{f.username}</span>
                    <span>·</span>
                    <span className={f.online ? 'text-emerald-400' : 'text-zinc-500'}>
                      {f.online ? 'متصل' : 'غير متصل'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDMWith({ username: f.username, displayName: f.displayName, avatar: f.avatar });
                  }}
                  title="مراسلة خاصة"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#F5B82E] text-black"
                >
                  <MessageCircle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(f.username)}
                  title="حذف صديق"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-800 text-rose-400 hover:bg-rose-950"
                >
                  <UserMinus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* ---------------- Search Users Modal ---------------- */
interface SearchUsersModalProps {
  token: string;
  onOpenDMWith: (peer: { username: string; displayName: string; avatar: string }) => void;
  onFriendsChanged: () => void;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SearchUsersModal({
  token,
  onOpenDMWith,
  onFriendsChanged,
  onClose,
  onNotify,
}: SearchUsersModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchUserItem[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setResults(data.users);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      runSearch(query);
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const toggleFriend = async (u: SearchUserItem) => {
    const endpoint = u.isFriend ? '/api/friends/remove' : '/api/friends/add';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ username: u.username }),
    });
    if (res.ok) {
      setResults((prev) =>
        prev.map((item) => (item.username === u.username ? { ...item, isFriend: !u.isFriend } : item))
      );
      onFriendsChanged();
      onNotify(u.isFriend ? 'تمت إزالته من الأصدقاء.' : `تمت إضافة ${u.displayName} للأصدقاء!`);
    }
  };

  return (
    <ModalShell title="البحث عن لاعبين" onClose={onClose}>
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم المستخدم أو الاسم..."
            className="min-h-[46px] w-full rounded-xl border border-white/15 bg-black/70 pr-10 pl-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#F5B82E] focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="py-6 text-center text-sm text-zinc-400">جاري البحث...</div>
        ) : results.length === 0 ? (
          <div className="py-6 text-center text-sm text-zinc-400">لم يتم العثور على لاعبين مطابقين.</div>
        ) : (
          <div className="space-y-2">
            {results.map((u) => (
              <div
                key={u.username}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#181c28] p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {u.avatar ? (
                    <img
                      src={u.avatar}
                      alt={u.displayName}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#F5B82E] object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F5B82E] bg-[#9F1239] font-black text-[#F5B82E]">
                      {getInitialsAvatar(u.displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold text-white">{u.displayName}</div>
                    <div className="font-latin text-xs text-zinc-400">@{u.username}</div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDMWith({ username: u.username, displayName: u.displayName, avatar: u.avatar });
                    }}
                    title="محادثة خاصة"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-800 text-[#F5B82E] hover:bg-zinc-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFriend(u)}
                    title={u.isFriend ? 'إزالة من الأصدقاء' : 'إضافة صديق'}
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
                      u.isFriend
                        ? 'bg-emerald-950 text-emerald-300'
                        : 'bg-[#F5B82E] text-black'
                    }`}
                  >
                    {u.isFriend ? <Check className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

/* ---------------- Secret Mafia Chat Modal ---------------- */
interface MafiaChatModalProps {
  messages: ChatMessage[];
  myUsername: string;
  onSend: (text: string) => void;
  onClose: () => void;
}

export function MafiaChatModal({ messages, myUsername, onSend, onClose }: MafiaChatModalProps) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text);
    setText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="flex h-[520px] max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-rose-600 bg-[#16080c] shadow-[0_0_40px_rgba(225,29,72,0.3)]">
        <div className="flex items-center justify-between border-b border-rose-500/40 bg-rose-950/70 px-4 py-3">
          <div className="flex items-center gap-2 text-base font-black text-rose-200">
            <Skull className="h-5 w-5 text-rose-400" />
            <span>شات المافيا السري</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-rose-200 hover:bg-rose-900/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-rose-300/70">
              تواصل هنا مع أعضاء المافيا سراً لاختيار الضحايا دون علم المدينة.
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderUsername === myUsername;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine ? 'bg-rose-700 text-white' : 'border border-rose-700/40 bg-black/60 text-rose-100'
                    }`}
                  >
                    <div className="mb-0.5 text-[11px] font-bold text-rose-300">
                      {mine ? 'أنت' : m.senderName}
                    </div>
                    <div className="break-words">{m.text}</div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={submit} className="flex gap-2 border-t border-rose-500/30 bg-black/70 p-3">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="رسالة سرية للمافيا..."
            className="min-h-[44px] flex-1 rounded-xl border border-rose-500/40 bg-[#1e0b11] px-3 text-sm text-white placeholder:text-rose-300/50 focus:border-rose-400 focus:outline-none"
          />
          <button
            type="submit"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-rose-600 text-white hover:bg-rose-500"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------------- Direct Messages Slide-Over Drawer ---------------- */
interface DMDrawerProps {
  open: boolean;
  token: string;
  myUsername: string;
  selectedPeer: { username: string; displayName: string; avatar: string } | null;
  onSelectPeer: (peer: { username: string; displayName: string; avatar: string } | null) => void;
  messagesByPeer: Record<string, DirectMessage[]>;
  onLoadedThread: (peerUsername: string, msgs: DirectMessage[]) => void;
  onSendDM: (to: string, text: string) => void;
  onClose: () => void;
}

export function DMDrawer({
  open,
  token,
  myUsername,
  selectedPeer,
  onSelectPeer,
  messagesByPeer,
  onLoadedThread,
  onSendDM,
  onClose,
}: DMDrawerProps) {
  const [friends, setFriends] = useState<SearchUserItem[]>([]);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/friends', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.friends) setFriends(d.friends);
      })
      .catch(() => {});
  }, [open, token]);

  useEffect(() => {
    if (!open || !selectedPeer) return;
    fetch(`/api/dm/${encodeURIComponent(selectedPeer.username)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.messages) {
          onLoadedThread(selectedPeer.username, d.messages);
        }
      })
      .catch(() => {});
  }, [open, selectedPeer?.username, token]);

  const thread = selectedPeer ? messagesByPeer[selectedPeer.username] || [] : [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length, open, selectedPeer?.username]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !text.trim()) return;
    onSendDM(selectedPeer.username, text);
    setText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-start bg-black/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#F5B82E]/40 bg-[#121216] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#17171d] px-4 py-3">
          {selectedPeer ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectPeer(null)}
                className="min-h-[40px] rounded-lg bg-zinc-800 px-2.5 text-xs font-bold text-[#F5B82E]"
              >
                رجوع
              </button>
              {selectedPeer.avatar ? (
                <img
                  src={selectedPeer.avatar}
                  alt={selectedPeer.displayName}
                  className="h-9 w-9 rounded-full border border-[#F5B82E] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F5B82E] bg-[#9F1239] text-sm font-black text-[#F5B82E]">
                  {getInitialsAvatar(selectedPeer.displayName)}
                </div>
              )}
              <div>
                <div className="text-sm font-black text-white">{selectedPeer.displayName}</div>
                <div className="font-latin text-[11px] text-zinc-400">@{selectedPeer.username}</div>
              </div>
            </div>
          ) : (
            <div className="text-base font-black text-[#F5B82E]">الرسائل الخاصة</div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الخاص"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {!selectedPeer ? (
          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {friends.length === 0 ? (
              <div className="py-12 text-center text-sm text-zinc-400">
                اختر صديقاً أو ابحث عن لاعب من شريط الأدوات لبدء محادثة خاصة.
              </div>
            ) : (
              friends.map((f) => (
                <button
                  key={f.username}
                  type="button"
                  onClick={() =>
                    onSelectPeer({
                      username: f.username,
                      displayName: f.displayName,
                      avatar: f.avatar,
                    })
                  }
                  className="flex min-h-[60px] w-full items-center justify-between rounded-xl border border-white/10 bg-[#1b1b22] p-3 text-right transition hover:border-[#F5B82E]/50"
                >
                  <div className="flex items-center gap-3">
                    {f.avatar ? (
                      <img
                        src={f.avatar}
                        alt={f.displayName}
                        className="h-10 w-10 rounded-full border border-[#F5B82E] object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F5B82E] bg-[#9F1239] font-black text-[#F5B82E]">
                        {getInitialsAvatar(f.displayName)}
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-white">{f.displayName}</div>
                      <div className="text-xs text-zinc-400">
                        {f.online ? 'متصل الآن' : 'غير متصل'}
                      </div>
                    </div>
                  </div>
                  <MessageCircle className="h-4 w-4 text-[#F5B82E]" />
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {thread.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  ابدأ المحادثة مع {selectedPeer.displayName}...
                </div>
              ) : (
                thread.map((m) => {
                  const mine = m.from === myUsername;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
                          mine ? 'bg-[#9F1239] text-white' : 'bg-[#23232c] text-zinc-100'
                        }`}
                      >
                        <div className="break-words leading-relaxed">{m.text}</div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={submit} className="flex gap-2 border-t border-white/10 bg-black/60 p-3">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="اكتب رسالة خاصة..."
                className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#1b1b22] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#F5B82E] focus:outline-none"
              />
              <button
                type="submit"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#F5B82E] text-black"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
