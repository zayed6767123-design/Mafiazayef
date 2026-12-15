import {
  Home,
  Info,
  QrCode,
  Search,
  Settings,
  Users,
  Volume2,
  VolumeX,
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
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#FFC928]/30 bg-black/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-3 sm:px-6">
        {/* Right/Start side in RTL: Profile Pill or Brand Title */}
        <div className="flex items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex min-h-[44px] items-center gap-2.5 rounded-full border border-[#FFC928]/60 bg-[#17171d] px-3 py-1.5 text-right transition hover:border-[#FFC928] active:scale-[0.98]"
            >
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.displayName}
                  className="h-8 w-8 rounded-full border border-[#FFC928] object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FFC928] bg-[#90002F] text-sm font-extrabold text-[#FFC928]">
                  {getInitialsAvatar(user.displayName)}
                </div>
              )}
              <span className="max-w-[110px] truncate text-sm font-bold text-[#FFC928]">
                {user.displayName}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 px-1">
              <span className="text-base font-extrabold tracking-wide text-[#FFC928] whitespace-nowrap">
                ألعاب زايد
              </span>
              <span className="font-latin text-xs font-bold text-zinc-400">ZAYED</span>
            </div>
          )}
        </div>

        {/* Left/End side in RTL: Action Controls */}
        <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="أدوات سريعة">
          <PWAInstallButton />

          <button
            type="button"
            title="فتح على جوال آخر (QR)"
            aria-label="فتح على جوال آخر (QR)"
            onClick={() => onOpenModal('qr')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFC928] transition hover:bg-[#FFC928]/15 active:scale-95"
          >
            <QrCode className="h-5 w-5" />
          </button>

          <button
            type="button"
            title="تواصل مع المطور (سناب شات)"
            aria-label="تواصل مع المطور (سناب شات)"
            onClick={() => onOpenModal('about')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFFC00] transition hover:bg-[#FFFC00]/15 active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
              <path d="M12.166 2c2.596.02 4.825 1.883 5.197 4.49.115.803.058 1.622-.01 2.41l-.024.28c.316.143.732.162 1.07.08.308-.075.647-.012.878.187.245.211.347.551.266.885-.102.419-.443.719-.843.873l-.207.078c-.312.118-.725.274-.827.583-.068.204.018.431.147.626.64.97 1.617 1.88 2.86 2.266.337.105.595.367.674.715.083.364-.048.742-.337.967-.464.361-1.08.567-1.693.714-.148.036-.299.071-.443.112-.116.033-.197.084-.229.181-.05.15-.023.346-.011.519.019.27-.11.53-.346.666-.27.155-.598.183-.922.212l-.287.026c-.626.062-1.262.17-1.801.515-.509.326-.953.751-1.503 1.057-.585.326-1.242.495-1.916.495h-.05c-.674 0-1.331-.169-1.916-.495-.55-.306-.994-.731-1.503-1.057-.539-.345-1.175-.453-1.801-.515l-.287-.026c-.324-.029-.652-.057-.922-.212a.725.725 0 0 1-.346-.666c.012-.173.039-.369-.011-.519-.032-.097-.113-.148-.229-.181a9.8 9.8 0 0 0-.443-.112c-.613-.147-1.229-.353-1.693-.714a.933.933 0 0 1-.337-.967.937.937 0 0 1 .674-.715c1.243-.386 2.22-1.296 2.86-2.266.129-.195.215-.422.147-.626-.102-.309-.515-.465-.827-.583l-.207-.078c-.4-.154-.741-.454-.843-.873-.081-.334.021-.674.266-.885.231-.199.57-.262.878-.187.338.082.754.063 1.07-.08l-.024-.28c-.068-.788-.125-1.607-.01-2.41C7.175 3.883 9.404 2.02 12 2h.166z" />
            </svg>
          </button>

          <button
            type="button"
            title={globalMute ? 'تشغيل الصوت' : 'كتم الصوت'}
            aria-label={globalMute ? 'تشغيل الصوت' : 'كتم الصوت'}
            onClick={onToggleMute}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition active:scale-95 ${
              globalMute
                ? 'bg-rose-950/70 text-rose-400 hover:bg-rose-900/80'
                : 'text-[#FFC928] hover:bg-[#FFC928]/15'
            }`}
          >
            {globalMute ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            type="button"
            title="قوانين اللعبة"
            aria-label="قوانين اللعبة"
            onClick={() => onOpenModal('rules')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFC928] transition hover:bg-[#FFC928]/15 active:scale-95"
          >
            <Info className="h-5 w-5" />
          </button>

          {user && (
            <>
              <button
                type="button"
                title="الأصدقاء"
                aria-label="الأصدقاء"
                onClick={() => onOpenModal('friends')}
                className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFC928] transition hover:bg-[#FFC928]/15 active:scale-95"
              >
                <Users className="h-5 w-5" />
                {unreadDmCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadDmCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                title="بحث عن لاعبين"
                aria-label="بحث عن لاعبين"
                onClick={() => onOpenModal('search')}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFC928] transition hover:bg-[#FFC928]/15 active:scale-95"
              >
                <Search className="h-5 w-5" />
              </button>

              <button
                type="button"
                title="الإعدادات"
                aria-label="الإعدادات"
                onClick={() => onOpenModal('settings')}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FFC928] transition hover:bg-[#FFC928]/15 active:scale-95"
              >
                <Settings className="h-5 w-5" />
              </button>
            </>
          )}

          {inRoom && (
            <button
              type="button"
              title="العودة للرئيسية"
              aria-label="العودة للرئيسية"
              onClick={onGoHome}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#90002F]/50 text-[#FFC928] transition hover:bg-[#90002F] active:scale-95"
            >
              <Home className="h-5 w-5" />
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
