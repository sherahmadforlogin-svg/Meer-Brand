import React from 'react';
import { BookOpen, Home, MessageCircle, Shield } from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { AppTab, Lang } from '../types';

interface BottomNavProps {
  lang: Lang;
  activeTab: AppTab;
  hidden?: boolean;
  onSelectTab: (tab: AppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  lang,
  activeTab,
  hidden = false,
  onSelectTab,
}) => {
  if (hidden) return null;
  const t = getI18n(lang);

  const items: Array<{ id: AppTab; label: string; Icon: React.FC<{ className?: string }> }> = [
    { id: 'home', label: t.home, Icon: Home },
    { id: 'chat', label: t.chat, Icon: MessageCircle },
    { id: 'lab', label: t.lab, Icon: BookOpen },
    { id: 'admin', label: t.admin, Icon: Shield },
  ];

  const isUr = lang === 'ur';

  return (
    <nav
      aria-label="Primary Navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-[#FAF7F2] via-[#FAF7F2]/80 to-transparent px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 md:hidden"
    >
      <div
        role="tablist"
        className="pointer-events-auto flex h-[64px] w-full max-w-[420px] items-center justify-around rounded-full border border-white/15 bg-gradient-to-r from-[#4A2010] to-[#612C17] px-2.5 py-1 shadow-[0_12px_32px_rgba(74,32,16,0.34)] backdrop-blur-md"
      >
        {items.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              id={`nav-btn-${id}`}
              role="tab"
              aria-selected={active}
              aria-controls={`tab-${id}`}
              onClick={() => onSelectTab(id)}
              className={`flex min-h-[48px] min-w-[64px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-2.5 py-1 transition-all duration-150 ${
                active ? 'text-[#EAD08B]' : 'text-white/75 hover:text-white'
              }`}
            >
              <span
                className={`flex items-center justify-center rounded-xl px-3 py-0.5 transition-colors ${
                  active ? 'bg-white/16' : 'bg-transparent'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span
                className={`text-[10.5px] font-extrabold ${
                  isUr ? 'leading-[1.7]' : 'leading-tight'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
