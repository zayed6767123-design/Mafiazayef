import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="تثبيت اللعبة كتطبيق"
        aria-label="تثبيت اللعبة كتطبيق"
        className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFC928] px-3 text-xs font-black text-black shadow transition hover:bg-[#ffd54f] active:scale-95"
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="تثبيت على الآيفون"
          aria-label="تثبيت على الآيفون"
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FFC928]/50 bg-[#17171d] px-2.5 text-xs font-bold text-[#FFC928] transition hover:bg-[#FFC928]/15"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">تثبيت</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#FFC928] bg-[#141418] p-5 text-right shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-black text-[#FFC928]">تثبيت اللعبة على الآيفون</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-zinc-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="list-decimal space-y-2 pr-5 text-sm leading-relaxed text-zinc-200">
                <li className="flex items-center gap-1.5">
                  <span>اضغط على زر المشاركة</span>
                  <Share className="inline h-4 w-4 text-[#FFC928]" />
                  <span>في شريط Safari بالأسفل.</span>
                </li>
                <li>اختر &quot;إضافة إلى الصفحة الرئيسية&quot; (Add to Home Screen).</li>
                <li>ستظهر أيقونة <strong>MAFIA ZAYED</strong> على شاشة جوالك كتطبيق كامل!</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-[#FFC928] text-sm font-black text-black"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
