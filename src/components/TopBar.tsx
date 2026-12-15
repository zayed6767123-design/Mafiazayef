import { useState } from 'react';
import {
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
import type { PublicUser } from '../types.ts';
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
  const [menuOpen, setMenuOpen] = useState(false);

  const openAndCloseMenu = (modal: 'about' | 'settings' | 'rules' | 'friends' | 'search' | 'qr') => {
    setMenuOpen(false);
    onOpenModal(modal);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#080a0f]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Profile Pill or Brand Title */}
        <div className="flex min-w-0 items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 bg-[#12151e] px-2.5 py-1 text-right transition hover:border-[#F5B82E]/70 active:scale-[0.98]"
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.displayName}
                  className="h-7 w-7 shrink-0 rounded-full border border-[#F5B82E] object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#F5B82E] bg-[#9F1239] text-xs font-extrabold text-[#F5B82E]">
                  {getInitialsAvatar(user.displayName)}
                </div>
              )}
              <span className="max-w-[96px] truncate text-xs font-bold text-[#F5B82E] sm:max-w-[130px] sm:text-sm">
                {user.displayName}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 px-1">
              <span className="whitespace-nowrap text-base font-extrabold tracking-wide text-[#F5B82E]">
                ألعاب زايد
              </span>
              <span className="font-latin text-xs font-bold text-slate-400">ZAYED</span>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <nav className="flex shrink-0 items-center gap-1" aria-label="أدوات سريعة">
          <PWAInstallButton />

          <button
            type="button"
            title={globalMute ? 'تشغيل الصوت' : 'كتم الصوت'}
            aria-label={globalMute ? 'تشغيل الصوت' : 'كتم الصوت'}
            onClick={onToggleMute}
            className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl transition active:scale-95 ${
              globalMute
                ? 'bg-rose-950/70 text-rose-400 hover:bg-rose-900/80'
                : 'text-[#F5B82E] hover:bg-white/10'
            }`}
          >
            {globalMute ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          {user && (
            <button
              type="button"
              title="الأصدقاء"
              aria-label="الأصدقاء"
              onClick={() => onOpenModal('friends')}
              className="relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#F5B82E] transition hover:bg-white/10 active:scale-95"
            >
              <Users className="h-5 w-5" />
              {unreadDmCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#9F1239] px-1 text-[10px] font-bold text-white">
                  {unreadDmCount}
                </span>
              )}
            </button>
          )}

          {/* Desktop extra buttons */}
          <div className="hidden sm:flex sm:items-center sm:gap-1">
            <button
              type="button"
              title="فتح على جوال آخر (QR)"
              aria-label="فتح على جوال آخر (QR)"
              onClick={() => onOpenModal('qr')}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#F5B82E] transition hover:bg-white/10"
            >
              <QrCode className="h-5 w-5" />
            </button>

            <button
              type="button"
              title="قوانين اللعبة"
              aria-label="قوانين اللعبة"
              onClick={() => onOpenModal('rules')}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#F5B82E] transition hover:bg-white/10"
            >
              <Info className="h-5 w-5" />
            </button>

            {user && (
              <>
                <button
                  type="button"
                  title="بحث عن لاعبين"
                  aria-label="بحث عن لاعبين"
                  onClick={() => onOpenModal('search')}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#F5B82E] transition hover:bg-white/10"
                >
                  <Search className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  title="الإعدادات"
                  aria-label="الإعدادات"
                  onClick={() => onOpenModal('settings')}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#F5B82E] transition hover:bg-white/10"
                >
                  <Settings className="h-5 w-5" />
                </button>
              </>
            )}

            <button
              type="button"
              title="تواصل مع المطور"
              aria-label="تواصل مع المطور"
              onClick={() => onOpenModal('about')}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#FFFC00] transition hover:bg-[#FFFC00]/15"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                <path d="M12.166 2c2.596.02 4.825 1.883 5.197 4.49.115.803.058 1.622-.01 2.41l-.024.28c.316.143.732.162 1.07.08.308-.075.647-.012.878.187.245.211.347.551.266.885-.102.419-.443.719-.843.873l-.207.078c-.312.118-.725.274-.827.583-.068.204.018.431.147.626.64.97 1.617 1.88 2.86 2.266.337.105.595.367.674.715.083.364-.048.742-.337.967-.464.361-1.08.567-1.693.714-.148.036-.299.071-.443.112-.116.033-.197.084-.229.181-.05.15-.023.346-.011.519.019.27-.11.53-.346.666-.27.155-.598.183-.922.212l-.287.026c-.626.062-1.262.17-1.801.515-.509.326-.953.751-1.503 1.057-.585.326-1.242.495-1.916.495h-.05c-.674 0-1.331-.169-1.916-.495-.55-.306-.994-.731-1.503-1.057-.539-.345-1.175-.453-1.801-.515l-.287-.026c-.324-.029-.652-.057-.922-.212a.725.725 0 0 1-.346-.666c.012-.173.039-.369-.011-.519-.032-.097-.113-.148-.229-.181a9.8 9.8 0 0 0-.443-.112c-.613-.147-1.229-.353-1.693-.714a.933.933 0 0 1-.337-.967.937.937 0 0 1 .674-.715c1.243-.386 2.22-1.296 2.86-2.266.129-.195.215-.422.147-.626-.102-.309-.515-.465-.827-.583l-.207-.078c-.4-.154-.741-.454-.843-.873-.081-.334.021-.674.266-.885.231-.199.57-.262.878-.187.338.082.754.063 1.07-.08l-.024-.28c-.068-.788-.125-1.607-.01-2.41C7.175 3.883 9.404 2.02 12 2h.166z" />
              </svg>
            </button>
          </div>

          {inRoom && (
            <button
              type="button"
              title="العودة للرئيسية"
              aria-label="العودة للرئيسية"
              onClick={onGoHome}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#9F1239]/55 text-[#F5B82E] transition hover:bg-[#9F1239]"
            >
              <Home className="h-5 w-5" />
            </button>
          )}

          {/* Mobile compact overflow menu */}
          <div className="relative sm:hidden">
            <button
              type="button"
              aria-label="القائمة"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#12151e] text-[#F5B82E]"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {menuOpen && (
              <div className="absolute left-0 top-12 z-50 w-52 rounded-2xl border border-white/15 bg-[#12151e] p-2 shadow-2xl">
                <button
                  type="button"
                  onClick={() => openAndCloseMenu('qr')}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-right text-xs font-extrabold text-white hover:bg-white/10"
                >
                  <QrCode className="h-4 w-4 text-[#F5B82E]" />
                  <span>مشاركة الرابط (QR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAndCloseMenu('rules')}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-right text-xs font-extrabold text-white hover:bg-white/10"
                >
                  <Info className="h-4 w-4 text-[#F5B82E]" />
                  <span>قوانين الألعاب</span>
                </button>
                {user && (
                  <>
                    <button
                      type="button"
                      onClick={() => openAndCloseMenu('search')}
                      className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-right text-xs font-extrabold text-white hover:bg-white/10"
                    >
                      <Search className="h-4 w-4 text-[#F5B82E]" />
                      <span>بحث عن لاعبين</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAndCloseMenu('settings')}
                      className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-right text-xs font-extrabold text-white hover:bg-white/10"
                    >
                      <Settings className="h-4 w-4 text-[#F5B82E]" />
                      <span>إعدادات الحساب</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => openAndCloseMenu('about')}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-right text-xs font-extrabold text-[#FFFC00] hover:bg-white/10"
                >
                  <span>تواصل مع المطور (سناب)</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
