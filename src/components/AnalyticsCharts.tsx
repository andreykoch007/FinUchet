import { useMemo, useState } from 'react';
import {
  Category,
  CurrencyCode,
  PALETTE_TOKENS,
  Transaction,
  Wallet,
  formatMoney,
  getMonthKey,
  getMonthLabelRu,
  toBaseCurrency,
} from '../types/finance';

interface AnalyticsChartsProps {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  baseCurrency?: CurrencyCode;
}

export function AnalyticsCharts({
  transactions,
  wallets,
  categories,
  baseCurrency = 'RUB',
}: AnalyticsChartsProps) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense');
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [hoveredBalanceIdx, setHoveredBalanceIdx] = useState<number | null>(null);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // 1. Monthly Income vs Expense data
  const monthlySeries = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();

    for (const tx of transactions) {
      if (tx.type === 'transfer') continue;
      const monthKey = getMonthKey(tx.date);
      const wallet = walletMap.get(tx.walletId);
      const amountBase = toBaseCurrency(tx.amount, wallet?.currency ?? 'RUB', baseCurrency);

      const entry = map.get(monthKey) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') entry.income += amountBase;
      if (tx.type === 'expense') entry.expense += amountBase;
      map.set(monthKey, entry);
    }

    const keys = Array.from(map.keys()).sort();
    // Show up to last 6 months present
    const sliced = keys.slice(-6);
    return sliced.map((key) => {
      const val = map.get(key) ?? { income: 0, expense: 0 };
      return {
        key,
        label: getMonthLabelRu(key),
        income: Math.round(val.income),
        expense: Math.round(val.expense),
        net: Math.round(val.income - val.expense),
      };
    });
  }, [transactions, walletMap, baseCurrency]);

  const maxMonthlyVal = useMemo(() => {
    let max = 10000;
    for (const m of monthlySeries) {
      if (m.income > max) max = m.income;
      if (m.expense > max) max = m.expense;
    }
    return Math.ceil(max * 1.15);
  }, [monthlySeries]);

  // 2. Category Breakdown data
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;

    for (const tx of transactions) {
      if (tx.type !== breakdownType) continue;
      const wallet = walletMap.get(tx.walletId);
      const amountBase = toBaseCurrency(tx.amount, wallet?.currency ?? 'RUB', baseCurrency);
      const catId = tx.categoryId || 'uncategorized';
      totals.set(catId, (totals.get(catId) ?? 0) + amountBase);
      grandTotal += amountBase;
    }

    const items = Array.from(totals.entries())
      .map(([catId, amount]) => {
        const cat = categoryMap.get(catId);
        const colorKey = cat?.color ?? 'cobalt';
        return {
          id: catId,
          name: cat?.name ?? 'Без категории',
          amount: Math.round(amount),
          share: grandTotal > 0 ? (amount / grandTotal) * 100 : 0,
          hex: PALETTE_TOKENS[colorKey].hex,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return { items, grandTotal: Math.round(grandTotal) };
  }, [transactions, breakdownType, walletMap, categoryMap, baseCurrency]);

  // 3. Cumulative Net Worth Trend over monthly points
  const balanceTrend = useMemo(() => {
    const totalInitial = wallets.reduce(
      (sum, w) => sum + toBaseCurrency(w.initialBalance, w.currency, baseCurrency),
      0
    );

    if (monthlySeries.length === 0) {
      return [{ label: 'Текущий остаток', balance: Math.round(totalInitial) }];
    }

    // Sum transactions before the first visible month to get accurate starting point
    const firstMonthKey = monthlySeries[0].key;
    let running = totalInitial;

    for (const tx of transactions) {
      if (tx.type === 'transfer') continue;
      if (getMonthKey(tx.date) < firstMonthKey) {
        const wallet = walletMap.get(tx.walletId);
        const amt = toBaseCurrency(tx.amount, wallet?.currency ?? 'RUB', baseCurrency);
        running += tx.type === 'income' ? amt : -amt;
      }
    }

    const points: { label: string; balance: number }[] = [];
    for (const m of monthlySeries) {
      running += m.income - m.expense;
      points.push({
        label: m.label,
        balance: Math.round(running),
      });
    }
    return points;
  }, [wallets, monthlySeries, transactions, walletMap, baseCurrency]);

  const activeMonth =
    hoveredMonthIdx !== null && monthlySeries[hoveredMonthIdx]
      ? monthlySeries[hoveredMonthIdx]
      : monthlySeries[monthlySeries.length - 1] ?? null;

  const activeBalancePoint =
    hoveredBalanceIdx !== null && balanceTrend[hoveredBalanceIdx]
      ? balanceTrend[hoveredBalanceIdx]
      : balanceTrend[balanceTrend.length - 1] ?? null;

  // Donut geometry
  const donutRadius = 62;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let cumulativeOffset = 0;

  // Line chart geometry
  const lineW = 540;
  const lineH = 150;
  const linePadX = 20;
  const linePadY = 18;
  const minBal = Math.min(...balanceTrend.map((p) => p.balance), 0);
  const maxBal = Math.max(...balanceTrend.map((p) => p.balance), 1000);
  const balSpan = Math.max(1, maxBal - minBal);

  const lineCoords = balanceTrend.map((pt, idx) => {
    const x =
      balanceTrend.length === 1
        ? lineW / 2
        : linePadX + (idx / (balanceTrend.length - 1)) * (lineW - linePadX * 2);
    const y = lineH - linePadY - ((pt.balance - minBal) / balSpan) * (lineH - linePadY * 2);
    return { x, y, ...pt };
  });

  const polylinePoints = lineCoords.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints =
    lineCoords.length > 1
      ? `${lineCoords[0].x},${lineH - linePadY} ${polylinePoints} ${lineCoords[lineCoords.length - 1].x},${lineH - linePadY}`
      : '';

  return (
    <div className="space-y-4">
      {/* Row 1: Income vs Expense Bar Chart + Category Breakdown Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Income vs Expense */}
        <section className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Динамика доходов и расходов
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Сводка по месяцам в пересчёте на {baseCurrency}
              </p>
            </div>

            {activeMonth && (
              <div className="flex flex-wrap items-center gap-4 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3 py-2">
                <span className="font-medium text-[#0F172A]">{activeMonth.label}</span>
                <span className="text-[#0F5C4D] font-mono-num">
                  Доходы: {formatMoney(activeMonth.income, baseCurrency)}
                </span>
                <span className="text-[#B54B3C] font-mono-num">
                  Расходы: {formatMoney(activeMonth.expense, baseCurrency)}
                </span>
                <span className="text-[#334155] font-mono-num">
                  Итог: {activeMonth.net >= 0 ? '+' : ''}
                  {formatMoney(activeMonth.net, baseCurrency)}
                </span>
              </div>
            )}
          </div>

          {monthlySeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#64748B]">
              Добавьте операции доходов или расходов для построения графика
            </div>
          ) : (
            <div className="mt-5">
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 640 220"
                  className="w-full h-56 min-w-[440px]"
                  role="img"
                  aria-label="График доходов и расходов по месяцам"
                >
                  {/* Horizontal gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 185 - ratio * 155;
                    const val = Math.round(maxMonthlyVal * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1={64}
                          y1={y}
                          x2={624}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeWidth={1}
                        />
                        <text
                          x={56}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-[#64748B] text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {val >= 1000 ? `${Math.round(val / 1000)}к` : val}
                        </text>
                      </g>
                    );
                  })}

                  {monthlySeries.map((m, idx) => {
                    const groupCount = monthlySeries.length;
                    const plotWidth = 540;
                    const slotWidth = plotWidth / groupCount;
                    const centerX = 74 + slotWidth * idx + slotWidth / 2;
                    const barW = Math.min(24, Math.max(12, slotWidth * 0.28));

                    const incomeH = (m.income / maxMonthlyVal) * 155;
                    const expenseH = (m.expense / maxMonthlyVal) * 155;
                    const isHovered = hoveredMonthIdx === idx;

                    return (
                      <g
                        key={m.key}
                        onMouseEnter={() => setHoveredMonthIdx(idx)}
                        onMouseLeave={() => setHoveredMonthIdx(null)}
                        className="cursor-pointer"
                      >
                        {isHovered && (
                          <rect
                            x={centerX - slotWidth * 0.42}
                            y={24}
                            width={slotWidth * 0.84}
                            height={165}
                            rx={4}
                            fill="#F1F5F9"
                          />
                        )}
                        <rect
                          x={centerX - barW - 2}
                          y={185 - incomeH}
                          width={barW}
                          height={Math.max(2, incomeH)}
                          rx={2}
                          fill="#0F5C4D"
                        />
                        <rect
                          x={centerX + 2}
                          y={185 - expenseH}
                          width={barW}
                          height={Math.max(2, expenseH)}
                          rx={2}
                          fill="#B54B3C"
                        />
                        <text
                          x={centerX}
                          y={205}
                          textAnchor="middle"
                          className={`text-[11px] ${isHovered ? 'fill-[#0F172A] font-semibold' : 'fill-[#64748B]'}`}
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="mt-2 flex items-center gap-5 text-xs text-[#475569]">
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#0F5C4D] inline-block" />
                  Доходы
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#B54B3C] inline-block" />
                  Расходы
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Category Breakdown */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">По категориям</h2>
            <div className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-md border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setBreakdownType('expense')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap ${
                  breakdownType === 'expense'
                    ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Расходы
              </button>
              <button
                type="button"
                onClick={() => setBreakdownType('income')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap ${
                  breakdownType === 'income'
                    ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Доходы
              </button>
            </div>
          </div>

          {categoryBreakdown.items.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex items-center justify-center text-sm text-[#64748B] text-center">
              Нет операций выбранного типа
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4 flex-1">
              <div className="flex items-center justify-center">
                <div className="relative w-40 h-40">
                  <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                    <circle
                      cx={80}
                      cy={80}
                      r={donutRadius}
                      fill="none"
                      stroke="#F1F5F9"
                      strokeWidth={18}
                    />
                    {categoryBreakdown.items.map((item) => {
                      const segLength = (item.share / 100) * donutCircumference;
                      const dashArray = `${Math.max(1, segLength - 2)} ${donutCircumference}`;
                      const dashOffset = -cumulativeOffset;
                      cumulativeOffset += segLength;
                      const isDimmed = hoveredCatId !== null && hoveredCatId !== item.id;

                      return (
                        <circle
                          key={item.id}
                          cx={80}
                          cy={80}
                          r={donutRadius}
                          fill="none"
                          stroke={item.hex}
                          strokeWidth={hoveredCatId === item.id ? 21 : 18}
                          strokeDasharray={dashArray}
                          strokeDashoffset={dashOffset}
                          opacity={isDimmed ? 0.35 : 1}
                          className="cursor-pointer transition-opacity duration-150"
                          onMouseEnter={() => setHoveredCatId(item.id)}
                          onMouseLeave={() => setHoveredCatId(null)}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                    <span className="text-[11px] text-[#64748B]">Всего</span>
                    <span className="text-xs font-semibold font-mono-num text-[#0F172A] mt-0.5">
                      {formatMoney(categoryBreakdown.grandTotal, baseCurrency, true)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                {categoryBreakdown.items.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    onMouseEnter={() => setHoveredCatId(item.id)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    className={`py-2 flex items-center justify-between gap-2 text-xs transition-colors duration-150 ${
                      hoveredCatId === item.id ? 'bg-[#F8FAFC]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span className="text-[#0F172A] truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono-num">
                      <span className="text-[#64748B]">{item.share.toFixed(0)}%</span>
                      <span className="font-medium text-[#0F172A]">
                        {formatMoney(item.amount, baseCurrency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Cumulative Net Worth Trend */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Изменение совокупного баланса
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Накопительный итог по всем кошелькам за наблюдаемый период
            </p>
          </div>
          {activeBalancePoint && (
            <div className="text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3 py-1.5 font-mono-num text-[#0F172A]">
              {activeBalancePoint.label}:{' '}
              <span className="font-semibold">
                {formatMoney(activeBalancePoint.balance, baseCurrency)}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineW} ${lineH}`}
            className="w-full h-36 min-w-[420px]"
            role="img"
            aria-label="График совокупного баланса"
          >
            <line
              x1={linePadX}
              y1={lineH - linePadY}
              x2={lineW - linePadX}
              y2={lineH - linePadY}
              stroke="#E2E8F0"
              strokeWidth={1}
            />
            {areaPoints && <polygon points={areaPoints} fill="#0F5C4D" fillOpacity={0.08} />}
            {lineCoords.length > 1 && (
              <polyline
                fill="none"
                stroke="#0F5C4D"
                strokeWidth={2}
                points={polylinePoints}
              />
            )}
            {lineCoords.map((pt, idx) => {
              const isActive = hoveredBalanceIdx === idx;
              return (
                <g
                  key={pt.label + idx}
                  onMouseEnter={() => setHoveredBalanceIdx(idx)}
                  onMouseLeave={() => setHoveredBalanceIdx(null)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 5 : 3.5}
                    fill="#FFFFFF"
                    stroke="#0F5C4D"
                    strokeWidth={2}
                  />
                  <text
                    x={pt.x}
                    y={lineH - 3}
                    textAnchor="middle"
                    className={`text-[10px] ${isActive ? 'fill-[#0F172A] font-semibold' : 'fill-[#64748B]'}`}
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>
    </div>
  );
}
