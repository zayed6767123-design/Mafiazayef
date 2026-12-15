import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, MoreVertical, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useLang } from '../i18n.tsx';

export function PWAInstallButton() {
  const { tr } = useLang();
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, isSamsungBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title={tr('تثبيت اللعبة كتطبيق', 'Install App')}
        aria-label={tr('تثبيت اللعبة كتطبيق', 'Install App')}
        className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition active:scale-95 sm:px-3 ${
          isInstallable
            ? 'bg-[#10B981] text-black shadow hover:bg-[#34D399]'
            : 'border border-[#10B981]/40 bg-[#121927] text-[#34D399] hover:bg-[#10B981]/15'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap sm:hidden">{tr('تثبيت', 'Install')}</span>
        <span className="hidden whitespace-nowrap sm:inline">{tr('تثبيت التطبيق', 'Install App')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#10B981]/50 bg-[#121927] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-black text-[#34D399]">
                {tr('تثبيت اللعبة على جوالك', 'Install on Your Phone')}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={tr('إغلاق', 'Close')}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isInAppBrowser ? (
              <div className="space-y-3 text-sm leading-relaxed text-slate-200">
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 p-3 text-xs font-bold text-amber-200">
                  {tr(
                    'أنت فاتح اللعبة حالياً من متصفح داخلي (مثل سناب شات أو واتساب)، وهذا المتصفح يمنع التثبيت المباشر وأحياناً يعطّل المايك!',
                    'You opened this in an in-app browser (like Snapchat or WhatsApp), which blocks direct install and may disable the microphone!'
                  )}
                </div>
                <ol className="list-decimal space-y-2 ps-5 text-xs sm:text-sm">
                  <li>
                    {tr('اضغط على النقاط الثلاث', 'Tap the menu icon')}{' '}
                    <MoreVertical className="inline h-4 w-4 text-[#34D399]" />{' '}
                    {tr('أو زر المشاركة بالزاوية.', 'or share button in the corner.')}
                  </li>
                  <li>
                    {tr('اختر "فتح في Chrome" أو "Open in Browser".', 'Choose "Open in Chrome" or "Open in Browser".')}
                  </li>
                  <li>
                    {tr(
                      'من داخل Chrome سيظهر لك زر التثبيت المباشر وسيعمل المايك بوضوح.',
                      'Inside Chrome you can install directly and voice chat will work smoothly.'
                    )}
                  </li>
                </ol>
              </div>
            ) : isIOS ? (
              <ol className="list-decimal space-y-2.5 ps-5 text-sm leading-relaxed text-slate-200">
                <li>
                  {tr('افتح اللعبة في Safari ثم اضغط زر المشاركة', 'Open in Safari and tap Share')}{' '}
                  <Share className="inline h-4 w-4 text-[#34D399]" />.
                </li>
                <li>{tr('اختر "إضافة إلى الصفحة الرئيسية".', 'Choose "Add to Home Screen".')}</li>
                <li>{tr('اضغط إضافة وستعمل كتطبيق مستقل.', 'Tap Add to launch as a standalone app.')}</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-slate-200">
                <p className="text-xs font-bold text-slate-300">
                  {isSamsungBrowser
                    ? tr('على متصفح سامسونج (Samsung Internet):', 'On Samsung Internet:')
                    : tr('لتثبيت التطبيق على أندرويد بـ 3 خطوات:', 'Install on Android in 3 steps:')}
                </p>
                <ol className="list-decimal space-y-2 ps-5 text-xs sm:text-sm">
                  <li>
                    {tr('اضغط على قائمة المتصفح', 'Tap the browser menu')}{' '}
                    <MoreVertical className="inline h-4 w-4 text-[#34D399]" />.
                  </li>
                  <li>
                    {tr(
                      'اختر "تثبيت التطبيق" أو "الإضافة إلى الشاشة الرئيسية".',
                      'Tap "Install app" or "Add to Home screen".'
                    )}
                  </li>
                  <li>{tr('أكد التثبيت لتظهر أيقونة اللعبة على شاشتك.', 'Confirm to add the icon to your home screen.')}</li>
                </ol>
                <p className="rounded-xl border border-white/10 bg-[#0A0F1A] p-2.5 text-xs text-slate-400">
                  {tr(
                    'يفضّل استخدام Google Chrome ليظهر زر التثبيت المباشر ويعمل المايك بدون مشاكل.',
                    'Google Chrome is recommended for direct install and reliable microphone access.'
                  )}
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#0A0F1A] text-xs font-black text-[#34D399] transition hover:bg-[#10B981]/15"
              >
                {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copiedUrl
                  ? tr('تم نسخ رابط اللعبة', 'Game link copied')
                  : tr('نسخ رابط اللعبة لفتحه في Chrome', 'Copy link to open in Chrome')}
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#10B981] text-sm font-black text-black"
              >
                <ExternalLink className="h-4 w-4" />
                {tr('حسناً', 'Got it')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
