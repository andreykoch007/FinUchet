import * as XLSX from 'xlsx';
import {
  Budget,
  Category,
  Transaction,
  WALLET_TYPE_LABELS,
  Wallet,
  formatDateRu,
} from '../types/finance';

const TX_TYPE_LABELS: Record<Transaction['type'], string> = {
  expense: 'Расход',
  income: 'Доход',
  transfer: 'Перевод',
};

function todayStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  wallets: Wallet[],
  categories: Category[]
): void {
  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const headers = [
    'Дата',
    'Тип операции',
    'Сумма',
    'Валюта',
    'Кошелёк',
    'Кошелёк зачисления',
    'Категория',
    'Комментарий',
  ];

  const escapeCsv = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[;"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const wallet = walletMap.get(tx.walletId);
    const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    const category = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;

    return [
      formatDateRu(tx.date),
      TX_TYPE_LABELS[tx.type],
      tx.amount,
      wallet?.currency ?? 'RUB',
      wallet?.name ?? 'Удалённый кошелёк',
      toWallet?.name ?? '',
      tx.type === 'transfer' ? 'Перевод между счетами' : category?.name ?? 'Без категории',
      tx.note,
    ]
      .map(escapeCsv)
      .join(';');
  });

  // Prepend UTF-8 BOM so Microsoft Excel reads Russian Cyrillic properly
  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `finuchet_transactions_${todayStamp()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportFullReportToExcel(params: {
  transactions: Transaction[];
  wallets: Wallet[];
  walletBalances: Map<string, number>;
  categories: Category[];
  budgets: Budget[];
  currentMonthSpendingByCategory: Map<string, number>;
}): void {
  const {
    transactions,
    wallets,
    walletBalances,
    categories,
    budgets,
    currentMonthSpendingByCategory,
  } = params;

  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const txRows = transactions.map((tx) => {
    const wallet = walletMap.get(tx.walletId);
    const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    const category = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;

    return {
      Дата: formatDateRu(tx.date),
      'Тип операции': TX_TYPE_LABELS[tx.type],
      Сумма: tx.amount,
      Валюта: wallet?.currency ?? 'RUB',
      Кошелёк: wallet?.name ?? 'Удалённый кошелёк',
      'Кошелёк зачисления': toWallet?.name ?? '',
      Категория: tx.type === 'transfer' ? 'Перевод между счетами' : category?.name ?? 'Без категории',
      Комментарий: tx.note,
    };
  });

  const walletRows = wallets.map((w) => ({
    Название: w.name,
    Тип: WALLET_TYPE_LABELS[w.type],
    Валюта: w.currency,
    'Начальный остаток': w.initialBalance,
    'Текущий остаток': Number((walletBalances.get(w.id) ?? w.initialBalance).toFixed(2)),
  }));

  const budgetRows = budgets.map((b) => {
    const cat = categoryMap.get(b.categoryId);
    const spent = currentMonthSpendingByCategory.get(b.categoryId) ?? 0;
    const remaining = b.limitAmount - spent;
    const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;

    return {
      Категория: cat?.name ?? 'Категория удалена',
      'Месячный лимит': b.limitAmount,
      'Расход за текущий месяц': Number(spent.toFixed(2)),
      Остаток: Number(remaining.toFixed(2)),
      'Использование (%)': pct,
    };
  });

  const wb = XLSX.utils.book_new();

  const txSheet = XLSX.utils.json_to_sheet(
    txRows.length > 0
      ? txRows
      : [{ Дата: '', 'Тип операции': '', Сумма: '', Валюта: '', Кошелёк: '', 'Кошелёк зачисления': '', Категория: '', Комментарий: '' }]
  );
  txSheet['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 8 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, 'Транзакции');

  const walletSheet = XLSX.utils.json_to_sheet(
    walletRows.length > 0
      ? walletRows
      : [{ Название: '', Тип: '', Валюта: '', 'Начальный остаток': '', 'Текущий остаток': '' }]
  );
  walletSheet['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 10 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, walletSheet, 'Кошельки');

  const budgetSheet = XLSX.utils.json_to_sheet(
    budgetRows.length > 0
      ? budgetRows
      : [{ Категория: '', 'Месячный лимит': '', 'Расход за текущий месяц': '', Остаток: '', 'Использование (%)': '' }]
  );
  budgetSheet['!cols'] = [{ wch: 24 }, { wch: 18 }, { wch: 24 }, { wch: 16 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, budgetSheet, 'Бюджеты');

  XLSX.writeFile(wb, `finuchet_report_${todayStamp()}.xlsx`);
}
