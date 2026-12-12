import React, { useEffect, useState } from 'react';
import { getI18n } from '../data/defaultData';
import type { Lang } from '../types';

interface SplashScreenProps {
  lang: Lang;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ lang }) => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
      if (sessionStorage.getItem('meer_splash_shown') === '1') {
        return false;
      }
      sessionStorage.setItem('meer_splash_shown', '1');
      return true;
    } catch {
      return false;
    }
  });
  const [hiding, setHiding] = useState(false);

  const dismiss = () => {
    if (hiding) return;
    setHiding(true);
    setTimeout(() => setVisible(false), 550);
  };

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(dismiss, 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  const t = getI18n(lang);
  const isUr = lang === 'ur';

  return (
    <div
      id="meer-splash"
      onClick={dismiss}
      aria-hidden="true"
      className={`fixed inset-0 z-[99999] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-white transition-all duration-500 ${
        hiding ? 'pointer-events-none invisible opacity-0' : 'opacity-100'
      }`}
      dir="rtl"
    >
      <div className="pointer-events-none absolute -inset-[38%] flex -rotate-[28deg] flex-col justify-between">
        <div className="ms-stripe" />
        <div className="ms-stripe" />
        <div className="ms-stripe" />
        <div className="ms-stripe" />
        <div className="ms-stripe" />
      </div>
      <div className="ms-bg-fill pointer-events-none absolute inset-0" />

      <div className="relative z-10 flex w-full max-w-[380px] flex-col items-center px-7 text-center">
        <div className="relative mb-5">
          <div className="ms-logo-halo pointer-events-none absolute -inset-3.5 rounded-[34px]" />
          <div className="ms-logo-box font-serif-monogram relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] text-[46px] font-black text-[#fdf6e9] shadow-2xl">
            M
          </div>
        </div>

        <div className={`ms-title text-[34px] font-extrabold text-[#fdf6e9] drop-shadow-md ${isUr ? 'leading-[1.95]' : 'leading-tight'}`}>
          {t.brand}
        </div>
        <div className={`ms-subtitle mt-0.5 text-[15px] font-semibold text-[#ebd089] ${isUr ? 'leading-[1.9]' : 'leading-snug tracking-wide'}`}>
          {isUr ? 'کڑھائی کی دنیا' : 'World of Embroidery'}
        </div>

        <div className="ms-gold-divider mx-auto my-3.5 h-[1.5px] w-44 bg-gradient-to-r from-transparent via-[#d4af37]/90 to-transparent" />

        <div className="ms-owner-line text-[13.5px] leading-[1.95] font-bold text-white/95">
          {isUr ? 'نصراللہ بلوچ • کوئٹہ' : 'Nasrullah Baloch • Quetta'}
        </div>
        <div className="ms-dev-line mt-1 text-[12px] leading-[1.95] font-semibold text-[#ebd089]/90">
          {isUr ? 'تیار کردہ : شیر احمد' : 'Developed by: Sher Ahmad'}
        </div>

        <div className="ms-skip-hint mt-6 text-[11px] leading-[1.9] font-semibold text-white/65">
          Tap to Skip / جاری رکھنے کے لیے کلک کریں
        </div>
      </div>
    </div>
  );
};
