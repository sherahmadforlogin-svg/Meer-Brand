export type Lang = 'ur' | 'en';
export type AppTab = 'home' | 'chat' | 'lab' | 'admin';
export type OrderType = 'kundi' | 'zigzag' | 'mausam';
export type OrderStatus = 'progress' | 'ready' | 'received';
export type ObSubTab = 'book' | 'ledger';

export interface DesignItem {
  id: string;
  urduName: string;
  englishName: string;
  price: string;
  imageUrl: string;
  category: string;
  updatedAt?: number;
}

export interface Karigar {
  name: string;
  commissionPct: number;
  updatedAt?: number;
}

export interface KarigarPayment {
  id: string;
  karigarName: string;
  amount: number;
  date: string;
  note: string;
  updatedAt?: number;
}

export interface OrderItem {
  id: string;
  updatedAt?: number;
  orderNumber: number;
  status: OrderStatus;
  type: OrderType;
  options: string[];
  design: string;
  karigar: string;
  commissionPct: number;
  karigarEarning: number;
  imageUrl: string;
  customerName: string;
  customerPhone: string;
  mainThread: string;
  maiPushtThread1: string;
  maiPushtThread2: string;
  threadColor: string;
  feetaColor: string;
  suitCount: string;
  bookingDate: string;
  returnDate: string;
  totalAmount: string;
  advance: string;
  balance: string;
}

export interface DeletedIdsMap {
  designs?: Record<string, number>;
  orders?: Record<string, number>;
  karigarPayments?: Record<string, number>;
  karigars?: Record<string, number>;
  categories?: Record<string, number>;
  options?: Record<string, number>;
  mausamDesigns?: Record<string, number>;
}

export interface OrderBook {
  nextOrderNumber: number;
  options: {
    kundi: string[];
    zigzag: string[];
    mausam: string[];
  };
  mausamDesigns: string[];
  karigars: Karigar[];
  karigarPayments: KarigarPayment[];
  orders: OrderItem[];
  deletedIds: DeletedIdsMap;
}

export interface AppSettings {
  whatsapp: string;
  facebook: string;
  tiktok: string;
  syncUrl: string;
  appLink?: string;
  adminPassHash?: string;
  adminPass?: string;
  categories: string[];
}

export interface CatalogData {
  designs: DesignItem[];
  settings: AppSettings;
  orderBook: OrderBook;
}

export interface ChatAction {
  label: string;
  msg: string;
  phone?: string;
}

export interface ChatMessage {
  role: 'user' | 'bot';
  text: string;
  actions?: ChatAction[];
}

export interface ObFormState {
  customerName: string;
  customerPhone: string;
  mainThread: string;
  maiPushtThread1: string;
  maiPushtThread2: string;
  threadColor: string;
  feetaColor: string;
  suitCount: string;
  bookingDate: string;
  returnDate: string;
  totalAmount: string;
  advance: string;
  balance: string;
}
