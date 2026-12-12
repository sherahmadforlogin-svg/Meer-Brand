import React, { useEffect, useRef, useState } from 'react';
import { Camera, FolderOpen, KeyRound, Printer, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { Lang, OrderItem } from '../types';
import { buildSlipRows, compressImageDataUrl, saveSlipAsImage } from '../utils/orderUtils';
import { SmartImage } from './SmartImage';

/* ==================== ORDER SLIP MODAL ==================== */
interface OrderSlipModalProps {
  order: OrderItem | null;
  lang: Lang;
  imageCache: Record<string, string>;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  onClose: () => void;
  onOpenZoom: (url: string, title: string) => void;
  onToast: (msg: string) => void;
}

export const OrderSlipModal: React.FC<OrderSlipModalProps> = ({
  order,
  lang,
  imageCache,
  onCacheImage,
  onClose,
  onOpenZoom,
  onToast,
}) => {
  const t = getI18n(lang);
  const isUr = lang === 'ur';

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;
  const rows = buildSlipRows(order, lang);

  return (
    <div
      id="ob-slip-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ob-slip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl">
        <div
          id="ob-slip-paper"
          className="mb-4 rounded-2xl border-2 border-dashed border-[#4A2010] bg-[#FAF7F2] p-4"
        >
          <div className="mb-3 border-b-2 border-[#4A2010] pb-2.5 text-center">
            <div id="ob-slip-title" className="text-base font-black text-[#4A2010]">
              {isUr ? 'میر برانڈ — آرڈر پرچی' : 'Meer Brand — Order Slip'}
            </div>
            <div id="ob-slip-subtitle" className="mt-1 text-[11px] leading-snug text-[#6C5D55]">
              {t.slipSub}
            </div>
          </div>

          <div id="ob-slip-body" className="space-y-1.5 text-xs">
            {rows.map(([label, val]) => (
              <div
                key={label}
                className="flex items-start justify-between gap-3 border-b border-[#4A2010]/10 py-1 last:border-b-0"
              >
                <strong className="shrink-0 font-bold text-[#6C5D55]">{label}:</strong>
                <span className="tabular-nums text-end font-bold text-[#241914]">{val}</span>
              </div>
            ))}
            {order.imageUrl && (
              <div className="pt-2 text-center">
                <SmartImage
                  src={order.imageUrl}
                  imageCache={imageCache}
                  onCacheImage={onCacheImage}
                  alt="Order Photo"
                  onClick={() =>
                    onOpenZoom(order.imageUrl, (isUr ? 'آرڈر #' : 'Order #') + order.orderNumber)
                  }
                  className="mx-auto max-h-44 max-w-full cursor-zoom-in rounded-xl border border-[#4A2010]/15 object-contain"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            id="ob-slip-save-img-btn"
            onClick={() =>
              saveSlipAsImage(
                order,
                rows,
                lang,
                (u) => (u && imageCache[u] ? imageCache[u] : u),
                onToast
              )
            }
            className="min-h-[42px] w-full cursor-pointer rounded-xl bg-[#007E62] px-4 text-xs font-extrabold text-white hover:bg-[#006B53]"
          >
            {isUr ? '🖼️ تصویر محفوظ کریں' : '🖼️ Save Slip as Image'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="ob-slip-print-btn"
              onClick={() => window.print()}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4A2010] px-4 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isUr ? 'پرنٹ کریں' : 'Print'}</span>
            </button>
            <button
              type="button"
              id="ob-slip-close-btn"
              onClick={onClose}
              className="min-h-[42px] cursor-pointer rounded-xl bg-[#C89F38] px-4 text-xs font-extrabold text-[#341408] hover:bg-[#D8B24E]"
            >
              {isUr ? 'بند کریں' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== IMAGE ZOOM LIGHTBOX MODAL ==================== */
interface ImageZoomModalProps {
  target: { url: string; title: string } | null;
  lang: Lang;
  imageCache: Record<string, string>;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  onClose: () => void;
}

export const ImageZoomModal: React.FC<ImageZoomModalProps> = ({
  target,
  lang,
  imageCache,
  onCacheImage,
  onClose,
}) => {
  const [scale, setScale] = useState(1);
  const startDistRef = useRef(0);
  const startScaleRef = useRef(1);

  const applyScale = (next: number) => {
    setScale(Math.min(4, Math.max(1, Math.round(next * 10) / 10)));
  };

  useEffect(() => {
    if (target) setScale(1);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;
  const isZoomed = scale > 1;

  return (
    <div
      id="img-zoom-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="img-zoom-title"
      className="fixed inset-0 z-[70] flex flex-col bg-[#0F0A08]/95"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 bg-black/60 px-4 py-3 text-white">
        <span id="img-zoom-title" className="truncate text-xs font-extrabold sm:text-sm">
          {target.title || (lang === 'ur' ? 'تصویر' : 'Photo')}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            id="img-zoom-out"
            aria-label="Zoom Out"
            onClick={() => applyScale(scale - 0.5)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white hover:bg-white/20"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            id="img-zoom-reset"
            aria-label="Reset Zoom"
            onClick={() => applyScale(1)}
            className="tabular-nums h-9 cursor-pointer rounded-xl border border-white/25 bg-white/12 px-3 text-xs font-extrabold text-white hover:bg-white/20"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            id="img-zoom-in"
            aria-label="Zoom In"
            onClick={() => applyScale(scale + 0.5)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white hover:bg-white/20"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            id="img-zoom-close"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        id="img-zoom-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            startDistRef.current = Math.hypot(dx, dy);
            startScaleRef.current = scale;
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && startDistRef.current > 0) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            applyScale(startScaleRef.current * (dist / startDistRef.current));
          }
        }}
        onTouchEnd={(e) => {
          if (e.touches.length < 2) startDistRef.current = 0;
        }}
        className={`flex flex-1 overflow-auto p-3 touch-pan-x touch-pan-y touch-pinch-zoom ${
          isZoomed ? 'items-start justify-start' : 'items-center justify-center'
        }`}
      >
        <div
          style={isZoomed ? { width: `${scale * 100}%`, flexShrink: 0, margin: 'auto' } : undefined}
          onClick={() => applyScale(isZoomed ? 1 : 2)}
          className={isZoomed ? 'cursor-zoom-out' : 'max-h-[82vh] max-w-full cursor-zoom-in'}
        >
          <SmartImage
            src={target.url}
            imageCache={imageCache}
            onCacheImage={onCacheImage}
            alt={target.title}
            className={
              isZoomed
                ? 'block h-auto w-full rounded-xl select-none'
                : 'max-h-[82vh] max-w-full rounded-xl object-contain select-none'
            }
          />
        </div>
      </div>
    </div>
  );
};

/* ==================== LIVE CAMERA MODAL ==================== */
interface LiveCameraModalProps {
  open: boolean;
  lang: Lang;
  onCapture: (compressedDataUrl: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  open,
  lang,
  onCapture,
  onClose,
  onToast,
}) => {
  const isUr = lang === 'ur';
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackFileRef = useRef<HTMLInputElement>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }
    let cancelled = false;
    (async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        fallbackFileRef.current?.click();
        onClose();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) {
          fallbackFileRef.current?.click();
          onClose();
        }
      }
    })();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopStream();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      stopStream();
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <>
      <input
        ref={fallbackFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = async (ev) => {
            const compressed = await compressImageDataUrl(String(ev.target?.result || ''), 720, 0.65);
            onCapture(compressed);
          };
          reader.readAsDataURL(file);
        }}
      />

      {open && (
        <div
          id="ob-cam-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ob-cam-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              stopStream();
              onClose();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-2xl">
            <div id="ob-cam-title" className="mb-3 text-center text-sm font-black text-[#4A2010]">
              {isUr ? '📷 کیمرہ' : '📷 Camera'}
            </div>
            <video
              ref={videoRef}
              id="ob-cam-video"
              autoPlay
              playsInline
              muted
              className="mb-3 max-h-72 w-full rounded-2xl bg-black object-cover"
            />
            <div className="mb-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                id="ob-cam-snap-btn"
                onClick={async () => {
                  const vid = videoRef.current;
                  if (!vid || !vid.videoWidth) return;
                  const canvas = document.createElement('canvas');
                  canvas.width = vid.videoWidth;
                  canvas.height = vid.videoHeight;
                  canvas.getContext('2d')?.drawImage(vid, 0, 0);
                  const rawUrl = canvas.toDataURL('image/jpeg', 0.85);
                  stopStream();
                  onClose();
                  const compressed = await compressImageDataUrl(rawUrl, 720, 0.65);
                  onCapture(compressed);
                  onToast(isUr ? 'تصویر کھینچ لی گئی!' : 'Photo captured!');
                }}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4A2010] px-3 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
              >
                <Camera className="h-4 w-4" />
                <span>{isUr ? 'تصویر کھینچیں' : 'Capture Photo'}</span>
              </button>
              <button
                type="button"
                id="ob-cam-close-btn"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
                className="min-h-[42px] cursor-pointer rounded-xl bg-[#C89F38] px-3 text-xs font-extrabold text-[#341408] hover:bg-[#D8B24E]"
              >
                {isUr ? 'بند کریں' : 'Close'}
              </button>
            </div>
            <button
              type="button"
              id="ob-cam-file-fallback-btn"
              onClick={() => {
                stopStream();
                onClose();
                fallbackFileRef.current?.click();
              }}
              className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-bold text-[#4A2010] hover:bg-[#F2ECE4]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{isUr ? 'کیمرہ ایپ / فائل سے لیں' : 'Choose from Camera App / File'}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

/* ==================== FORGOT PASSWORD MODAL ==================== */
interface ForgotPasswordModalProps {
  open: boolean;
  lang: Lang;
  onReset: (masterCode: string, newPass: string, confPass: string) => Promise<boolean>;
  onClose: () => void;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  open,
  lang,
  onReset,
  onClose,
}) => {
  const isUr = lang === 'ur';
  const [masterCode, setMasterCode] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');
  const masterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setMasterCode('');
      setNewPass('');
      setConfPass('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      id="forgot-pass-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] text-[#4A2010]">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </div>
        <div id="fp-title" className={`mb-1.5 text-center text-base font-black text-[#4A2010] ${isUr ? 'leading-[1.95]' : ''}`}>
          {isUr ? '🔑 پاسورڈ ریسیٹ کریں' : '🔑 Reset Password'}
        </div>
        <p id="fp-desc" className={`mb-4 text-center text-xs text-[#6C5D55] ${isUr ? 'leading-[2.0]' : 'leading-relaxed'}`}>
          {isUr
            ? 'ماسٹر کوڈ درج کر کے نیا پاسورڈ سیٹ کریں، یا ڈویلپر سے رابطہ کریں۔'
            : 'Enter the Master Code to set a new password, or contact the developer.'}
        </p>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await onReset(masterCode.trim(), newPass.trim(), confPass.trim());
            if (!ok) {
              setMasterCode('');
              masterRef.current?.focus();
            }
          }}
          className="mb-4 space-y-2.5"
        >
          <input
            ref={masterRef}
            type="password"
            id="fp-master-input"
            value={masterCode}
            onChange={(e) => setMasterCode(e.target.value)}
            placeholder={isUr ? 'ماسٹر کوڈ درج کریں' : 'Enter Master Code'}
            aria-label="Master Code"
            className={`min-h-[44px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none ${isUr ? 'leading-[1.9]' : ''}`}
          />
          <input
            type="password"
            id="fp-new-pass"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder={isUr ? 'نیا پاسورڈ (کم از کم 4 حروف)' : 'New Password (min 4 chars)'}
            aria-label="New Password"
            className={`min-h-[44px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none ${isUr ? 'leading-[1.9]' : ''}`}
          />
          <input
            type="password"
            id="fp-conf-pass"
            value={confPass}
            onChange={(e) => setConfPass(e.target.value)}
            placeholder={isUr ? 'نئے پاس ورڈ کی تصدیق' : 'Confirm New Password'}
            aria-label="Confirm New Password"
            className={`min-h-[44px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none ${isUr ? 'leading-[1.9]' : ''}`}
          />
          <button
            type="submit"
            id="fp-reset-btn"
            className={`min-h-[46px] w-full cursor-pointer rounded-xl bg-[#4A2010] px-4 py-2 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {isUr ? 'نیا پاسورڈ سیٹ کریں' : 'Set New Password'}
          </button>
        </form>

        <div className="space-y-2 border-t border-[#4A2010]/10 pt-3">
          <a
            id="fp-dev-wa"
            href="https://api.whatsapp.com/send?phone=923162419493&text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%DB%8C%DA%A9%D9%85%20%D8%B4%DB%8C%D8%B1%D8%A7%D8%AD%D9%85%D8%AF%20%D8%A8%DA%BE%D8%A7%D8%A6%DB%8C%21%20%D9%85%DB%8C%D8%B1%20%D8%A8%D8%B1%D8%A7%D9%86%DA%88%20%D8%A7%DB%8C%D9%BE%20%DA%A9%D8%A7%20%D8%A7%DB%8C%DA%88%D9%85%D9%86%20%D9%BE%D8%A7%D8%B3%D9%88%D8%B1%DA%88%20%D8%B1%DB%8C%D8%B3%DB%8C%D9%B9%20%DA%A9%D8%B1%D9%86%D8%A7%20%DB%81%DB%92%DB%94"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#128C7E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0F766A] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {isUr
              ? '📲 ڈویلپر شیراحمد سے واٹس ایپ پر رابطہ کریں'
              : '📲 Contact Developer Sher Ahmad on WhatsApp'}
          </a>
          <button
            type="button"
            id="fp-close-btn"
            onClick={onClose}
            className={`min-h-[44px] w-full cursor-pointer rounded-xl bg-[#C89F38] px-4 py-2 text-xs font-extrabold text-[#341408] hover:bg-[#D8B24E] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {isUr ? 'بند کریں' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== TOAST ==================== */
export const Toast: React.FC<{ message: string }> = ({ message }) => {
  if (!message) return null;
  return (
    <div
      id="toast"
      role="status"
      aria-live="polite"
      className="fixed top-20 left-1/2 z-[80] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#4A2010] px-5 py-2.5 text-center text-xs leading-[1.9] font-extrabold text-[#EAD08B] shadow-xl"
    >
      {message}
    </div>
  );
};
