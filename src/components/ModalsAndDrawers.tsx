import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Globe,
  LogOut,
  MessageCircle,
  Search,
  Send,
  Share2,
  Skull,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useLang } from '../i18n.tsx';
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
  const { tr } = useLang();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#121927] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="text-lg font-black text-[#34D399]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('إغلاق', 'Close')}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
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
  const { lang, setLang, tr } = useLang();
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
        onNotify(data?.error || tr('تعذر تحديث الصورة.', 'Failed to update photo.'), true);
        return;
      }
      onUpdateUser(data.user);
      onNotify(tr('تم تحديث الصورة الشخصية!', 'Profile photo updated!'));
    } catch {
      onNotify(tr('حدث خطأ أثناء رفع الصورة.', 'Failed uploading photo.'), true);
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
        onNotify(data?.error || tr('تعذر حفظ الاسم.', 'Failed to save name.'), true);
        return;
      }
      onUpdateUser(data.user);
      onNotify(tr('تم تحديث الاسم الظاهر!', 'Display name updated!'));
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
        onNotify(data?.error || tr('تعذر تغيير اسم المستخدم.', 'Failed to change username.'), true);
        return;
      }
      onUpdateUser(data.user, data.token);
      onNotify(tr('تم تغيير اسم المستخدم بنجاح!', 'Username updated!'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={tr('إعدادات الحساب', 'Account Settings')} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2">
          <label className="group flex cursor-pointer flex-col items-center gap-2">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.displayName}
                className="h-20 w-20 rounded-full border-2 border-[#10B981] object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#10B981] bg-[#1A2336] text-2xl font-black text-[#34D399]">
                {getInitialsAvatar(user.displayName)}
              </div>
            )}
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-white/10 bg-[#1A2336] px-4 text-xs font-bold text-[#34D399] group-hover:bg-[#232f47]">
              <Camera className="h-4 w-4" />
              {tr('تغيير الصورة الشخصية', 'Change Profile Photo')}
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </label>
        </div>

        {/* Language Preference */}
        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0A0F1A]/75 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <Globe className="h-3.5 w-3.5 text-[#34D399]" />
            <span>{tr('لغة الواجهة', 'App Language')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`min-h-[40px] rounded-xl text-xs font-black transition ${
                lang === 'ar' ? 'bg-[#10B981] text-black' : 'border border-white/10 bg-[#1A2336] text-slate-300'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`font-latin min-h-[40px] rounded-xl text-xs font-black transition ${
                lang === 'en' ? 'bg-[#10B981] text-black' : 'border border-white/10 bg-[#1A2336] text-slate-300'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0A0F1A]/75 p-3.5">
          <label className="block text-xs font-bold text-slate-400">
            {tr('الاسم الظاهر في الغرف', 'Display Name')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#1A2336] px-3 text-sm text-white focus:border-[#10B981] focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDisplayName}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#10B981] px-4 text-xs font-black text-black"
            >
              <Check className="h-4 w-4" />
              {tr('حفظ', 'Save')}
            </button>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0A0F1A]/75 p-3.5">
          <label className="block text-xs font-bold text-slate-400">
            {tr('اسم المستخدم (كل 30 يوماً خارج الغرف)', 'Username (once every 30 days outside rooms)')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#1A2336] px-3 text-left font-latin text-sm text-white focus:border-[#10B981] focus:outline-none"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveUsername}
              className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#1A2336] px-4 text-xs font-extrabold text-white hover:bg-[#232f47]"
            >
              {tr('تغيير', 'Update')}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] text-sm font-black text-white transition hover:bg-[#fb7185]"
        >
          <LogOut className="h-4 w-4" />
          {tr('تسجيل الخروج', 'Sign Out')}
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- Rules Modal ---------------- */
export function RulesModal({ onClose }: { onClose: () => void }) {
  const { tr } = useLang();
  const [tab, setTab] = useState<'mafia' | 'imposter'>('mafia');

  return (
    <ModalShell title={tr('قوانين الألعاب', 'Game Rules')} onClose={onClose}>
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0A0F1A] p-1">
        <button
          type="button"
          onClick={() => setTab('mafia')}
          className={`min-h-[40px] rounded-lg text-xs font-black transition ${
            tab === 'mafia' ? 'bg-[#10B981] text-black' : 'text-slate-300 hover:text-white'
          }`}
        >
          {tr('المافيا (4–14)', 'Mafia (4–14)')}
        </button>
        <button
          type="button"
          onClick={() => setTab('imposter')}
          className={`min-h-[40px] rounded-lg text-xs font-black transition ${
            tab === 'imposter' ? 'bg-[#F43F5E] text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          {tr('إمبوستر (3–12)', 'Imposter (3–12)')}
        </button>
      </div>

      {tab === 'mafia' ? (
        <div className="space-y-4 text-sm leading-relaxed text-slate-200">
          <p className="rounded-xl border border-[#10B981]/25 bg-[#10B981]/10 p-3 text-xs font-bold text-[#34D399]">
            {tr(
              'الحد الأدنى 4 لاعبين. كل صباح يظهر دليل جنائي حقيقي (رقم المقعد، شهود العيان، سجل التصويت) لتشك في المافيا بحجة واضحة.',
              'Minimum 4 players. Every morning a real forensic clue appears (seat number, proximity, voting trail) to deduce who the Mafia is.'
            )}
          </p>

          <div className="space-y-2.5">
            {(['mafia', 'doctor', 'detective', 'citizen'] as const).map((role) => {
              const info = ROLE_META[role];
              return (
                <div key={role} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#1A2336] p-3">
                  <img
                    src={info.image}
                    alt={tr(info.title, info.english)}
                    referrerPolicy="no-referrer"
                    className="h-14 w-11 shrink-0 rounded-lg border border-white/20 object-cover"
                  />
                  <div>
                    <div className="font-black text-[#34D399]">{tr(info.title, info.english)}</div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {tr(
                        info.description,
                        role === 'mafia'
                          ? 'Eliminate town players secretly at night without getting caught during the day.'
                          : role === 'doctor'
                          ? 'Protect one player every night (including yourself) from the Mafia.'
                          : role === 'detective'
                          ? 'Investigate one player each night to learn if they are Mafia or innocent.'
                          : 'Analyze clues, voting history, and accuse suspects to eliminate the Mafia.'
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4 text-sm leading-relaxed text-slate-200">
          <p className="rounded-xl border border-rose-500/35 bg-rose-950/35 p-3 text-xs font-bold text-rose-200">
            {tr(
              'من 3 إلى 12 لاعب. الجميع يرى الفئة والكلمة السرية ما عدا الإمبوستر (برا السالفة) يرى الفئة فقط!',
              '3–12 players. Everyone sees the category & secret word except the Imposter, who only sees the category!'
            )}
          </p>

          <div className="space-y-2.5">
            {(['insider', 'imposter'] as const).map((role) => {
              const info = IMPOSTER_ROLE_META[role];
              return (
                <div key={role} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#1A2336] p-3">
                  <img
                    src={info.image}
                    alt={tr(info.title, info.english)}
                    referrerPolicy="no-referrer"
                    className="h-14 w-11 shrink-0 rounded-lg border border-white/20 object-cover"
                  />
                  <div>
                    <div className="font-black text-[#34D399]">{tr(info.title, info.english)}</div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {tr(
                        info.description,
                        role === 'insider'
                          ? 'You know the secret word! Give a clever clue without making it obvious to the Imposter.'
                          : 'You do not know the secret word! Blend in, and if voted out you get one last guess to steal the win.'
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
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
  const { tr } = useLang();
  const [copiedUser, setCopiedUser] = useState(false);
  const snapUsername = 'T67I9L';

  const handleCopySnap = async () => {
    try {
      await navigator.clipboard.writeText(snapUsername);
      setCopiedUser(true);
      onNotify(tr(`تم نسخ حساب السناب شات: ${snapUsername}`, `Snapchat copied: ${snapUsername}`));
      setTimeout(() => setCopiedUser(false), 2000);
    } catch {
      onNotify(`Snapchat: ${snapUsername}`);
    }
  };

  return (
    <ModalShell title={tr('تواصل مع المطور', 'Contact Developer')} onClose={onClose}>
      <div className="space-y-4 text-center">
        <img
          src={APP_LOGO_SRC}
          alt={tr('المُشتبه', 'SUSPECT')}
          className="mx-auto h-20 w-20 rounded-2xl border border-white/10 object-cover shadow-lg"
        />

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#1A2336] p-4">
          <div className="text-base font-black text-[#34D399]">
            {tr('عندك اقتراح أو ملاحظة؟ تواصل معنا', 'Got feedback or ideas? Reach out')}
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            {tr(
              'لإرسال أفكار جديدة أو التبليغ عن أي مشكلة عبر سناب شات:',
              'Send feature ideas or bug reports directly on Snapchat:'
            )}
          </p>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[#FFFC00]/40 bg-[#0A0F1A] px-4 py-2">
            <span className="text-xs font-bold text-slate-400">Snapchat:</span>
            <span dir="ltr" className="font-latin text-base font-black tracking-wider text-[#FFFC00]">
              {snapUsername}
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <a
              href={`snapchat://add/${snapUsername}`}
              target="_top"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFFC00] px-4 text-sm font-black text-black shadow-lg transition hover:bg-[#fff74d] active:scale-[0.98]"
            >
              {tr('فتح سناب شات', 'Open Snapchat')}
            </a>

            <button
              type="button"
              onClick={handleCopySnap}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0A0F1A] text-xs font-extrabold text-slate-200 transition hover:bg-white/10"
            >
              {copiedUser ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copiedUser ? tr('تم النسخ', 'Copied') : `${tr('نسخ اليوزر', 'Copy Username')} (${snapUsername})`}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl bg-[#1A2336] text-sm font-black text-white hover:bg-[#232f47]"
        >
          {tr('إغلاق', 'Close')}
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- QR & Share Modal ---------------- */
interface QrShareModalProps {
  roomCode: string | null;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function QrShareModal({ roomCode, onClose, onNotify }: QrShareModalProps) {
  const { tr } = useLang();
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
      width: 240,
      margin: 2,
      color: { dark: '#0A0F1A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify(tr('تم نسخ الرابط!', 'Link copied!'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(shareUrl);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: tr('المُشتبه | المافيا وإمبوستر', 'SUSPECT | Mafia & Imposter'),
          text: roomCode
            ? tr(`انضم لغرفتي الآن! كود الغرفة: ${roomCode}`, `Join my room! Code: ${roomCode}`)
            : tr('انضم معي لنلعب المافيا وإمبوستر أونلاين!', 'Join me to play Mafia & Imposter online!'),
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopy();
  };

  return (
    <ModalShell title={tr('مشاركة اللعبة مع أصدقائك', 'Share With Friends')} onClose={onClose}>
      <div className="space-y-4 text-center">
        <p className="text-xs font-bold leading-relaxed text-slate-300 sm:text-sm">
          {roomCode
            ? tr(
                `امسح الكود أو أرسل الرابط لأصحابك للدخول للغرفة (${roomCode}) مباشرة:`,
                `Scan QR or send the invite link to join room (${roomCode}) directly:`
              )
            : tr(
                'امسح الرمز بكاميرا جوال صديقك أو شاركه الرابط مباشرة:',
                'Scan QR with a friend’s phone or share the link directly:'
              )}
        </p>

        {qrDataUrl && (
          <div className="mx-auto inline-block rounded-2xl border-2 border-[#10B981] bg-white p-3 shadow-lg">
            <img src={qrDataUrl} alt="QR Code" className="h-48 w-48" />
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-[#0A0F1A] p-3">
          <div dir="ltr" className="break-all font-latin text-xs text-slate-300">
            {shareUrl}
          </div>
        </div>

        {isDevPreview && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-950/35 p-2.5 text-xs font-bold leading-relaxed text-amber-200">
            {tr(
              'ملاحظة: إذا ظهر خطأ 403 للآخرين، اضغط Share أو Deploy في أعلى AI Studio.',
              'Note: If others see 403, click Share or Deploy at the top of AI Studio.'
            )}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#10B981] text-xs font-black text-black transition hover:bg-[#34D399]"
          >
            <Share2 className="h-4 w-4" />
            {tr('مشاركة سريعة', 'Share Now')}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1A2336] text-xs font-black text-white transition hover:bg-[#232f47]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? tr('تم النسخ', 'Copied') : tr('نسخ الرابط', 'Copy Link')}
          </button>
        </div>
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
  const { tr } = useLang();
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
      onNotify(tr('تمت إزالة الصديق من القائمة.', 'Friend removed.'));
    }
  };

  return (
    <ModalShell title={tr('قائمة الأصدقاء', 'Friends')} onClose={onClose}>
      {loading ? (
        <div className="py-8 text-center text-sm text-slate-400">{tr('جاري التحميل...', 'Loading...')}</div>
      ) : friends.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          <Users className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          {tr('لا يوجد أصدقاء بعد. ابحث عن لاعبين لإضافتهم!', 'No friends yet. Search for players to add them!')}
        </div>
      ) : (
        <div className="space-y-2.5">
          {friends.map((f) => (
            <div
              key={f.username}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1A2336] p-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {f.avatar ? (
                  <img
                    src={f.avatar}
                    alt={f.displayName}
                    className="h-10 w-10 shrink-0 rounded-full border border-[#10B981] object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#10B981] bg-[#121927] font-black text-[#34D399]">
                    {getInitialsAvatar(f.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-white">{f.displayName}</div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span className="font-latin">@{f.username}</span>
                    <span>·</span>
                    <span className={f.online ? 'text-emerald-400' : 'text-slate-500'}>
                      {f.online ? tr('متصل', 'Online') : tr('غير متصل', 'Offline')}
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
                  title={tr('مراسلة خاصة', 'Direct Message')}
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#10B981] text-black"
                >
                  <MessageCircle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(f.username)}
                  title={tr('حذف صديق', 'Remove Friend')}
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#121927] text-rose-400 hover:bg-rose-950"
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
  const { tr } = useLang();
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
      onNotify(
        u.isFriend
          ? tr('تمت إزالته من الأصدقاء.', 'Removed from friends.')
          : tr(`تمت إضافة ${u.displayName} للأصدقاء!`, `${u.displayName} added to friends!`)
      );
    }
  };

  return (
    <ModalShell title={tr('البحث عن لاعبين', 'Find Players')} onClose={onClose}>
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('ابحث باسم المستخدم أو الاسم...', 'Search by username or name...')}
            className="min-h-[46px] w-full rounded-xl border border-white/10 bg-[#0A0F1A] ps-10 pe-3 text-sm text-white placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="py-6 text-center text-sm text-slate-400">{tr('جاري البحث...', 'Searching...')}</div>
        ) : results.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-400">
            {tr('لم يتم العثور على لاعبين مطابقين.', 'No matching players found.')}
          </div>
        ) : (
          <div className="space-y-2">
            {results.map((u) => (
              <div
                key={u.username}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1A2336] p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {u.avatar ? (
                    <img
                      src={u.avatar}
                      alt={u.displayName}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#10B981] object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#10B981] bg-[#121927] font-black text-[#34D399]">
                      {getInitialsAvatar(u.displayName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold text-white">{u.displayName}</div>
                    <div className="font-latin text-xs text-slate-400">@{u.username}</div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDMWith({ username: u.username, displayName: u.displayName, avatar: u.avatar });
                    }}
                    title={tr('محادثة خاصة', 'Direct Message')}
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-[#121927] text-[#34D399] hover:bg-white/10"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFriend(u)}
                    title={u.isFriend ? tr('إزالة من الأصدقاء', 'Remove friend') : tr('إضافة صديق', 'Add friend')}
                    className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl ${
                      u.isFriend ? 'bg-emerald-950 text-emerald-300' : 'bg-[#10B981] text-black'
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
  const { tr } = useLang();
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
      <div className="flex h-[520px] max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-rose-500/70 bg-[#150c14] shadow-2xl">
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-950/60 px-4 py-3">
          <div className="flex items-center gap-2 text-base font-black text-rose-200">
            <Skull className="h-5 w-5 text-rose-400" />
            <span>{tr('شات المافيا السري', 'Secret Mafia Chat')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('إغلاق', 'Close')}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-rose-200 hover:bg-rose-900/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-rose-300/70">
              {tr(
                'تواصل هنا مع أعضاء المافيا سراً لاختيار الضحايا دون علم المدينة.',
                'Coordinate secretly with your Mafia teammates here.'
              )}
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderUsername === myUsername;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                      mine ? 'bg-rose-600 text-white' : 'border border-rose-700/40 bg-black/60 text-rose-100'
                    }`}
                  >
                    <div className="mb-0.5 text-[11px] font-bold text-rose-300">
                      {mine ? tr('أنت', 'You') : m.senderName}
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
            placeholder={tr('رسالة سرية للمافيا...', 'Secret Mafia message...')}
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
  const { tr } = useLang();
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
      <div className="flex h-full w-full max-w-md flex-col border-e border-white/15 bg-[#0A0F1A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#121927] px-4 py-3">
          {selectedPeer ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectPeer(null)}
                className="min-h-[38px] rounded-lg bg-[#1A2336] px-2.5 text-xs font-bold text-[#34D399]"
              >
                {tr('رجوع', 'Back')}
              </button>
              {selectedPeer.avatar ? (
                <img
                  src={selectedPeer.avatar}
                  alt={selectedPeer.displayName}
                  className="h-9 w-9 rounded-full border border-[#10B981] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#10B981] bg-[#1A2336] text-sm font-black text-[#34D399]">
                  {getInitialsAvatar(selectedPeer.displayName)}
                </div>
              )}
              <div>
                <div className="text-sm font-black text-white">{selectedPeer.displayName}</div>
                <div className="font-latin text-[11px] text-slate-400">@{selectedPeer.username}</div>
              </div>
            </div>
          ) : (
            <div className="text-base font-black text-[#34D399]">{tr('الرسائل الخاصة', 'Direct Messages')}</div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('إغلاق الخاص', 'Close DMs')}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!selectedPeer ? (
          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {friends.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                {tr(
                  'أضف أصدقاء من القائمة للبدء بالمحادثة الخاصة.',
                  'Add friends from the menu to start a direct chat.'
                )}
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
                  className="flex min-h-[60px] w-full items-center justify-between rounded-xl border border-white/10 bg-[#121927] p-3 text-start transition hover:border-[#10B981]/50"
                >
                  <div className="flex items-center gap-3">
                    {f.avatar ? (
                      <img
                        src={f.avatar}
                        alt={f.displayName}
                        className="h-10 w-10 rounded-full border border-[#10B981] object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#10B981] bg-[#1A2336] font-black text-[#34D399]">
                        {getInitialsAvatar(f.displayName)}
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-white">{f.displayName}</div>
                      <div className="text-xs text-slate-400">
                        {f.online ? tr('متصل الآن', 'Online') : tr('غير متصل', 'Offline')}
                      </div>
                    </div>
                  </div>
                  <MessageCircle className="h-4 w-4 text-[#34D399]" />
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {thread.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  {tr(`ابدأ المحادثة مع ${selectedPeer.displayName}...`, `Start chatting with ${selectedPeer.displayName}...`)}
                </div>
              ) : (
                thread.map((m) => {
                  const mine = m.from === myUsername;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
                          mine ? 'bg-[#10B981] text-black font-bold' : 'bg-[#1A2336] text-slate-100'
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

            <form onSubmit={submit} className="flex gap-2 border-t border-white/10 bg-[#121927] p-3">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={tr('اكتب رسالة خاصة...', 'Write a message...')}
                className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0A0F1A] px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#10B981] focus:outline-none"
              />
              <button
                type="submit"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#10B981] text-black"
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
