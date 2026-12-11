import type {
  CustomerInsight,
  CustomerRecord,
  OrderRecord,
  ProductCategory,
  ReorderHealth,
} from '../types/business';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatLiters(liters: number): string {
  if (liters >= 1000) {
    return `${(liters / 1000).toFixed(1)}k L`;
  }
  return `${Number.isInteger(liters) ? liters : liters.toFixed(1)} L`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateDaysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysBetween(earlierISO: string, laterISO: string): number {
  const a = new Date(`${earlierISO}T00:00:00Z`).getTime();
  const b = new Date(`${laterISO}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function addDaysISO(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeCustomerInsights(
  customers: CustomerRecord[],
  orders: OrderRecord[],
): CustomerInsight[] {
  const todayISO = getTodayISO();
  const ordersByCustomer = new Map<string, OrderRecord[]>();

  for (const order of orders) {
    if (order.deliveryStatus === 'Cancelled') continue;
    const list = ordersByCustomer.get(order.customerId) ?? [];
    list.push(order);
    ordersByCustomer.set(order.customerId, list);
  }

  return customers.map((customer) => {
    const custOrders = ordersByCustomer.get(customer.id) ?? [];
    const orderCount = custOrders.length;
    const lifetimeSpend = custOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalLiters = custOrders.reduce((sum, o) => sum + o.litersTotal, 0);
    const pendingBalance = custOrders.reduce((sum, o) => {
      if (o.paymentStatus === 'Pending') return sum + o.totalAmount;
      if (o.paymentStatus === 'Partial') return sum + Math.round(o.totalAmount * 0.5);
      return sum;
    }, 0);

    const sortedDates = custOrders
      .map((o) => o.orderDate)
      .sort((a, b) => b.localeCompare(a));
    const lastOrderDate = sortedDates[0] ?? null;
    const daysSinceLastOrder = lastOrderDate ? Math.max(0, daysBetween(lastOrderDate, todayISO)) : null;
    const nextExpectedDate = lastOrderDate
      ? addDaysISO(lastOrderDate, customer.reorderCycleDays)
      : null;
    const daysUntilReorder =
      daysSinceLastOrder !== null ? customer.reorderCycleDays - daysSinceLastOrder : null;

    let reorderHealth: ReorderHealth = 'No Orders';
    if (daysUntilReorder !== null) {
      if (daysUntilReorder < 0) {
        reorderHealth = 'Overdue';
      } else if (daysUntilReorder <= 7) {
        reorderHealth = 'Due Soon';
      } else {
        reorderHealth = 'Healthy';
      }
    }

    const categoryTotals = new Map<ProductCategory, number>();
    for (const o of custOrders) {
      categoryTotals.set(o.category, (categoryTotals.get(o.category) ?? 0) + o.totalAmount);
    }
    let topCategory: ProductCategory | null = null;
    let maxCatRevenue = -1;
    for (const [cat, rev] of categoryTotals.entries()) {
      if (rev > maxCatRevenue) {
        maxCatRevenue = rev;
        topCategory = cat;
      }
    }

    return {
      customer,
      orderCount,
      lifetimeSpend,
      averageOrderValue: orderCount > 0 ? Math.round(lifetimeSpend / orderCount) : 0,
      totalLiters,
      pendingBalance,
      lastOrderDate,
      daysSinceLastOrder,
      nextExpectedDate,
      daysUntilReorder,
      reorderHealth,
      topCategory,
    };
  });
}

export interface MonthlyChartPoint {
  monthKey: string;
  label: string;
  phenylRevenue: number;
  toiletCleanerRevenue: number;
  floorCleanerRevenue: number;
  totalRevenue: number;
  totalLiters: number;
}

export function computeMonthlySeries(orders: OrderRecord[]): MonthlyChartPoint[] {
  const validOrders = orders.filter((o) => o.deliveryStatus !== 'Cancelled');
  const map = new Map<string, MonthlyChartPoint>();

  // Ensure last 4 months always appear for clean chart continuity
  const now = new Date();
  for (let i = 3; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    map.set(key, {
      monthKey: key,
      label,
      phenylRevenue: 0,
      toiletCleanerRevenue: 0,
      floorCleanerRevenue: 0,
      totalRevenue: 0,
      totalLiters: 0,
    });
  }

  for (const order of validOrders) {
    const key = order.orderDate.slice(0, 7);
    if (!map.has(key)) {
      const [y, m] = key.split('-').map(Number);
      const d = new Date(y, (m || 1) - 1, 1);
      map.set(key, {
        monthKey: key,
        label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        phenylRevenue: 0,
        toiletCleanerRevenue: 0,
        floorCleanerRevenue: 0,
        totalRevenue: 0,
        totalLiters: 0,
      });
    }
    const entry = map.get(key)!;
    if (order.category === 'White Phenyl' || order.category === 'Black Phenyl') {
      entry.phenylRevenue += order.totalAmount;
    } else if (order.category === 'Toilet Cleaner') {
      entry.toiletCleanerRevenue += order.totalAmount;
    } else {
      entry.floorCleanerRevenue += order.totalAmount;
    }
    entry.totalRevenue += order.totalAmount;
    entry.totalLiters += order.litersTotal;
  }

  return Array.from(map.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

export interface SegmentChartPoint {
  segment: string;
  revenue: number;
  liters: number;
  orders: number;
}

export function computeSegmentSeries(orders: OrderRecord[]): SegmentChartPoint[] {
  const validOrders = orders.filter((o) => o.deliveryStatus !== 'Cancelled');
  const map = new Map<string, SegmentChartPoint>();

  for (const order of validOrders) {
    const existing = map.get(order.customerSegment) ?? {
      segment: order.customerSegment,
      revenue: 0,
      liters: 0,
      orders: 0,
    };
    existing.revenue += order.totalAmount;
    existing.liters += order.litersTotal;
    existing.orders += 1;
    map.set(order.customerSegment, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
}

export function computeCategoryBreakdown(orders: OrderRecord[]) {
  const validOrders = orders.filter((o) => o.deliveryStatus !== 'Cancelled');
  const total = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const categories: ProductCategory[] = [
    'White Phenyl',
    'Toilet Cleaner',
    'Black Phenyl',
    'Floor Cleaner',
  ];

  return categories.map((cat) => {
    const catOrders = validOrders.filter((o) => o.category === cat);
    const revenue = catOrders.reduce((s, o) => s + o.totalAmount, 0);
    const liters = catOrders.reduce((s, o) => s + o.litersTotal, 0);
    const share = total > 0 ? Math.round((revenue / total) * 100) : 0;
    return {
      category: cat,
      revenue,
      liters,
      orders: catOrders.length,
      share,
    };
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
): void {
  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.setAttribute('download', filename);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
