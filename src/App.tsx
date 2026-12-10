import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  LogIn,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LegalDocType, LegalModal } from './components/LegalModal';
import {
  BudgetModal,
  CategoryModal,
  TransactionModal,
  WalletModal,
} from './components/Modals';
import { DashboardSkeleton } from './components/Skeletons';
import { useFinanceStore } from './hooks/useFinanceStore';
import {
  Budget,
  Category,
  PALETTE_TOKENS,
  Transaction,
  WALLET_TYPE_LABELS,
  Wallet,
  formatDateRu,
  formatMoney,
  getMonthKey,
  getMonthLabelRu,
  toBaseCurrency,
} from './types/finance';
import {
  exportFullReportToExcel,
  exportTransactionsToCSV,
} from './utils/exportData';

type NavTab = 'overview' | 'transactions' | 'wallets' | 'budgets';

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function FinanceWorkspace() {
  const store = useFinanceStore();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Overview / Budget period selector
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());
  const [overviewPeriod, setOverviewPeriod] = useState<'current_month' | 'all_time'>(
    'current_month'
  );

  // Transaction table filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | Transaction['type']>('all');
  const [filterWalletId, setFilterWalletId] = useState<string>('all');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const walletMap = useMemo(
    () => new Map(store.wallets.map((w) => [w.id, w])),
    [store.wallets]
  );
  const categoryMap = useMemo(
    () => new Map(store.categories.map((c) => [c.id, c])),
    [store.categories]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonthKey()]);
    for (const tx of store.transactions) {
      set.add(getMonthKey(tx.date));
    }
    return Array.from(set).sort().reverse();
  }, [store.transactions]);

  // Consolidated balance in RUB
  const totalBalanceRub = useMemo(() => {
    return store.wallets.reduce((sum, w) => {
      const bal = store.walletBalances.get(w.id) ?? w.initialBalance;
      return sum + toBaseCurrency(bal, w.currency, 'RUB');
    }, 0);
  }, [store.wallets, store.walletBalances]);

  // Overview KPI calculations
  const overviewStats = useMemo(() => {
    const curMonth = currentMonthKey();
    const relevant =
      overviewPeriod === 'current_month'
        ? store.transactions.filter((t) => getMonthKey(t.date) === curMonth)
        : store.transactions;

    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of relevant) {
      const wallet = walletMap.get(tx.walletId);
      const amtRub = toBaseCurrency(tx.amount, wallet?.currency ?? 'RUB', 'RUB');
      if (tx.type === 'income') {
        income += amtRub;
        incomeCount += 1;
      } else if (tx.type === 'expense') {
        expense += amtRub;
        expenseCount += 1;
      }
    }

    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;

    return {
      income: Math.round(income),
      expense: Math.round(expense),
      net: Math.round(net),
      savingsRate,
      incomeCount,
      expenseCount,
    };
  }, [store.transactions, overviewPeriod, walletMap]);

  // Spending by category for selectedMonth (for Budgets)
  const monthSpendingByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of store.transactions) {
      if (tx.type !== 'expense') continue;
      if (getMonthKey(tx.date) !== selectedMonth) continue;
      const wallet = walletMap.get(tx.walletId);
      const amtRub = toBaseCurrency(tx.amount, wallet?.currency ?? 'RUB', 'RUB');
      map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + amtRub);
    }
    return map;
  }, [store.transactions, selectedMonth, walletMap]);

  // Filtered transactions for ledger view
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return store.transactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (
        filterWalletId !== 'all' &&
        tx.walletId !== filterWalletId &&
        tx.toWalletId !== filterWalletId
      ) {
        return false;
      }
      if (filterCategoryId !== 'all' && tx.categoryId !== filterCategoryId) return false;
      if (filterMonth !== 'all' && getMonthKey(tx.date) !== filterMonth) return false;

      if (q) {
        const wName = walletMap.get(tx.walletId)?.name.toLowerCase() ?? '';
        const toWName = tx.toWalletId
          ? walletMap.get(tx.toWalletId)?.name.toLowerCase() ?? ''
          : '';
        const cName = tx.categoryId
          ? categoryMap.get(tx.categoryId)?.name.toLowerCase() ?? ''
          : '';
        const note = tx.note.toLowerCase();
        if (
          !wName.includes(q) &&
          !toWName.includes(q) &&
          !cName.includes(q) &&
          !note.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    store.transactions,
    filterType,
    filterWalletId,
    filterCategoryId,
    filterMonth,
    searchQuery,
    walletMap,
    categoryMap,
  ]);

  const txCountByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of store.transactions) {
      if (tx.categoryId) {
        counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  }, [store.transactions]);

  const expenseCategories = useMemo(
    () => store.categories.filter((c) => c.type === 'expense'),
    [store.categories]
  );
  const incomeCategories = useMemo(
    () => store.categories.filter((c) => c.type === 'income'),
    [store.categories]
  );

  const handleExportCSV = () => {
    const list = activeTab === 'transactions' ? filteredTransactions : store.transactions;
    exportTransactionsToCSV(list, store.wallets, store.categories);
  };

  const handleExportExcel = () => {
    const list = activeTab === 'transactions' ? filteredTransactions : store.transactions;
    exportFullReportToExcel({
      transactions: list,
      wallets: store.wallets,
      walletBalances: store.walletBalances,
      categories: store.categories,
      budgets: store.budgets,
      currentMonthSpendingByCategory: monthSpendingByCategory,
    });
  };

  const openNewTransaction = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'overview', label: 'Обзор и аналитика' },
    { id: 'transactions', label: 'Транзакции' },
    { id: 'wallets', label: 'Кошельки' },
    { id: 'budgets', label: 'Категории и бюджеты' },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label ?? '';

  const isEmptyWorkspace =
    !store.isLoadingData &&
    store.wallets.length === 0 &&
    store.categories.length === 0 &&
    store.transactions.length === 0;

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#0F172A] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0F172A]/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#E2E8F0] flex flex-col justify-between transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-[#E2E8F0] flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
              ФинУчёт
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Закрыть меню"
              className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A] rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Разделы приложения">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#ECF5F2] text-[#0C4A3E]'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Quick Account Summary in Sidebar */}
          <div className="mx-3 mt-4 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Хранилище</span>
              <span className="font-medium text-[#0F172A]">
                {store.isAuthenticated ? 'Облако Firebase' : 'Локально'}
              </span>
            </div>

            {store.isAuthenticated && store.user ? (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#0F172A] truncate">
                  {store.user.displayName || store.user.email}
                </div>
                <button
                  type="button"
                  onClick={store.signOut}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Выйти из аккаунта
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Данные сохраняются в браузере. Войдите для синхронизации между устройствами.
                </p>
                <button
                  type="button"
                  onClick={store.signInWithGoogle}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Войти через Google
                </button>
                <button
                  type="button"
                  onClick={store.seedStarterData}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
                >
                  <RotateCcw className="w-3 h-3" />
                  Сбросить пример данных
                </button>
              </div>
            )}

            {store.authError && (
              <p className="text-[11px] text-[#B54B3C] leading-snug">{store.authError}</p>
            )}
          </div>
        </div>

        {/* Footer with working legal links */}
        <footer className="px-5 py-4 border-t border-[#E2E8F0] space-y-2 text-xs text-[#64748B]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-[#0F172A] underline underline-offset-2 transition-colors duration-150"
            >
              Политика данных
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-[#0F172A] underline underline-offset-2 transition-colors duration-150"
            >
              Оферта
            </button>
          </div>
          <p className="text-[11px] text-[#94A3B8]">ФинУчёт · 2026</p>
        </footer>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть навигацию"
              className="lg:hidden p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">ФинУчёт</span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#0F172A] truncate">{activeNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              title="Выгрузить транзакции в CSV"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              title="Выгрузить полный отчёт в Excel (.xlsx)"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel (.xlsx)</span>
              <span className="sm:hidden">XLSX</span>
            </button>
            <button
              type="button"
              onClick={openNewTransaction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Новая операция
            </button>
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto space-y-6">
          {store.isLoadingData ? (
            <DashboardSkeleton />
          ) : isEmptyWorkspace ? (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center max-w-xl mx-auto mt-8">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Рабочее пространство пока пустое
              </h2>
              <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                Создайте свой первый кошелёк и категории доходов или загрузите готовый набор примеров, чтобы сразу изучить графики, бюджеты и экспорт отчётов.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingWallet(null);
                    setWalletModalOpen(true);
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150"
                >
                  Создать кошелёк
                </button>
                <button
                  type="button"
                  disabled={store.syncingAction}
                  onClick={store.seedStarterData}
                  className="px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-60 rounded-md transition-colors duration-150"
                >
                  {store.syncingAction ? 'Загрузка...' : 'Загрузить пример данных'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* OVERVIEW & ANALYTICS TAB */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Period toggle strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#475569]">
                      Сводные показатели и динамика операций по всем активным счетам.
                    </p>
                    <div className="inline-flex items-center p-1 bg-white border border-[#E2E8F0] rounded-md">
                      <button
                        type="button"
                        onClick={() => setOverviewPeriod('current_month')}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap ${
                          overviewPeriod === 'current_month'
                            ? 'bg-[#0F5C4D] text-white'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        Текущий месяц
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverviewPeriod('all_time')}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap ${
                          overviewPeriod === 'all_time'
                            ? 'bg-[#0F5C4D] text-white'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        За всё время
                      </button>
                    </div>
                  </div>

                  {/* 4-column KPI strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="text-xs font-medium text-[#64748B]">Совокупный баланс</div>
                      <div className="mt-2 text-2xl font-semibold font-mono-num text-[#0F172A]">
                        {formatMoney(Math.round(totalBalanceRub), 'RUB')}
                      </div>
                      <div className="mt-2 text-xs text-[#64748B]">
                        Счетов: {store.wallets.length} · учтены валютные остатки
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="text-xs font-medium text-[#64748B]">
                        {overviewPeriod === 'current_month' ? 'Доходы за месяц' : 'Доходы всего'}
                      </div>
                      <div className="mt-2 text-2xl font-semibold font-mono-num text-[#0F5C4D]">
                        +{formatMoney(overviewStats.income, 'RUB')}
                      </div>
                      <div className="mt-2 text-xs text-[#64748B]">
                        Поступлений: {overviewStats.incomeCount}
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="text-xs font-medium text-[#64748B]">
                        {overviewPeriod === 'current_month' ? 'Расходы за месяц' : 'Расходы всего'}
                      </div>
                      <div className="mt-2 text-2xl font-semibold font-mono-num text-[#B54B3C]">
                        -{formatMoney(overviewStats.expense, 'RUB')}
                      </div>
                      <div className="mt-2 text-xs text-[#64748B]">
                        Списаний: {overviewStats.expenseCount}
                      </div>
                    </div>

                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="text-xs font-medium text-[#64748B]">Чистый результат</div>
                      <div
                        className={`mt-2 text-2xl font-semibold font-mono-num ${
                          overviewStats.net >= 0 ? 'text-[#0F172A]' : 'text-[#B54B3C]'
                        }`}
                      >
                        {overviewStats.net >= 0 ? '+' : ''}
                        {formatMoney(overviewStats.net, 'RUB')}
                      </div>
                      <div className="mt-2 text-xs text-[#64748B] font-mono-num">
                        Норма сбережений: {overviewStats.savingsRate}%
                      </div>
                    </div>
                  </div>

                  {/* Interactive Charts */}
                  <AnalyticsCharts
                    transactions={store.transactions}
                    wallets={store.wallets}
                    categories={store.categories}
                  />

                  {/* Bottom Split: Budgets Summary + Recent Transactions */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Budgets preview */}
                    <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
                        <div>
                          <h2 className="text-base font-semibold text-[#0F172A]">
                            Исполнение бюджетов
                          </h2>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            Месяц: {getMonthLabelRu(selectedMonth)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('budgets')}
                          className="text-xs font-medium text-[#0F5C4D] hover:underline whitespace-nowrap"
                        >
                          Настроить лимиты
                        </button>
                      </div>

                      {store.budgets.length === 0 ? (
                        <div className="py-10 text-center text-sm text-[#64748B]">
                          Лимиты бюджета ещё не заданы.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0]">
                          {store.budgets.slice(0, 5).map((b) => {
                            const cat = categoryMap.get(b.categoryId);
                            const spent = Math.round(
                              monthSpendingByCategory.get(b.categoryId) ?? 0
                            );
                            const pct = Math.round((spent / b.limitAmount) * 100);
                            const barWidth = Math.min(100, pct);
                            const status =
                              pct > 100
                                ? { label: 'Превышен', color: '#B54B3C' }
                                : pct >= 80
                                  ? { label: 'Близко к лимиту', color: '#A16207' }
                                  : { label: 'В норме', color: '#0F5C4D' };

                            return (
                              <div key={b.id} className="py-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-2 text-sm">
                                  <span className="font-medium text-[#0F172A] truncate">
                                    {cat?.name ?? 'Категория'}
                                  </span>
                                  <span className="font-mono-num text-xs text-[#334155] shrink-0">
                                    {formatMoney(spent, 'RUB')} из{' '}
                                    {formatMoney(b.limitAmount, 'RUB')}
                                  </span>
                                </div>
                                <div className="h-2 bg-[#F1F5F9] rounded-xs overflow-hidden">
                                  <div
                                    className="h-full rounded-xs transition-all duration-200"
                                    style={{
                                      width: `${barWidth}%`,
                                      backgroundColor: status.color,
                                    }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-xs text-[#64748B]">
                                  <span style={{ color: status.color }} className="font-medium">
                                    {status.label}
                                  </span>
                                  <span className="font-mono-num">{pct}%</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Recent transactions */}
                    <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
                        <div>
                          <h2 className="text-base font-semibold text-[#0F172A]">
                            Последние операции
                          </h2>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            Недавние движения по счетам
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('transactions')}
                          className="text-xs font-medium text-[#0F5C4D] hover:underline whitespace-nowrap"
                        >
                          Весь журнал
                        </button>
                      </div>

                      {store.transactions.length === 0 ? (
                        <div className="py-10 text-center text-sm text-[#64748B]">
                          Операций пока нет.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0]">
                          {store.transactions.slice(0, 6).map((tx) => {
                            const wallet = walletMap.get(tx.walletId);
                            const toWallet = tx.toWalletId
                              ? walletMap.get(tx.toWalletId)
                              : undefined;
                            const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                            const curr = wallet?.currency ?? 'RUB';

                            return (
                              <div
                                key={tx.id}
                                className="py-3 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-[#0F172A] truncate">
                                    {tx.type === 'transfer'
                                      ? `Перевод: ${wallet?.name ?? 'Счёт'} -> ${toWallet?.name ?? 'Счёт'}`
                                      : cat?.name ?? 'Без категории'}
                                  </div>
                                  <div className="text-xs text-[#64748B] truncate mt-0.5">
                                    {formatDateRu(tx.date)} · {wallet?.name ?? 'Удалённый счёт'}
                                    {tx.note ? ` · ${tx.note}` : ''}
                                  </div>
                                </div>
                                <div
                                  className={`text-sm font-semibold font-mono-num shrink-0 ${
                                    tx.type === 'income'
                                      ? 'text-[#0F5C4D]'
                                      : tx.type === 'expense'
                                        ? 'text-[#B54B3C]'
                                        : 'text-[#334155]'
                                  }`}
                                >
                                  {tx.type === 'income'
                                    ? '+'
                                    : tx.type === 'expense'
                                      ? '-'
                                      : ''}
                                  {formatMoney(tx.amount, curr)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              )}

              {/* TRANSACTIONS LEDGER TAB */}
              {activeTab === 'transactions' && (
                <div className="space-y-4">
                  {/* Filter Toolbar */}
                  <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Поиск по комментарию, категории или кошельку"
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
                        />
                      </div>

                      <div className="inline-flex items-center p-0.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-md">
                        {(
                          [
                            { id: 'all', label: 'Все' },
                            { id: 'expense', label: 'Расходы' },
                            { id: 'income', label: 'Доходы' },
                            { id: 'transfer', label: 'Переводы' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFilterType(tab.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap ${
                              filterType === tab.id
                                ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={filterWalletId}
                        onChange={(e) => setFilterWalletId(e.target.value)}
                        aria-label="Фильтр по кошельку"
                        className="px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
                      >
                        <option value="all">Все кошельки</option>
                        {store.wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={filterCategoryId}
                        onChange={(e) => setFilterCategoryId(e.target.value)}
                        aria-label="Фильтр по категории"
                        className="px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
                      >
                        <option value="all">Все категории</option>
                        {store.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.type === 'income' ? 'доход' : 'расход'})
                          </option>
                        ))}
                      </select>

                      <select
                        value={filterMonth}
                        onChange={(e) => setFilterMonth(e.target.value)}
                        aria-label="Фильтр по месяцу"
                        className="px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
                      >
                        <option value="all">Весь период</option>
                        {availableMonths.map((m) => (
                          <option key={m} value={m}>
                            {getMonthLabelRu(m)}
                          </option>
                        ))}
                      </select>

                      <div className="ml-auto flex items-center gap-2 text-xs text-[#64748B]">
                        <span className="font-mono-num">
                          Найдено записей: {filteredTransactions.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Transactions Data Table */}
                  <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                    {filteredTransactions.length === 0 ? (
                      <div className="py-14 px-4 text-center">
                        <p className="text-sm text-[#475569]">
                          Операций по заданным условиям не найдено.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setFilterType('all');
                            setFilterWalletId('all');
                            setFilterCategoryId('all');
                            setFilterMonth('all');
                          }}
                          className="mt-3 px-3.5 py-1.5 text-xs font-medium text-[#0F5C4D] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md transition-colors duration-150"
                        >
                          Сбросить фильтры
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                              <th className="py-3 px-4 whitespace-nowrap">Дата</th>
                              <th className="py-3 px-4 whitespace-nowrap">Тип</th>
                              <th className="py-3 px-4 whitespace-nowrap">Категория / Счёт</th>
                              <th className="py-3 px-4 whitespace-nowrap">Кошелёк</th>
                              <th className="py-3 px-4">Комментарий</th>
                              <th className="py-3 px-4 text-right whitespace-nowrap">Сумма</th>
                              <th className="py-3 px-4 text-right whitespace-nowrap">Действия</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] text-sm">
                            {filteredTransactions.map((tx) => {
                              const wallet = walletMap.get(tx.walletId);
                              const toWallet = tx.toWalletId
                                ? walletMap.get(tx.toWalletId)
                                : undefined;
                              const cat = tx.categoryId
                                ? categoryMap.get(tx.categoryId)
                                : undefined;
                              const curr = wallet?.currency ?? 'RUB';

                              return (
                                <tr
                                  key={tx.id}
                                  className="hover:bg-[#F8FAFC] transition-colors duration-150"
                                >
                                  <td className="py-2.5 px-4 font-mono-num text-xs text-[#475569] whitespace-nowrap">
                                    {formatDateRu(tx.date)}
                                  </td>
                                  <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                                    {tx.type === 'income' ? (
                                      <span className="text-[#0F5C4D] font-medium">Доход</span>
                                    ) : tx.type === 'expense' ? (
                                      <span className="text-[#B54B3C] font-medium">Расход</span>
                                    ) : (
                                      <span className="text-[#235789] font-medium">Перевод</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                                    {tx.type === 'transfer'
                                      ? `На счёт «${toWallet?.name ?? 'Удалён'}»`
                                      : cat?.name ?? 'Без категории'}
                                  </td>
                                  <td className="py-2.5 px-4 text-[#475569] whitespace-nowrap">
                                    {wallet?.name ?? 'Удалённый счёт'}
                                  </td>
                                  <td className="py-2.5 px-4 text-[#475569] max-w-[260px] truncate">
                                    {tx.note || 'Без комментария'}
                                  </td>
                                  <td
                                    className={`py-2.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                                      tx.type === 'income'
                                        ? 'text-[#0F5C4D]'
                                        : tx.type === 'expense'
                                          ? 'text-[#B54B3C]'
                                          : 'text-[#0F172A]'
                                    }`}
                                  >
                                    {tx.type === 'income'
                                      ? '+'
                                      : tx.type === 'expense'
                                        ? '-'
                                        : ''}
                                    {formatMoney(tx.amount, curr)}
                                  </td>
                                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingTx(tx);
                                          setTxModalOpen(true);
                                        }}
                                        aria-label="Редактировать операцию"
                                        className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0] rounded transition-colors duration-150"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => store.deleteTransaction(tx.id)}
                                        aria-label="Удалить операцию"
                                        className="p-1.5 text-[#64748B] hover:text-[#B54B3C] hover:bg-[#FAEEEC] rounded transition-colors duration-150"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* WALLETS TAB */}
              {activeTab === 'wallets' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-[#475569]">
                        Совокупный остаток в рублевом эквиваленте:{' '}
                        <span className="font-mono-num font-semibold text-[#0F172A]">
                          {formatMoney(Math.round(totalBalanceRub), 'RUB')}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWallet(null);
                        setWalletModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      Добавить кошелёк
                    </button>
                  </div>

                  {store.wallets.length === 0 ? (
                    <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center">
                      <p className="text-sm text-[#64748B]">
                        У вас пока нет ни одного кошелька. Добавьте первый счёт для учёта операций.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {store.wallets.map((wallet) => {
                        const bal =
                          store.walletBalances.get(wallet.id) ?? wallet.initialBalance;
                        const token = PALETTE_TOKENS[wallet.color] ?? PALETTE_TOKENS.forest;
                        const txCount = store.transactions.filter(
                          (t) => t.walletId === wallet.id || t.toWalletId === wallet.id
                        ).length;

                        return (
                          <div
                            key={wallet.id}
                            className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                                    style={{ backgroundColor: token.hex }}
                                  />
                                  <h3 className="text-base font-semibold text-[#0F172A] truncate">
                                    {wallet.name}
                                  </h3>
                                </div>
                                <p className="mt-1 text-xs text-[#64748B]">
                                  {WALLET_TYPE_LABELS[wallet.type]} · {wallet.currency}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingWallet(wallet);
                                    setWalletModalOpen(true);
                                  }}
                                  aria-label="Редактировать кошелёк"
                                  className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded transition-colors duration-150"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => store.deleteWallet(wallet.id)}
                                  aria-label="Удалить кошелёк"
                                  className="p-1.5 text-[#64748B] hover:text-[#B54B3C] hover:bg-[#FAEEEC] rounded transition-colors duration-150"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div>
                              <div className="text-2xl font-semibold font-mono-num text-[#0F172A]">
                                {formatMoney(bal, wallet.currency)}
                              </div>
                              <div className="mt-1.5 flex items-center justify-between text-xs text-[#64748B]">
                                <span className="font-mono-num">
                                  Старт: {formatMoney(wallet.initialBalance, wallet.currency)}
                                </span>
                                <span className="font-mono-num">Операций: {txCount}</span>
                              </div>
                            </div>

                            <div className="pt-3 border-t border-[#E2E8F0] flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setFilterWalletId(wallet.id);
                                  setActiveTab('transactions');
                                }}
                                className="flex-1 py-1.5 px-3 text-xs font-medium text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
                              >
                                История операций
                              </button>
                              {store.wallets.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = store.wallets.find(
                                      (w) => w.id !== wallet.id
                                    );
                                    setEditingTx({
                                      id: '',
                                      ownerId: wallet.ownerId,
                                      type: 'transfer',
                                      amount: 0,
                                      walletId: wallet.id,
                                      toWalletId: target?.id ?? '',
                                      categoryId: '',
                                      date: new Date().toISOString().slice(0, 10),
                                      note: '',
                                    });
                                    setTxModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 py-1.5 px-3 text-xs font-medium text-[#0F5C4D] bg-[#ECF5F2] hover:bg-[#DCEEE8] rounded-md transition-colors duration-150"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" />
                                  Перевести
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* CATEGORIES & BUDGETS TAB */}
              {activeTab === 'budgets' && (
                <div className="space-y-6">
                  {/* Budgets section */}
                  <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                      <div>
                        <h2 className="text-base font-semibold text-[#0F172A]">
                          Контроль месячных бюджетов
                        </h2>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Сравнение фактических расходов с установленным лимитом за выбранный месяц
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={selectedMonth}
                          onChange={(e) => setSelectedMonth(e.target.value)}
                          aria-label="Месяц для расчёта бюджетов"
                          className="px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#0F5C4D]"
                        >
                          {availableMonths.map((m) => (
                            <option key={m} value={m}>
                              {getMonthLabelRu(m)}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudget(null);
                            setBudgetModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Задать бюджет
                        </button>
                      </div>
                    </div>

                    {store.budgets.length === 0 ? (
                      <div className="py-10 text-center text-sm text-[#64748B]">
                        Лимиты ещё не установлены. Нажмите «Задать бюджет», чтобы контролировать расходы по категориям.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E2E8F0]">
                        {store.budgets.map((budget) => {
                          const cat = categoryMap.get(budget.categoryId);
                          const spent = Math.round(
                            monthSpendingByCategory.get(budget.categoryId) ?? 0
                          );
                          const remaining = budget.limitAmount - spent;
                          const pct = Math.round((spent / budget.limitAmount) * 100);
                          const barWidth = Math.min(100, pct);

                          const status =
                            pct > 100
                              ? { label: 'Превышен', color: '#B54B3C' }
                              : pct >= 80
                                ? { label: 'Порог 80%', color: '#A16207' }
                                : { label: 'В норме', color: '#0F5C4D' };

                          return (
                            <div
                              key={budget.id}
                              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-[#0F172A]">
                                      {cat?.name ?? 'Категория удалена'}
                                    </span>
                                    <span
                                      className="text-xs font-medium"
                                      style={{ color: status.color }}
                                    >
                                      · {status.label} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="text-xs font-mono-num text-[#334155]">
                                    Потрачено {formatMoney(spent, 'RUB')} из{' '}
                                    {formatMoney(budget.limitAmount, 'RUB')}
                                  </div>
                                </div>

                                <div className="h-2 bg-[#F1F5F9] rounded-xs overflow-hidden">
                                  <div
                                    className="h-full rounded-xs transition-all duration-200"
                                    style={{
                                      width: `${barWidth}%`,
                                      backgroundColor: status.color,
                                    }}
                                  />
                                </div>

                                <div className="text-xs text-[#64748B] font-mono-num">
                                  {remaining >= 0
                                    ? `Остаток: ${formatMoney(remaining, 'RUB')}`
                                    : `Перерасход: ${formatMoney(Math.abs(remaining), 'RUB')}`}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBudget(budget);
                                    setBudgetModalOpen(true);
                                  }}
                                  aria-label="Редактировать бюджет"
                                  className="p-2 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded transition-colors duration-150"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => store.deleteBudget(budget.id)}
                                  aria-label="Удалить бюджет"
                                  className="p-2 text-[#64748B] hover:text-[#B54B3C] hover:bg-[#FAEEEC] rounded transition-colors duration-150"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Categories Management */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Expense categories */}
                    <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
                        <h2 className="text-base font-semibold text-[#0F172A]">
                          Категории расходов
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(null);
                            setCatModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F5C4D] bg-[#ECF5F2] hover:bg-[#DCEEE8] rounded-md transition-colors duration-150"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Добавить
                        </button>
                      </div>

                      {expenseCategories.length === 0 ? (
                        <p className="py-8 text-center text-sm text-[#64748B]">
                          Категории расходов отсутствуют.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0]">
                          {expenseCategories.map((cat) => {
                            const token = PALETTE_TOKENS[cat.color] ?? PALETTE_TOKENS.forest;
                            return (
                              <div
                                key={cat.id}
                                className="py-3 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-3 h-3 rounded-xs shrink-0"
                                    style={{ backgroundColor: token.hex }}
                                  />
                                  <span className="text-sm font-medium text-[#0F172A] truncate">
                                    {cat.name}
                                  </span>
                                  <span className="text-xs text-[#64748B] font-mono-num">
                                    · {txCountByCategory.get(cat.id) ?? 0} опер.
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCat(cat);
                                      setCatModalOpen(true);
                                    }}
                                    aria-label="Редактировать категорию"
                                    className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded transition-colors duration-150"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => store.deleteCategory(cat.id)}
                                    aria-label="Удалить категорию"
                                    className="p-1.5 text-[#64748B] hover:text-[#B54B3C] hover:bg-[#FAEEEC] rounded transition-colors duration-150"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Income categories */}
                    <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
                        <h2 className="text-base font-semibold text-[#0F172A]">
                          Категории доходов
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat({
                              id: '',
                              ownerId: '',
                              name: '',
                              type: 'income',
                              color: 'forest',
                            });
                            setCatModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F5C4D] bg-[#ECF5F2] hover:bg-[#DCEEE8] rounded-md transition-colors duration-150"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Добавить
                        </button>
                      </div>

                      {incomeCategories.length === 0 ? (
                        <p className="py-8 text-center text-sm text-[#64748B]">
                          Категории доходов отсутствуют.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0]">
                          {incomeCategories.map((cat) => {
                            const token = PALETTE_TOKENS[cat.color] ?? PALETTE_TOKENS.forest;
                            return (
                              <div
                                key={cat.id}
                                className="py-3 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-3 h-3 rounded-xs shrink-0"
                                    style={{ backgroundColor: token.hex }}
                                  />
                                  <span className="text-sm font-medium text-[#0F172A] truncate">
                                    {cat.name}
                                  </span>
                                  <span className="text-xs text-[#64748B] font-mono-num">
                                    · {txCountByCategory.get(cat.id) ?? 0} опер.
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCat(cat);
                                      setCatModalOpen(true);
                                    }}
                                    aria-label="Редактировать категорию"
                                    className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded transition-colors duration-150"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => store.deleteCategory(cat.id)}
                                    aria-label="Удалить категорию"
                                    className="p-1.5 text-[#64748B] hover:text-[#B54B3C] hover:bg-[#FAEEEC] rounded transition-colors duration-150"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {txModalOpen && (
        <TransactionModal
          initial={editingTx && editingTx.id ? editingTx : editingTx ? { ...editingTx, id: '' } : null}
          wallets={store.wallets}
          categories={store.categories}
          onSave={async (payload, existingId) => {
            await store.saveTransaction(payload, existingId || undefined);
          }}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
          }}
        />
      )}

      {walletModalOpen && (
        <WalletModal
          initial={editingWallet}
          onSave={store.saveWallet}
          onClose={() => {
            setWalletModalOpen(false);
            setEditingWallet(null);
          }}
        />
      )}

      {catModalOpen && (
        <CategoryModal
          initial={editingCat && editingCat.id ? editingCat : null}
          defaultType={editingCat?.type ?? 'expense'}
          onSave={store.saveCategory}
          onClose={() => {
            setCatModalOpen(false);
            setEditingCat(null);
          }}
        />
      )}

      {budgetModalOpen && (
        <BudgetModal
          initial={editingBudget}
          expenseCategories={expenseCategories}
          onSave={store.saveBudget}
          onClose={() => {
            setBudgetModalOpen(false);
            setEditingBudget(null);
          }}
        />
      )}

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceWorkspace />
    </ErrorBoundary>
  );
}
