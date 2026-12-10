import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Budget,
  Category,
  CategoryType,
  CurrencyCode,
  PALETTE_TOKENS,
  PaletteColor,
  Transaction,
  TransactionType,
  WALLET_TYPE_LABELS,
  Wallet,
  WalletType,
} from '../types/finance';

const COLOR_OPTIONS: PaletteColor[] = ['forest', 'cobalt', 'ochre', 'terracotta', 'plum'];

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E8F0] rounded-lg max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// 1. Transaction Modal
interface TransactionModalProps {
  initial?: Transaction | null;
  wallets: Wallet[];
  categories: Category[];
  onSave: (payload: Omit<Transaction, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onClose: () => void;
}

export function TransactionModal({
  initial,
  wallets,
  categories,
  onSave,
  onClose,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState<string>(
    initial && initial.amount > 0 ? String(initial.amount) : ''
  );
  const [walletId, setWalletId] = useState<string>(initial?.walletId || wallets[0]?.id || '');
  const [toWalletId, setToWalletId] = useState<string>(
    initial?.toWalletId || wallets[1]?.id || ''
  );

  const matchingCategories = categories.filter(
    (c) => c.type === (type === 'income' ? 'income' : 'expense')
  );

  const [categoryId, setCategoryId] = useState<string>(
    initial?.categoryId || matchingCategories[0]?.id || ''
  );
  const [date, setDate] = useState<string>(initial?.date ?? todayIso());
  const [note, setNote] = useState<string>(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setError(null);
    if (nextType !== 'transfer') {
      const nextCats = categories.filter((c) => c.type === nextType);
      setCategoryId(nextCats[0]?.id ?? '');
    } else if (wallets.length >= 2 && (!toWalletId || toWalletId === walletId)) {
      const other = wallets.find((w) => w.id !== walletId);
      setToWalletId(other?.id ?? '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Введите сумму больше нуля');
      return;
    }
    if (!walletId) {
      setError('Сначала создайте хотя бы один кошелёк');
      return;
    }
    if (type === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      setError('Выберите другой кошелёк зачисления');
      return;
    }
    if (type !== 'transfer' && !categoryId) {
      setError('Создайте или выберите категорию');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          amount: Math.round(num * 100) / 100,
          walletId,
          toWalletId: type === 'transfer' ? toWalletId : '',
          categoryId: type === 'transfer' ? '' : categoryId,
          date,
          note: note.slice(0, 200),
        },
        initial?.id || undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial?.id ? 'Редактировать транзакцию' : 'Новая транзакция'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-md">
          {(
            [
              { id: 'expense', label: 'Расход' },
              { id: 'income', label: 'Доход' },
              { id: 'transfer', label: 'Перевод' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTypeChange(tab.id)}
              className={`py-1.5 text-xs font-medium rounded transition-colors duration-150 ${
                type === tab.id
                  ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Сумма</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="1000000000"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500"
              className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Дата</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            {type === 'income' ? 'Кошелёк зачисления' : 'Кошелёк списания'}
          </label>
          <select
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          >
            {wallets.length === 0 && <option value="">Нет доступных кошельков</option>}
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.currency})
              </option>
            ))}
          </select>
        </div>

        {type === 'transfer' ? (
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Кошелёк получателя
            </label>
            <select
              value={toWalletId}
              onChange={(e) => setToWalletId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            >
              {wallets
                .filter((w) => w.id !== walletId)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.currency})
                  </option>
                ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Категория</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            >
              {matchingCategories.length === 0 && (
                <option value="">Нет категорий выбранного типа</option>
              )}
              {matchingCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            Комментарий (необязательно)
          </label>
          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Например: закупка продуктов"
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>

        {error && (
          <p className="text-xs text-[#B54B3C] bg-[#FAEEEC] border border-[#E7C3BD] rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-md transition-colors duration-150"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// 2. Wallet Modal
interface WalletModalProps {
  initial?: Wallet | null;
  onSave: (payload: Omit<Wallet, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onClose: () => void;
}

export function WalletModal({ initial, onSave, onClose }: WalletModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<WalletType>(initial?.type ?? 'card');
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? 'RUB');
  const [initialBalance, setInitialBalance] = useState<string>(
    initial ? String(initial.initialBalance) : '0'
  );
  const [color, setColor] = useState<PaletteColor>(initial?.color ?? 'forest');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Введите название кошелька');
      return;
    }
    const bal = Number(initialBalance.replace(',', '.'));
    if (!Number.isFinite(bal)) {
      setError('Некорректный начальный остаток');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim().slice(0, 60),
          type,
          currency,
          initialBalance: Math.round(bal * 100) / 100,
          color,
        },
        initial?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Редактировать кошелёк' : 'Новый кошелёк'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">Название</label>
          <input
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Зарплатная карта"
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Тип счёта</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as WalletType)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            >
              {(Object.keys(WALLET_TYPE_LABELS) as WalletType[]).map((key) => (
                <option key={key} value={key}>
                  {WALLET_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Валюта</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
            >
              <option value="RUB">RUB (₽)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            Начальный остаток
          </label>
          <input
            type="number"
            step="0.01"
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            Цветовая метка
          </label>
          <div className="flex items-center gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={PALETTE_TOKENS[c].label}
                className={`w-7 h-7 rounded-md border-2 transition-colors duration-150 ${
                  color === c ? 'border-[#0F172A]' : 'border-transparent'
                }`}
                style={{ backgroundColor: PALETTE_TOKENS[c].hex }}
              />
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#B54B3C] bg-[#FAEEEC] border border-[#E7C3BD] rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-md transition-colors duration-150"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// 3. Category Modal
interface CategoryModalProps {
  initial?: Category | null;
  defaultType?: CategoryType;
  onSave: (payload: Omit<Category, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onClose: () => void;
}

export function CategoryModal({
  initial,
  defaultType = 'expense',
  onSave,
  onClose,
}: CategoryModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<CategoryType>(initial?.type ?? defaultType);
  const [color, setColor] = useState<PaletteColor>(initial?.color ?? 'cobalt');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Введите название категории');
      return;
    }
    setSaving(true);
    try {
      await onSave({ name: name.trim().slice(0, 50), type, color }, initial?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Редактировать категорию' : 'Новая категория'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-md">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`py-1.5 text-xs font-medium rounded transition-colors duration-150 ${
              type === 'expense'
                ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Категория расхода
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`py-1.5 text-xs font-medium rounded transition-colors duration-150 ${
              type === 'income'
                ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Категория дохода
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">Название</label>
          <input
            type="text"
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Образование"
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            Цвет на графиках
          </label>
          <div className="flex items-center gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={PALETTE_TOKENS[c].label}
                className={`w-7 h-7 rounded-md border-2 transition-colors duration-150 ${
                  color === c ? 'border-[#0F172A]' : 'border-transparent'
                }`}
                style={{ backgroundColor: PALETTE_TOKENS[c].hex }}
              />
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-[#B54B3C] bg-[#FAEEEC] border border-[#E7C3BD] rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-md transition-colors duration-150"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// 4. Budget Modal
interface BudgetModalProps {
  initial?: Budget | null;
  expenseCategories: Category[];
  onSave: (payload: { categoryId: string; limitAmount: number }, existingId?: string) => Promise<void>;
  onClose: () => void;
}

export function BudgetModal({
  initial,
  expenseCategories,
  onSave,
  onClose,
}: BudgetModalProps) {
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? expenseCategories[0]?.id ?? ''
  );
  const [limitAmount, setLimitAmount] = useState(
    initial ? String(initial.limitAmount) : '15000'
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!categoryId) {
      setError('Сначала создайте категорию расходов');
      return;
    }
    const num = Number(limitAmount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Укажите лимит больше нуля');
      return;
    }
    setSaving(true);
    try {
      await onSave({ categoryId, limitAmount: Math.round(num * 100) / 100 }, initial?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial ? 'Изменить лимит бюджета' : 'Новый месячный бюджет'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            Категория расходов
          </label>
          <select
            value={categoryId}
            disabled={Boolean(initial)}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#0F5C4D]"
          >
            {expenseCategories.length === 0 && (
              <option value="">Нет категорий расходов</option>
            )}
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1">
            Месячный лимит (RUB)
          </label>
          <input
            type="number"
            step="100"
            min="1"
            max="1000000000"
            required
            value={limitAmount}
            onChange={(e) => setLimitAmount(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
          />
        </div>

        {error && (
          <p className="text-xs text-[#B54B3C] bg-[#FAEEEC] border border-[#E7C3BD] rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] disabled:opacity-60 rounded-md transition-colors duration-150"
          >
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
