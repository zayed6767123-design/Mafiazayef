import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, MoreVertical, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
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
        title="تثبيت اللعبة كتطبيق على جهازك"
        aria-label="تثبيت اللعبة كتطبيق"
        className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-black transition active:scale-95 sm:px-3 ${
          isInstallable
            ? 'bg-[#F5B82E] text-black shadow hover:bg-[#ffd15c]'
            : 'border border-[#F5B82E]/45 bg-[#12151e] text-[#F5B82E] hover:bg-[#F5B82E]/15'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap sm:hidden">تثبيت</span>
        <span className="hidden whitespace-nowrap sm:inline">تثبيت التطبيق</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#F5B82E]/70 bg-[#12151e] p-5 text-right shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-black text-[#F5B82E]">تثبيت اللعبة على جوالك</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isInAppBrowser ? (
              <div className="space-y-3 text-sm leading-relaxed text-zinc-200">
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 p-3 text-xs font-bold text-amber-200">
                  أنت فاتح اللعبة حالياً من متصفح داخلي (مثل سناب شات أو واتساب)، وهذا المتصفح يمنع التثبيت المباشر وأحياناً يعطّل المايك!
                </div>
                <ol className="list-decimal space-y-2 pr-5 text-xs sm:text-sm">
                  <li>
                    اضغط على النقاط الثلاث <MoreVertical className="inline h-4 w-4 text-[#FFC928]" /> أو زر المشاركة بالزاوية.
                  </li>
                  <li>
                    اختر <strong>&quot;فتح في Chrome&quot;</strong> أو <strong>&quot;Open in Browser&quot;</strong>.
                  </li>
                  <li>من داخل Chrome سيظهر لك زر التثبيت المباشر وسيعمل المايك والصوت بوضوح كامل.</li>
                </ol>
              </div>
            ) : isIOS ? (
              <ol className="list-decimal space-y-2.5 pr-5 text-sm leading-relaxed text-zinc-200">
                <li>
                  افتح اللعبة في متصفح <strong>Safari</strong> ثم اضغط زر المشاركة{' '}
                  <Share className="inline h-4 w-4 text-[#FFC928]" /> بالأسفل.
                </li>
                <li>
                  اختر <strong>&quot;إضافة إلى الصفحة الرئيسية&quot;</strong> (Add to Home Screen).
                </li>
                <li>اضغط <strong>إضافة</strong> وستعمل اللعبة كتطبيق مستقل.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-zinc-200">
                <p className="text-xs font-bold text-zinc-300">
                  {isSamsungBrowser
                    ? 'على متصفح سامسونج (Samsung Internet):'
                    : 'لتثبيت التطبيق على أي جهاز أندرويد بـ 3 خطوات:'}
                </p>
                <ol className="list-decimal space-y-2 pr-5 text-xs sm:text-sm">
                  <li>
                    اضغط على قائمة المتصفح <MoreVertical className="inline h-4 w-4 text-[#FFC928]" /> في الزاوية العلوية.
                  </li>
                  <li>
                    اختر <strong>&quot;تثبيت التطبيق&quot;</strong> (Install App) أو{' '}
                    <strong>&quot;الإضافة إلى الشاشة الرئيسية&quot;</strong>.
                  </li>
                  <li>أكد التثبيت لتظهر أيقونة اللعبة مع تطبيقات جوالك.</li>
                </ol>
                <p className="rounded-xl border border-white/10 bg-black/50 p-2.5 text-xs text-zinc-400">
                  ملاحظة: يفضّل استخدام متصفح <strong>Google Chrome</strong> ليظهر زر التثبيت ويشتغل المايك بدون أي مشاكل.
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FFC928]/45 bg-black/60 text-xs font-black text-[#FFC928] transition hover:bg-[#FFC928]/15"
              >
                {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copiedUrl ? 'تم نسخ رابط اللعبة' : 'نسخ رابط اللعبة لفتحه في Chrome'}
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFC928] text-sm font-black text-black"
              >
                <ExternalLink className="h-4 w-4" />
                حسناً
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
