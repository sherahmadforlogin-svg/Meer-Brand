import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Send, Trash2 } from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { AppSettings, ChatMessage, Karigar, Lang } from '../types';
import { waBase, waPhone } from '../utils/orderUtils';

interface ChatTabProps {
  lang: Lang;
  isAdmin: boolean;
  settings: AppSettings;
  karigars: Karigar[];
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  onLogout: () => void;
  onTypingChange: (typing: boolean) => void;
}

export const ChatTab: React.FC<ChatTabProps> = ({
  lang,
  isAdmin,
  settings,
  karigars,
  messages,
  onSendMessage,
  onClearChat,
  onLogout,
  onTypingChange,
}) => {
  const t = getI18n(lang);
  const isUr = lang === 'ur';
  const [inputVal, setInputVal] = useState('');
  const [selectedKarigar, setSelectedKarigar] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState<number | null>(null);
  const msgContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const waInquiryMsg = isUr
    ? 'السلام علیکم! مجھے کشیدہ کاری کے لیے کپڑا دینا ہے، براہِ کرم مزید تفصیلات اور ریٹ فراہم کریں۔ شکریہ!'
    : 'Assalam-o-Alaikum! I would like to send fabric for embroidery work. Please share further details and rates. Thank you!';

  const activeChips = isAdmin ? t.quickChipsAdmin : t.quickChipsCustomer;

  useEffect(() => {
    const el = msgContainerRef.current;
    if (!el) return;
    const lastChild = el.lastElementChild as HTMLElement | null;
    if (lastChild && messages.length > 0 && messages[messages.length - 1].role === 'bot') {
      const delta = lastChild.getBoundingClientRect().top - el.getBoundingClientRect().top;
      el.scrollTop = Math.max(0, el.scrollTop + delta - 6);
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    const syncViewport = () => {
      if (typeof window === 'undefined' || !window.visualViewport) return;
      if (document.activeElement === inputRef.current) {
        const hdr = document.querySelector('header');
        const hdrH = hdr ? hdr.getBoundingClientRect().height : 56;
        const avail = Math.max(240, Math.floor(window.visualViewport.height - hdrH - 20));
        setKeyboardHeight(avail);
      }
    };
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (vv) {
      vv.addEventListener('resize', syncViewport);
      return () => vv.removeEventListener('resize', syncViewport);
    }
  }, []);

  const handleSubmit = (customText?: string) => {
    const val = (customText !== undefined ? customText : inputVal).trim();
    if (!val) return;
    if (customText === undefined) setInputVal('');
    onSendMessage(val);
  };

  return (
    <section id="tab-chat" role="tabpanel" aria-labelledby="nav-btn-chat" className="mx-auto max-w-4xl">
      <div
        className="flex flex-col rounded-[24px] border border-[#4A2010]/10 bg-white p-3.5 shadow-[0_10px_30px_-14px_rgba(74,32,16,0.14)] sm:p-5"
        style={
          keyboardHeight
            ? { height: `${keyboardHeight}px` }
            : { height: 'calc(100dvh - 156px)', minHeight: '360px', maxHeight: '760px' }
        }
      >
        {/* Top Mode & Utility Strip */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C89F38]/30 bg-gradient-to-r from-[#4A2010] to-[#612C17] px-3.5 py-2.5 text-white shadow-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              id="chat-mode-badge"
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                isUr ? 'leading-[1.8]' : 'leading-snug'
              } ${
                isAdmin ? 'bg-[#007E62] text-white' : 'bg-[#EAD08B] text-[#4A2010]'
              }`}
            >
              {isAdmin ? (isUr ? 'ایڈمن' : 'Admin') : isUr ? 'کسٹمر' : 'Customer'}
            </span>
            <span
              id="chat-mode-text"
              className={`py-0.5 text-[11.5px] font-bold text-white/95 sm:text-xs ${
                isUr ? 'leading-[1.9]' : 'leading-snug'
              }`}
            >
              {isAdmin
                ? isUr
                  ? 'ایڈمن موڈ — مکمل کاروباری ریکارڈ اور کھاتہ فعال'
                  : 'Admin Mode — Full Business & Ledger Access'
                : isUr
                  ? 'گاہک موڈ — ڈیزائن، قیمت اور آرڈر تفصیل چیک'
                  : 'Customer Mode — Designs, Prices & Order Details'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              id="chat-wa-btn"
              href={waBase(settings, waInquiryMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#128C7E] px-3 py-1 text-[11px] font-extrabold text-white transition-colors hover:bg-[#0F766A] ${
                isUr ? 'leading-[1.85]' : 'leading-none'
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.031 6.172c-2.32 0-4.204 1.885-4.204 4.202 0 1.171.492 2.222 1.281 2.964l-.553 2.021 2.074-.544c.43.201.91.314 1.403.314 2.32 0 4.204-1.885 4.204-4.202 0-2.317-1.884-4.202-4.204-4.202zm2.14 5.925c-.085.241-.492.443-.681.47-.19.026-.433.045-.712-.045-.181-.059-.414-.144-.693-.264-.812-.349-1.341-1.171-1.381-1.226-.041-.054-.31-.41-.31-.786 0-.376.195-.56.265-.635.069-.074.153-.093.204-.093.051 0 .101.001.145.003.047.001.11-.018.172.128.064.151.22.535.239.574.02.04.032.086.006.136-.025.051-.038.081-.077.126-.039.045-.081.101-.115.135-.038.038-.078.08-.033.156.044.075.197.324.423.526.29.259.535.339.61.376.075.038.12.031.164-.02.044-.051.19-.22.241-.295.051-.075.101-.063.17-.038.069.025.438.207.514.244.075.038.126.057.145.088.018.031.018.181-.067.422zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
              </svg>
              <span id="chat-wa-label" className="hidden sm:inline">
                {t.chatWa}
              </span>
              <span className="sm:hidden">WhatsApp</span>
            </a>

            <button
              type="button"
              id="chat-clear-btn"
              onClick={onClearChat}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-white/25 bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-white/20 ${
                isUr ? 'leading-[1.85]' : 'leading-none'
              }`}
            >
              <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{t.chatClearBtn.replace('🗑️ ', '')}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                id="chat-logout-btn"
                onClick={onLogout}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-red-600 transition-colors hover:bg-red-50 ${
                  isUr ? 'leading-[1.85]' : 'leading-none'
                }`}
              >
                <LogOut className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{t.logout}</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Question Chips */}
        <div
          id="quick-chips"
          className="no-scrollbar mb-2 flex shrink-0 items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap"
        >
          {activeChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleSubmit(chip)}
              className={`min-h-[36px] shrink-0 cursor-pointer rounded-full border border-[#4A2010]/12 bg-[#FAF7F2] px-3.5 py-1.5 text-[11.5px] font-bold text-[#4A2010] transition-colors hover:border-[#C89F38] hover:bg-[#F5EBDC] ${
                isUr ? 'leading-[1.9]' : 'leading-snug'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Admin Karigar Selector */}
        {isAdmin && (
          <div id="chat-admin-karigar-bar" className="mb-2 shrink-0">
            <select
              id="chat-karigar-select"
              value={selectedKarigar}
              aria-label="Select Karigar Account"
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                if (val === 'ALL_KARIGARS') {
                  handleSubmit(isUr ? 'کاریگروں کا حساب' : 'Karigar Ledger');
                } else {
                  handleSubmit((isUr ? 'کاریگر کھاتہ: ' : 'Karigar Ledger: ') + val);
                }
                setSelectedKarigar('');
              }}
              className={`min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#4A2010] focus:border-[#C89F38] focus:outline-none ${
                isUr ? 'leading-[1.9]' : ''
              }`}
            >
              <option value="">
                {isUr ? '-- کاریگر کا الگ حساب چیک کریں --' : '-- Check Individual Karigar Account --'}
              </option>
              <option value="ALL_KARIGARS">
                {isUr ? 'تمام کاریگروں کا مکمل حساب' : 'All Karigars Full Account'}
              </option>
              {karigars.map((k) => (
                <option key={k.name} value={k.name}>
                  {k.name} ({k.commissionPct}%)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Messages Area */}
        <div
          id="chat-messages"
          ref={msgContainerRef}
          aria-live="polite"
          className="flex min-h-[160px] flex-1 flex-col gap-3 overflow-y-auto rounded-2xl bg-[#FAF7F2]/70 p-3.5 sm:p-4"
        >
          {/* Welcome Message */}
          <div className="flex justify-start">
            <div
              className={`max-w-[85%] rounded-2xl rounded-es-sm border border-[#4A2010]/10 bg-white px-4 py-3 text-[13px] text-[#241914] shadow-xs sm:max-w-[78%] ${
                isUr ? 'leading-[2.15]' : 'leading-relaxed'
              }`}
            >
              {t.chatWelcome}
            </div>
          </div>

          {messages.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[86%] rounded-2xl px-4 py-3 text-[13px] shadow-xs sm:max-w-[78%] ${
                    isUser
                      ? 'rounded-ee-sm bg-[#4A2010] font-medium text-white'
                      : 'rounded-es-sm border border-[#4A2010]/10 bg-white text-[#241914]'
                  } ${isUr ? 'leading-[2.15]' : 'leading-relaxed'}`}
                >
                  <div className="whitespace-pre-line break-words">{m.text}</div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {m.actions.map((act, aIdx) => {
                        const targetPhone = act.phone || waPhone(settings);
                        const url =
                          'https://api.whatsapp.com/send?phone=' +
                          targetPhone +
                          (act.msg ? '&text=' + encodeURIComponent(act.msg) : '');
                        return (
                          <a
                            key={aIdx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#128C7E] px-3.5 py-1.5 text-[11.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#0F766A] ${
                              isUr ? 'leading-[1.85]' : ''
                            }`}
                          >
                            {act.label}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="mt-2.5 flex shrink-0 items-center gap-2 rounded-2xl border border-[#4A2010]/15 bg-white p-1.5 shadow-xs focus-within:border-[#C89F38] focus-within:ring-3 focus-within:ring-[#C89F38]/15"
        >
          <input
            ref={inputRef}
            type="text"
            id="chat-input"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onFocus={() => {
              if (blurTimerRef.current) {
                clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
              }
              onTypingChange(true);
            }}
            onBlur={() => {
              blurTimerRef.current = setTimeout(() => {
                if (document.activeElement !== inputRef.current) {
                  setKeyboardHeight(null);
                  onTypingChange(false);
                }
              }, 160);
            }}
            placeholder={t.chatPlaceholder}
            aria-label="Ask a question"
            className={`min-h-[46px] flex-1 bg-transparent px-3 py-2 text-[13px] font-medium text-[#241914] placeholder:text-[#6C5D55]/70 focus:outline-none ${
              isUr ? 'leading-[1.95]' : ''
            }`}
          />
          <button
            type="submit"
            id="chat-send-btn"
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#4A2010] text-[#EAD08B] transition-colors hover:bg-[#612C17]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
};
