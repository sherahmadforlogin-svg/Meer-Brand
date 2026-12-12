import React from 'react';
import { BookOpen, Home, MessageCircle, Shield } from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { AppTab, Lang } from '../types';

interface HeaderProps {
  lang: Lang;
  isOnline: boolean;
  activeTab: AppTab;
  isAdmin: boolean;
  onSelectTab: (tab: AppTab) => void;
  onToggleLang: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  isOnline,
  activeTab,
  isAdmin,
  onSelectTab,
  onToggleLang,
}) => {
  const t = getI18n(lang);

  const navItems: Array<{ id: AppTab; label: string; Icon: React.FC<{ className?: string }> }> = [
    { id: 'home', label: t.home, Icon: Home },
    { id: 'chat', label: t.chat, Icon: MessageCircle },
    { id: 'lab', label: t.lab, Icon: BookOpen },
    { id: 'admin', label: t.admin, Icon: Shield },
  ];

  const isUr = lang === 'ur';

  return (
    <header className="sticky top-0 z-40 border-b border-[#4A2010]/10 bg-[#FAF7F2]/92 backdrop-blur-md">
      <div className="mx-auto flex min-h-[60px] max-w-6xl items-center justify-between gap-3 px-3.5 py-1.5 sm:px-6 md:min-h-[68px]">
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex min-w-0 items-center gap-2.5 text-start transition-opacity hover:opacity-90"
        >
          <span
            aria-hidden="true"
            className="font-serif-monogram flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C89F38]/55 bg-gradient-to-br from-[#612C17] to-[#3A1608] text-lg font-black text-[#EAD08B] shadow-sm md:h-10 md:w-10 md:text-xl"
          >
            M
          </span>
          <span className="min-w-0 py-0.5">
            <span
              className={`block truncate text-[15px] font-extrabold text-[#4A2010] md:text-[17px] ${
                isUr ? 'leading-[1.9]' : 'leading-tight'
              }`}
            >
              {t.brand}
            </span>
            <span
              className={`block truncate text-[11px] font-semibold text-[#6C5D55] ${
                isUr ? 'leading-[1.85]' : 'leading-tight'
              }`}
            >
              {t.owner}
            </span>
          </span>
        </button>

        {/* Desktop Center Navigation */}
        <nav aria-label="Primary Desktop Navigation" className="hidden items-center gap-1 md:flex">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                id={`desktop-nav-${id}`}
                onClick={() => onSelectTab(id)}
                className={`relative flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold transition-colors ${
                  isUr ? 'leading-[1.9]' : 'leading-snug'
                } ${
                  active
                    ? 'bg-[#4A2010] text-[#EAD08B] shadow-sm'
                    : 'text-[#4A2010]/80 hover:bg-[#4A2010]/6 hover:text-[#4A2010]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {isAdmin && (id === 'lab' || id === 'admin') && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#EAD08B]' : 'bg-[#007E62]'}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Utility Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <span
            id="offline-badge"
            aria-live="polite"
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
              isUr ? 'leading-[1.8]' : 'leading-none'
            } ${
              isOnline
                ? 'border-[#007E62]/20 bg-[#007E62]/10 text-[#007E62]'
                : 'border-[#4A2010]/15 bg-[#F2ECE4] text-[#6C5D55]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-[#007E62]' : 'bg-[#9A8B82]'}`}
              aria-hidden="true"
            />
            <span>{isOnline ? t.online : t.offline}</span>
          </span>

          <button
            type="button"
            id="lang-toggle"
            onClick={onToggleLang}
            aria-label="Switch Language"
            className={`min-h-[38px] cursor-pointer rounded-full border border-[#4A2010]/15 bg-white px-3.5 py-1 text-[12px] font-extrabold text-[#4A2010] shadow-xs transition-colors hover:border-[#C89F38] hover:bg-[#FAF7F2] ${
              isUr ? 'leading-[1.85]' : 'leading-none'
            }`}
          >
            {t.langBtn}
          </button>
        </div>
      </div>
    </header>
  );
};
