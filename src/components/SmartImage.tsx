import React, { useEffect, useState } from 'react';
import { safeImageUrl } from '../utils/orderUtils';
import { fetchDriveImageFallback } from '../utils/storage';

interface SmartImageProps {
  src: string;
  imageCache: Record<string, string>;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  alt: string;
  className?: string;
  onClick?: () => void;
  title?: string;
}

function isMalformedDataImage(url: string): boolean {
  if (!url.startsWith('data:image/')) return false;
  const idx = url.indexOf(';base64,');
  if (idx === -1) return false;
  const payload = url.slice(idx + 8).trim();
  // Base64 length mod 4 === 1 is syntactically invalid and triggers ERR_INVALID_URL in Chromium
  return payload.length === 0 || payload.length % 4 === 1;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  imageCache,
  onCacheImage,
  alt,
  className = '',
  onClick,
  title,
}) => {
  const [triedFallback, setTriedFallback] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setTriedFallback(false);
    setResolving(false);
    setBroken(false);
  }, [src]);

  const cached = src && imageCache[src] ? imageCache[src] : '';
  const resolved = safeImageUrl(cached || src);
  const invalidData = resolved ? isMalformedDataImage(resolved) : false;

  if (!resolved || invalidData || resolving || broken) {
    return (
      <div
        onClick={onClick}
        title={title}
        className={`flex items-center justify-center bg-[#F2ECE4] text-[#4A2010]/35 ${
          resolving ? 'animate-pulse' : ''
        } ${className}`}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      title={title}
      onClick={onClick}
      className={className}
      onError={async () => {
        if (triedFallback) {
          setBroken(true);
          return;
        }
        setTriedFallback(true);
        if (src && imageCache[src]) {
          setBroken(true);
          return;
        }
        setResolving(true);
        try {
          const dataUrl = await fetchDriveImageFallback(src);
          if (dataUrl && !isMalformedDataImage(dataUrl)) {
            onCacheImage(src, dataUrl);
          } else {
            setBroken(true);
          }
        } finally {
          setResolving(false);
        }
      }}
    />
  );
};
