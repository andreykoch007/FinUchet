import { Budget, Category, Transaction, Wallet } from '../types/finance';

function daysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthDayIso(monthsAgo: number, day: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(day, 28));
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${d}`;
}

export function createStarterDataset(ownerId: string): {
  wallets: Wallet[];
  categories: Category[];
  budgets: Budget[];
  transactions: Transaction[];
} {
  const wallets: Wallet[] = [
    {
      id: 'w_main_card',
      ownerId,
      name: 'Основная карта',
      type: 'card',
      currency: 'RUB',
      initialBalance: 85000,
      color: 'forest',
    },
    {
      id: 'w_cash',
      ownerId,
      name: 'Наличные',
      type: 'cash',
      currency: 'RUB',
      initialBalance: 16500,
      color: 'ochre',
    },
    {
      id: 'w_savings',
      ownerId,
      name: 'Накопительный счёт',
      type: 'savings',
      currency: 'RUB',
      initialBalance: 320000,
      color: 'cobalt',
    },
    {
      id: 'w_reserve_usd',
      ownerId,
      name: 'Валютный резерв',
      type: 'investment',
      currency: 'USD',
      initialBalance: 1250,
      color: 'plum',
    },
  ];

  const categories: Category[] = [
    { id: 'c_groceries', ownerId, name: 'Продукты', type: 'expense', color: 'forest' },
    { id: 'c_housing', ownerId, name: 'Жильё и ЖКУ', type: 'expense', color: 'cobalt' },
    { id: 'c_transport', ownerId, name: 'Транспорт', type: 'expense', color: 'ochre' },
    { id: 'c_dining', ownerId, name: 'Кафе и досуг', type: 'expense', color: 'terracotta' },
    { id: 'c_health', ownerId, name: 'Здоровье и сервис', type: 'expense', color: 'plum' },
    { id: 'c_salary', ownerId, name: 'Зарплата', type: 'income', color: 'forest' },
    { id: 'c_freelance', ownerId, name: 'Проектная работа', type: 'income', color: 'cobalt' },
    { id: 'c_interest', ownerId, name: 'Проценты по счёту', type: 'income', color: 'ochre' },
  ];

  const budgets: Budget[] = [
    { id: 'b_groceries', ownerId, categoryId: 'c_groceries', limitAmount: 32000, period: 'monthly' },
    { id: 'b_housing', ownerId, categoryId: 'c_housing', limitAmount: 45000, period: 'monthly' },
    { id: 'b_transport', ownerId, categoryId: 'c_transport', limitAmount: 9500, period: 'monthly' },
    { id: 'b_dining', ownerId, categoryId: 'c_dining', limitAmount: 14000, period: 'monthly' },
    { id: 'b_health', ownerId, categoryId: 'c_health', limitAmount: 12000, period: 'monthly' },
  ];

  const transactions: Transaction[] = [
    // Current month
    {
      id: 't_1',
      ownerId,
      type: 'income',
      amount: 145000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_salary',
      date: monthDayIso(0, 5),
      note: 'Основной аванс и оклад',
    },
    {
      id: 't_2',
      ownerId,
      type: 'expense',
      amount: 42000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_housing',
      date: monthDayIso(0, 6),
      note: 'Аренда квартиры и коммунальные услуги',
    },
    {
      id: 't_3',
      ownerId,
      type: 'transfer',
      amount: 30000,
      walletId: 'w_main_card',
      toWalletId: 'w_savings',
      categoryId: '',
      date: monthDayIso(0, 7),
      note: 'Ежемесячное пополнение резерва',
    },
    {
      id: 't_4',
      ownerId,
      type: 'expense',
      amount: 11400,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_groceries',
      date: daysAgoIso(4),
      note: 'Закупка продуктов на неделю',
    },
    {
      id: 't_5',
      ownerId,
      type: 'expense',
      amount: 4850,
      walletId: 'w_cash',
      toWalletId: '',
      categoryId: 'c_groceries',
      date: daysAgoIso(2),
      note: 'Фермерский рынок и овощи',
    },
    {
      id: 't_6',
      ownerId,
      type: 'expense',
      amount: 6400,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_transport',
      date: daysAgoIso(3),
      note: 'Топливо и проездной билет',
    },
    {
      id: 't_7',
      ownerId,
      type: 'expense',
      amount: 8900,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_dining',
      date: daysAgoIso(1),
      note: 'Ужин и билеты в театр',
    },
    {
      id: 't_8',
      ownerId,
      type: 'income',
      amount: 28000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_freelance',
      date: daysAgoIso(5),
      note: 'Консультация по аналитике данных',
    },
    {
      id: 't_9',
      ownerId,
      type: 'expense',
      amount: 5400,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_health',
      date: daysAgoIso(6),
      note: 'Аптека и лабораторные анализы',
    },
    // Previous month (1 month ago)
    {
      id: 't_10',
      ownerId,
      type: 'income',
      amount: 145000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_salary',
      date: monthDayIso(1, 5),
      note: 'Зарплата за прошлый месяц',
    },
    {
      id: 't_11',
      ownerId,
      type: 'income',
      amount: 4600,
      walletId: 'w_savings',
      toWalletId: '',
      categoryId: 'c_interest',
      date: monthDayIso(1, 28),
      note: 'Капитализация процентов по счёту',
    },
    {
      id: 't_12',
      ownerId,
      type: 'expense',
      amount: 42500,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_housing',
      date: monthDayIso(1, 7),
      note: 'Оплата жилья и интернета',
    },
    {
      id: 't_13',
      ownerId,
      type: 'expense',
      amount: 28400,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_groceries',
      date: monthDayIso(1, 14),
      note: 'Продукты и бытовые товары',
    },
    {
      id: 't_14',
      ownerId,
      type: 'expense',
      amount: 7800,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_transport',
      date: monthDayIso(1, 19),
      note: 'Заправка и обслуживание авто',
    },
    {
      id: 't_15',
      ownerId,
      type: 'expense',
      amount: 16200,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_dining',
      date: monthDayIso(1, 22),
      note: 'Кафе и встречи с друзьями',
    },
    // 2 months ago
    {
      id: 't_16',
      ownerId,
      type: 'income',
      amount: 142000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_salary',
      date: monthDayIso(2, 5),
      note: 'Оклад',
    },
    {
      id: 't_17',
      ownerId,
      type: 'income',
      amount: 35000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_freelance',
      date: monthDayIso(2, 18),
      note: 'Аудит финансовой модели',
    },
    {
      id: 't_18',
      ownerId,
      type: 'expense',
      amount: 41800,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_housing',
      date: monthDayIso(2, 6),
      note: 'Аренда и счётчики',
    },
    {
      id: 't_19',
      ownerId,
      type: 'expense',
      amount: 26900,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_groceries',
      date: monthDayIso(2, 16),
      note: 'Супермаркеты за месяц',
    },
    {
      id: 't_20',
      ownerId,
      type: 'expense',
      amount: 9200,
      walletId: 'w_cash',
      toWalletId: '',
      categoryId: 'c_health',
      date: monthDayIso(2, 24),
      note: 'Стоматология и профилактика',
    },
    // 3 months ago
    {
      id: 't_21',
      ownerId,
      type: 'income',
      amount: 142000,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_salary',
      date: monthDayIso(3, 5),
      note: 'Оклад',
    },
    {
      id: 't_22',
      ownerId,
      type: 'expense',
      amount: 41500,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_housing',
      date: monthDayIso(3, 7),
      note: 'Аренда и ЖКУ',
    },
    {
      id: 't_23',
      ownerId,
      type: 'expense',
      amount: 29100,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_groceries',
      date: monthDayIso(3, 15),
      note: 'Продукты',
    },
    {
      id: 't_24',
      ownerId,
      type: 'expense',
      amount: 11200,
      walletId: 'w_main_card',
      toWalletId: '',
      categoryId: 'c_dining',
      date: monthDayIso(3, 21),
      note: 'Рестораны и кино',
    },
  ];

  return { wallets, categories, budgets, transactions };
}
