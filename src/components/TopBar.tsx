import { useState } from 'react';
import {
  Globe,
  Home,
  Info,
  Menu,
  QrCode,
  Search,
  Settings,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLang } from '../i18n.tsx';
import { APP_LOGO_SRC, type PublicUser } from '../types.ts';
import { getInitialsAvatar } from '../utils/sound.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface TopBarProps {
  user: PublicUser | null;
  inRoom: boolean;
  globalMute: boolean;
  unreadDmCount: number;
  onToggleMute: () => void;
  onOpenModal: (modal: 'about' | 'settings' | 'rules' | 'friends' | 'search' | 'qr') => void;
  onGoHome: () => void;
}

export function TopBar({
  user,
  inRoom,
  globalMute,
  unreadDmCount,
  onToggleMute,
  onOpenModal,
  onGoHome,
}: TopBarProps) {
  const { isEn, toggleLang, tr } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);

  const openAndCloseMenu = (modal: 'about' | 'settings' | 'rules' | 'friends' | 'search' | 'qr') => {
    setMenuOpen(false);
    onOpenModal(modal);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#0A0F1A]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Brand or User Profile */}
        <div className="flex min-w-0 items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex min-h-[38px] items-center gap-2 rounded-full border border-white/15 bg-[#121927] px-2.5 py-1 transition hover:border-[#10B981]/70 active:scale-[0.98]"
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.displayName}
                  className="h-7 w-7 shrink-0 rounded-full border border-[#10B981] object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#10B981] bg-[#1A2336] text-xs font-extrabold text-[#34D399]">
                  {getInitialsAvatar(user.displayName)}
                </div>
              )}
              <span className="max-w-[92px] truncate text-xs font-bold text-slate-100 sm:max-w-[130px] sm:text-sm">
                {user.displayName}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <img
                src={APP_LOGO_SRC}
                alt={tr('المُشتبه', 'SUSPECT')}
                className="h-8 w-8 rounded-lg border border-white/10 object-cover"
              />
              <span className="whitespace-nowrap text-base font-black tracking-wide text-[#34D399]">
                {tr('المُشتبه', 'SUSPECT')}
              </span>
            </div>
          )}
        </div>

        {/* Clean Action Bar */}
        <nav className="flex shrink-0 items-center gap-1" aria-label={tr('أدوات سريعة', 'Quick tools')}>
          <button
            type="button"
            onClick={toggleLang}
            title={isEn ? 'التبديل للعربية' : 'Switch to English'}
            aria-label={isEn ? 'التبديل للعربية' : 'Switch to English'}
            className="flex min-h-[38px] items-center gap-1 rounded-xl border border-white/10 bg-[#121927] px-2.5 text-xs font-extrabold text-slate-200 transition hover:border-[#10B981]/50 hover:text-[#34D399]"
          >
            <Globe className="h-3.5 w-3.5 text-[#34D399]" />
            <span className="font-latin">{isEn ? 'عربي' : 'EN'}</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            title={globalMute ? tr('تشغيل الصوت', 'Unmute Audio') : tr('كتم الصوت', 'Mute Audio')}
            aria-label={globalMute ? tr('تشغيل الصوت', 'Unmute Audio') : tr('كتم الصوت', 'Mute Audio')}
            onClick={onToggleMute}
            className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition active:scale-95 ${
              globalMute
                ? 'bg-rose-950/70 text-rose-400 hover:bg-rose-900/80'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {globalMute ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5 text-[#34D399]" />}
          </button>

          {user && (
            <button
              type="button"
              title={tr('الأصدقاء', 'Friends')}
              aria-label={tr('الأصدقاء', 'Friends')}
              onClick={() => onOpenModal('friends')}
              className="relative flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-white/10 active:scale-95"
            >
              <Users className="h-5 w-5 text-[#34D399]" />
              {unreadDmCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadDmCount}
                </span>
              )}
            </button>
          )}

          {inRoom && (
            <button
              type="button"
              title={tr('العودة للرئيسية', 'Back Home')}
              aria-label={tr('العودة للرئيسية', 'Back Home')}
              onClick={onGoHome}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 transition hover:bg-rose-500/35"
            >
              <Home className="h-5 w-5" />
            </button>
          )}

          {/* Unified Clean Menu Button */}
          <div className="relative">
            <button
              type="button"
              aria-label={tr('القائمة', 'Menu')}
              onClick={() => setMenuOpen((v) => !v)}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/10 bg-[#121927] text-slate-200 transition hover:border-[#10B981]/50"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  className={`absolute top-12 z-50 w-52 rounded-2xl border border-white/15 bg-[#121927] p-2 shadow-2xl ${
                    isEn ? 'right-0' : 'left-0'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openAndCloseMenu('qr')}
                    className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-start text-xs font-extrabold text-white hover:bg-white/10"
                  >
                    <QrCode className="h-4 w-4 text-[#34D399]" />
                    <span>{tr('مشاركة الرابط (QR)', 'Share Link & QR')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAndCloseMenu('rules')}
                    className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-start text-xs font-extrabold text-white hover:bg-white/10"
                  >
                    <Info className="h-4 w-4 text-[#34D399]" />
                    <span>{tr('قوانين الألعاب', 'Game Rules')}</span>
                  </button>
                  {user && (
                    <>
                      <button
                        type="button"
                        onClick={() => openAndCloseMenu('search')}
                        className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-start text-xs font-extrabold text-white hover:bg-white/10"
                      >
                        <Search className="h-4 w-4 text-[#34D399]" />
                        <span>{tr('بحث عن لاعبين', 'Find Players')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAndCloseMenu('settings')}
                        className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-start text-xs font-extrabold text-white hover:bg-white/10"
                      >
                        <Settings className="h-4 w-4 text-[#34D399]" />
                        <span>{tr('إعدادات الحساب', 'Account Settings')}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => openAndCloseMenu('about')}
                    className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-start text-xs font-extrabold text-amber-300 hover:bg-white/10"
                  >
                    <span>{tr('تواصل مع المطور', 'Contact Developer')}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
