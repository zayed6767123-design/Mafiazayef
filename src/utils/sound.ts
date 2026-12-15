export type SoundKind = 'reveal' | 'night' | 'day' | 'vote' | 'win' | 'lose' | 'msg';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playGameSound(kind: SoundKind, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.08) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.001, now + start);
    gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  };

  switch (kind) {
    case 'reveal':
      playTone(392, 0, 0.16, 'triangle', 0.09);
      playTone(523.25, 0.12, 0.25, 'triangle', 0.1);
      break;
    case 'night':
      playTone(261.63, 0, 0.22, 'sine', 0.08);
      playTone(196, 0.18, 0.35, 'sine', 0.08);
      break;
    case 'day':
      playTone(440, 0, 0.14, 'triangle', 0.08);
      playTone(587.33, 0.12, 0.24, 'triangle', 0.09);
      break;
    case 'vote':
      playTone(523.25, 0, 0.1, 'sine', 0.07);
      break;
    case 'win':
      playTone(523.25, 0, 0.15, 'triangle', 0.09);
      playTone(659.25, 0.14, 0.15, 'triangle', 0.09);
      playTone(783.99, 0.28, 0.32, 'triangle', 0.11);
      break;
    case 'lose':
      playTone(293.66, 0, 0.2, 'sawtooth', 0.05);
      playTone(220, 0.18, 0.36, 'sawtooth', 0.05);
      break;
    case 'msg':
      playTone(660, 0, 0.08, 'sine', 0.04);
      break;
  }
}

export async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف ليس صورة صالحة.'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function getInitialsAvatar(name: string): string {
  const ch = (name || '؟').trim().charAt(0).toUpperCase();
  return ch || '؟';
}
