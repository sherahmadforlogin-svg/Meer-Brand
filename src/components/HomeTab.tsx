import React, { useMemo } from 'react';
import { MapPin, Search, Share2, Sparkles, ZoomIn } from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { AppSettings, DesignItem, Lang } from '../types';
import { catLabel, formatAppDownloadUrl, normalizeSocialUrl, openExternalLink, waBase } from '../utils/orderUtils';
import { SmartImage } from './SmartImage';

interface HomeTabProps {
  lang: Lang;
  designs: DesignItem[];
  settings: AppSettings;
  selectedCat: string;
  searchQuery: string;
  imageCache: Record<string, string>;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  onSelectCat: (cat: string) => void;
  onSearchChange: (q: string) => void;
  onOpenZoom: (imageUrl: string, title: string) => void;
  onToast: (msg: string) => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  lang,
  designs,
  settings,
  selectedCat,
  searchQuery,
  imageCache,
  onCacheImage,
  onSelectCat,
  onSearchChange,
  onOpenZoom,
  onToast,
}) => {
  const t = getI18n(lang);
  const isUr = lang === 'ur';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return designs.filter((d) => {
      const name = (isUr ? d.urduName : d.englishName).toLowerCase();
      const catMatch = selectedCat === 'تمام ورائٹی' || d.category === selectedCat;
      return name.includes(q) && catMatch;
    });
  }, [designs, isUr, searchQuery, selectedCat]);

  const waInquiryMsg = isUr
    ? 'السلام علیکم! مجھے کشیدہ کاری کے لیے کپڑا دینا ہے، براہِ کرم مزید تفصیلات اور ریٹ فراہم کریں۔ شکریہ!'
    : 'Assalam-o-Alaikum! I would like to send fabric for embroidery work. Please share further details and rates. Thank you!';

  const fbHref = normalizeSocialUrl(settings.facebook, 'fb');
  const ttHref = normalizeSocialUrl(settings.tiktok, 'tt');

  const handleSocialClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string, isTikTok: boolean) => {
    e.preventDefault();
    if (!href || href === '#') {
      onToast(isUr ? 'لنک ابھی سیٹ نہیں ہے' : 'Link not set yet');
      return;
    }
    if (isTikTok && /android/i.test(navigator.userAgent) && !/;\s*wv\)/i.test(navigator.userAgent)) {
      const intentUrl =
        'intent://' +
        href.replace(/^https?:\/\//i, '') +
        '#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=' +
        encodeURIComponent(href) +
        ';end';
      window.location.href = intentUrl;
      return;
    }
    openExternalLink(href);
  };

  const handleShare = async () => {
    const rawUrl = typeof window !== 'undefined' ? window.location.href || '' : '';
    const rawAppLink = settings.appLink ? String(settings.appLink).trim() : '';
    const customAppLink = formatAppDownloadUrl(rawAppLink);
    const shareUrl = customAppLink || (/^https?:\/\//i.test(rawUrl) ? rawUrl : '');
    const wa = settings.whatsapp || '';
    const fb = settings.facebook || '';
    const shareText = shareUrl
      ? (isUr ? `${t.brand} — ${t.owner}\nایپ ڈاؤن لوڈ لنک:\n` : `${t.brand} — ${t.owner}\nDownload App:\n`) + shareUrl
      : [
          t.brand,
          t.owner,
          t.address,
          wa ? 'WhatsApp: +' + String(wa).replace(/\D/g, '') : '',
          fb ? 'Facebook: ' + fb : '',
        ]
          .filter(Boolean)
          .join('\n');

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(
          shareUrl
            ? { title: t.brand, text: `${t.brand} — ${t.owner}`, url: shareUrl }
            : { title: t.brand, text: shareText }
        );
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl || shareText);
      } catch {
        // ignore
      }
    }

    const waShareUrl = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(shareText);
    openExternalLink(waShareUrl);
    onToast(isUr ? 'واٹس ایپ شیئر کھولا جا رہا ہے...' : 'Opening WhatsApp share...');
  };

  return (
    <section id="tab-home" role="tabpanel" aria-labelledby="nav-btn-home" className="space-y-5">
      {/* Artisanal Heritage Hero */}
      <div className="relative overflow-hidden rounded-[24px] border border-[#C89F38]/30 bg-gradient-to-br from-[#4A2010] via-[#5C2915] to-[#361508] px-5 py-5 text-white shadow-[0_14px_34px_-12px_rgba(74,32,16,0.38)] sm:px-8 sm:py-7">
        {/* Subtle Balochi geometric embroidery motif */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="pointer-events-none absolute -end-8 -top-8 h-48 w-48 text-[#EAD08B]/12 sm:h-56 sm:w-56"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        >
          <polygon points="110,12 208,110 110,208 12,110" />
          <polygon points="110,38 182,110 110,182 38,110" />
          <polygon points="110,66 154,110 110,154 66,110" />
          <circle cx="110" cy="110" r="14" />
          <line x1="110" y1="0" x2="110" y2="220" strokeDasharray="3 4" />
          <line x1="0" y1="110" x2="220" y2="110" strokeDasharray="3 4" />
        </svg>

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className={`max-w-2xl ${isUr ? 'space-y-2.5' : 'space-y-1.5'}`}>
            <div
              className={`inline-flex items-center gap-2.5 text-[11px] font-extrabold text-[#EAD08B] ${
                isUr ? 'leading-[1.9]' : 'tracking-wide'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span id="hero-badge">{isUr ? 'پریمیم کوالٹی' : 'Premium Craft'}</span>
              <span aria-hidden="true">•</span>
              <span className="tabular-nums">
                {isUr ? `${designs.length} ڈیزائن` : `${designs.length} Designs`}
              </span>
            </div>
            <h1
              id="hero-title"
              className={`text-xl font-black text-white sm:text-2xl ${
                isUr ? 'py-0.5 leading-[2.05]' : 'leading-tight tracking-tight'
              }`}
            >
              {isUr ? 'میر برانڈ کلیکشن' : 'Meer Brand Collection'}
            </h1>
            <p
              id="hero-sub"
              className={`text-[12.5px] text-white/85 sm:text-sm ${
                isUr ? 'leading-[2.0]' : 'leading-relaxed'
              }`}
            >
              {isUr
                ? 'جدید مشینی و دستی کڑھائی کا حسین امتزاج • نصراللہ بلوچ، کوئٹہ'
                : 'Precision Machine & Hand Embroidery • Nasrullah Baloch, Quetta'}
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter Strip + Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          id="category-list"
          role="group"
          aria-label="Categories"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        >
          {settings.categories.map((cat) => {
            const active = selectedCat === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCat(cat)}
                className={`min-h-[42px] shrink-0 cursor-pointer rounded-full border px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
                  isUr ? 'leading-[1.95]' : 'leading-snug'
                } ${
                  active
                    ? 'border-[#4A2010] bg-[#4A2010] text-[#EAD08B] shadow-xs'
                    : 'border-[#4A2010]/12 bg-white text-[#6C5D55] hover:border-[#4A2010]/35 hover:text-[#4A2010]'
                }`}
              >
                {catLabel(cat, lang)}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 md:shrink-0">
          <Search
            className="pointer-events-none absolute inset-y-0 start-3.5 my-auto h-4 w-4 text-[#6C5D55]"
            aria-hidden="true"
          />
          <input
            type="search"
            id="search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.search}
            aria-label="Search designs"
            className={`min-h-[46px] w-full rounded-2xl border border-[#4A2010]/12 bg-white py-2 ps-10 pe-4 text-[13px] font-medium text-[#241914] shadow-xs transition-all placeholder:text-[#6C5D55]/70 focus:border-[#C89F38] focus:ring-3 focus:ring-[#C89F38]/15 focus:outline-none ${
              isUr ? 'leading-[1.95]' : ''
            }`}
          />
        </div>
      </div>

      {/* Catalog Grid */}
      <div id="product-grid" className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {filtered.length === 0 ? (
          <div className="col-span-full rounded-3xl border border-[#4A2010]/10 bg-white px-6 py-12 text-center text-sm font-bold text-[#6C5D55]">
            {t.noResults}
          </div>
        ) : (
          filtered.map((d) => {
            const name = isUr ? d.urduName : d.englishName;
            const priceLabel =
              d.price === 'Inquiry' ? (isUr ? 'قیمت: رابطہ کریں' : 'Price on Inquiry') : 'PKR ' + d.price;
            const orderMsg = isUr
              ? `السلام علیکم! مجھے کشیدہ کاری کے لیے کپڑا دینا ہے اور مجھے یہ ڈیزائن (${name} - ${priceLabel}) پسند آیا ہے۔ براہِ کرم مزید تفصیلات فراہم کریں۔ شکریہ!`
              : `Assalam-o-Alaikum! I would like to send fabric for embroidery work and I like this design (${name} - ${priceLabel}). Please share further details. Thank you!`;

            return (
              <article
                key={d.id}
                className="group flex flex-col overflow-hidden rounded-[22px] border border-[#4A2010]/10 bg-white shadow-[0_8px_24px_-12px_rgba(74,32,16,0.14)] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-12px_rgba(74,32,16,0.2)]"
              >
                <button
                  type="button"
                  onClick={() => onOpenZoom(d.imageUrl, name)}
                  aria-label={isUr ? `${name} زوم کریں` : `Zoom ${name}`}
                  className="relative aspect-[3/4] w-full cursor-zoom-in overflow-hidden bg-[#F2ECE4]"
                >
                  <SmartImage
                    src={d.imageUrl}
                    imageCache={imageCache}
                    onCacheImage={onCacheImage}
                    alt={name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="pointer-events-none absolute end-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white opacity-85 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5">
                  <div>
                    <div className={`mb-1 text-[10.5px] font-bold text-[#6C5D55] ${isUr ? 'leading-[1.9]' : ''}`}>
                      {catLabel(d.category, lang)}
                    </div>
                    <h2
                      className={
                        isUr
                          ? 'py-0.5 text-[14px] leading-[2.05] font-extrabold text-[#241914] sm:text-[15px]'
                          : 'line-clamp-2 text-[13.5px] leading-snug font-extrabold text-[#241914] sm:text-[14.5px]'
                      }
                    >
                      {name}
                    </h2>
                    <div className={`tabular-nums mt-1 text-[13px] font-extrabold text-[#4A2010] ${isUr ? 'leading-[1.9]' : ''}`}>
                      {priceLabel}
                    </div>
                  </div>

                  <a
                    href={waBase(settings, orderMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(orderMsg).catch(() => {});
                      }
                    }}
                    className={`mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#007E62] px-3 py-2 text-[12.5px] font-extrabold text-white shadow-xs transition-all hover:bg-[#006B53] active:scale-[0.98] ${
                      isUr ? 'leading-[1.9]' : ''
                    }`}
                  >
                    {t.order}
                  </a>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Heritage Atelier Footer */}
      <footer className="mt-4 rounded-[26px] border border-[#C89F38]/30 bg-gradient-to-br from-[#4A2010] to-[#361508] px-6 py-7 text-center text-white shadow-[0_14px_34px_-14px_rgba(74,32,16,0.4)]">
        <div className="mx-auto max-w-xl space-y-4">
          <div>
            <div id="ftr-owner" className={`text-lg font-black text-[#EAD08B] ${isUr ? 'leading-[1.95]' : ''}`}>
              {t.owner}
            </div>
            <div className={`mt-1.5 flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-white/85 ${isUr ? 'leading-[1.95]' : ''}`}>
              <MapPin className="h-4 w-4 shrink-0 text-[#EAD08B]" aria-hidden="true" />
              <span id="ftr-address">{t.address}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              id="link-wa"
              href={waBase(settings, waInquiryMsg)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:border-[#EAD08B]/60 hover:bg-white/20"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.031 6.172c-2.32 0-4.204 1.885-4.204 4.202 0 1.171.492 2.222 1.281 2.964l-.553 2.021 2.074-.544c.43.201.91.314 1.403.314 2.32 0 4.204-1.885 4.204-4.202 0-2.317-1.884-4.202-4.204-4.202zm2.14 5.925c-.085.241-.492.443-.681.47-.19.026-.433.045-.712-.045-.181-.059-.414-.144-.693-.264-.812-.349-1.341-1.171-1.381-1.226-.041-.054-.31-.41-.31-.786 0-.376.195-.56.265-.635.069-.074.153-.093.204-.093.051 0 .101.001.145.003.047.001.11-.018.172.128.064.151.22.535.239.574.02.04.032.086.006.136-.025.051-.038.081-.077.126-.039.045-.081.101-.115.135-.038.038-.078.08-.033.156.044.075.197.324.423.526.29.259.535.339.61.376.075.038.12.031.164-.02.044-.051.19-.22.241-.295.051-.075.101-.063.17-.038.069.025.438.207.514.244.075.038.126.057.145.088.018.031.018.181-.067.422zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
              </svg>
            </a>
            <a
              id="link-fb"
              href={fbHref}
              onClick={(e) => handleSocialClick(e, fbHref, false)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:border-[#EAD08B]/60 hover:bg-white/20"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
            <a
              id="link-tt"
              href={ttHref}
              onClick={(e) => handleSocialClick(e, ttHref, true)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:border-[#EAD08B]/60 hover:bg-white/20"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
              </svg>
            </a>

            <button
              type="button"
              id="share-btn"
              onClick={handleShare}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#EAD08B]/50 bg-[#EAD08B]/15 px-5 py-2 text-[12.5px] font-extrabold text-[#EAD08B] transition-colors hover:bg-[#EAD08B]/25 ${
                isUr ? 'leading-[1.9]' : ''
              }`}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span id="share-label">{t.share}</span>
            </button>
          </div>

          <div
            id="ftr-dev-credit"
            className={`mx-auto inline-block rounded-2xl border border-[#C89F38]/30 bg-white/8 px-4 py-2 text-[11.5px] text-white/90 ${
              isUr ? 'leading-[2.0]' : 'leading-relaxed'
            }`}
          >
            {isUr
              ? 'ایپ کی تیاری: شیر احمد بن مولانا گل محمد رحمہ اللہ'
              : 'Developed by: Sher Ahmad bin Maulana Gul Muhammad (Rahimahullah)'}
          </div>
          <div className="text-[11px] font-semibold text-white/55">© 2026 Meer Brand • Quetta</div>
        </div>
      </footer>
    </section>
  );
};
