export type CurrencyCode = 'RUB' | 'USD' | 'EUR';

export type WalletType = 'card' | 'cash' | 'savings' | 'investment';

export type PaletteColor = 'forest' | 'cobalt' | 'ochre' | 'terracotta' | 'plum';

export type CategoryType = 'expense' | 'income';

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface Wallet {
  id: string;
  ownerId: string;
  name: string;
  type: WalletType;
  currency: CurrencyCode;
  initialBalance: number;
  color: PaletteColor;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  type: CategoryType;
  color: PaletteColor;
  createdAt?: string;
  updatedAt?: string;
}

export interface Budget {
  id: string;
  ownerId: string;
  categoryId: string;
  limitAmount: number;
  period: 'monthly';
  createdAt?: string;
  updatedAt?: string;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  toWalletId: string;
  categoryId: string;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  defaultCurrency: CurrencyCode;
}

export const PALETTE_TOKENS: Record<
  PaletteColor,
  { label: string; hex: string; softBg: string; text: string; border: string }
> = {
  forest: {
    label: 'Хвойный',
    hex: '#0F5C4D',
    softBg: '#ECF5F2',
    text: '#0C4A3E',
    border: '#B8DDD2',
  },
  cobalt: {
    label: 'Сланцевый синий',
    hex: '#235789',
    softBg: '#EEF3F8',
    text: '#1B456D',
    border: '#C2D4E6',
  },
  ochre: {
    label: 'Охра',
    hex: '#A16207',
    softBg: '#FAF5EB',
    text: '#854D0E',
    border: '#E9D6A9',
  },
  terracotta: {
    label: 'Терракота',
    hex: '#B54B3C',
    softBg: '#FAEEEC',
    text: '#92372A',
    border: '#E7C3BD',
  },
  plum: {
    label: 'Графитовый сливовый',
    hex: '#5B4B73',
    softBg: '#F3F1F6',
    text: '#47395C',
    border: '#D1CADC',
  },
};

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  card: 'Банковская карта',
  cash: 'Наличные',
  savings: 'Накопительный счёт',
  investment: 'Инвестиции и резерв',
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  RUB: '₽',
  USD: '$',
  EUR: '€',
};

// Approximate reference conversion rates to RUB for consolidated cross-currency analytics
export const RATE_TO_RUB: Record<CurrencyCode, number> = {
  RUB: 1,
  USD: 92,
  EUR: 99,
};

export function toBaseCurrency(amount: number, from: CurrencyCode, target: CurrencyCode = 'RUB'): number {
  const inRub = amount * RATE_TO_RUB[from];
  return inRub / RATE_TO_RUB[target];
}

export function formatMoney(amount: number, currency: CurrencyCode = 'RUB', compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact && abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)} млн ${CURRENCY_SYMBOLS[currency]}`;
  }
  const formatted = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${sign}${formatted} ${CURRENCY_SYMBOLS[currency]}`;
}

export function formatDateRu(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function getMonthLabelRu(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('ru-RU', { month: 'short', year: '2-digit' }).format(date);
}
