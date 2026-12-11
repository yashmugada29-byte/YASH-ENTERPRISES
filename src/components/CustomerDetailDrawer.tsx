import { Edit3, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { formatINR, formatLiters } from '../lib/analytics';
import type { CustomerInsight, OrderRecord } from '../types/business';

interface CustomerDetailDrawerProps {
  insight: CustomerInsight | null;
  orders: OrderRecord[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRecordOrder: () => void;
}

function buildCustomerWhatsAppUrl(phone: string, businessName: string, product: string): string {
  const digits = phone.replace(/\D/g, '');
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(
    `Hello ${businessName}, checking in from Yash Enterprises regarding your ${product} restock.`,
  );
  return `https://wa.me/${fullNumber}?text=${text}`;
}

export function CustomerDetailDrawer({
  insight,
  orders,
  onClose,
  onEdit,
  onDelete,
  onRecordOrder,
}: CustomerDetailDrawerProps) {
  if (!insight) return null;

  const { customer } = insight;
  const customerOrders = orders
    .filter((o) => o.customerId === customer.id)
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));

  const healthColor =
    insight.reorderHealth === 'Overdue'
      ? 'text-red-700 dark:text-red-400'
      : insight.reorderHealth === 'Due Soon'
        ? 'text-amber-700 dark:text-amber-400'
        : insight.reorderHealth === 'Healthy'
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-slate-500 dark:text-slate-400';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-drawer-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {customer.segment} · {customer.city} · {customer.paymentTerms}
            </div>
            <h2
              id="customer-drawer-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              {customer.businessName}
            </h2>
            <div className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {customer.name} · <span className="font-mono">{customer.phone}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer profile"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Strip */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRecordOrder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Record Order
            </button>
            <a
              href={buildCustomerWhatsAppUrl(
                customer.phone,
                customer.businessName,
                customer.preferredProduct,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Lifetime Spend</div>
              <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {formatINR(insight.lifetimeSpend)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Avg. Order Value</div>
              <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {formatINR(insight.averageOrderValue)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Volume Supplied</div>
              <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {formatLiters(insight.totalLiters)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Pending Dues</div>
              <div
                className={`text-lg font-mono font-semibold tabular-nums mt-1 ${
                  insight.pendingBalance > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatINR(insight.pendingBalance)}
              </div>
            </div>
          </div>

          <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Digital Retention &amp; Reorder Analysis
            </h3>
            <dl className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Reorder Health</dt>
                <dd className={`font-semibold mt-0.5 ${healthColor}`}>
                  {insight.reorderHealth}
                  {insight.daysUntilReorder !== null && (
                    <span className="font-mono font-normal text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                      (
                      {insight.daysUntilReorder < 0
                        ? `${Math.abs(insight.daysUntilReorder)}d overdue`
                        : `in ${insight.daysUntilReorder}d`}
                      )
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Expected Cycle</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  Every {customer.reorderCycleDays} days
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Preferred Formulation
                </dt>
                <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
                  {customer.preferredProduct}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Next Expected Order</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {insight.nextExpectedDate || 'Awaiting first order'}
                </dd>
              </div>
            </dl>
            {customer.notes && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Account Notes</div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {customer.notes}
                </p>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Order History ({customerOrders.length})
              </h3>
            </div>

            {customerOrders.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No orders recorded for this customer yet.
                </p>
                <button
                  type="button"
                  onClick={onRecordOrder}
                  className="mt-3 text-xs font-semibold text-brand hover:underline cursor-pointer"
                >
                  Record First Order →
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {customerOrders.map((order) => (
                  <div
                    key={order.id}
                    className="py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {order.productName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {order.orderDate} · {order.quantity} × {order.packSize} (
                        {order.litersTotal}L)
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(order.totalAmount)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {order.paymentStatus} · {order.deliveryStatus}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
