import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import { formatINR, getTodayISO } from '../lib/analytics';
import type { OrderFormInput } from '../lib/firestoreService';
import {
  PACK_SIZES,
  PACK_SIZE_LITERS,
  PRODUCT_CATEGORIES,
  type CustomerRecord,
  type DeliveryStatus,
  type PackSize,
  type PaymentStatus,
  type ProductCategory,
} from '../types/business';

interface OrderModalProps {
  open: boolean;
  customers: CustomerRecord[];
  defaultCustomerId?: string | null;
  onClose: () => void;
  onSave: (customer: CustomerRecord, input: OrderFormInput) => Promise<void>;
}

export function OrderModal({
  open,
  customers,
  defaultCustomerId,
  onClose,
  onSave,
}: OrderModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [selectedSku, setSelectedSku] = useState(CATALOG_PRODUCTS[0].id);
  const [productName, setProductName] = useState(CATALOG_PRODUCTS[0].name);
  const [category, setCategory] = useState<ProductCategory>(CATALOG_PRODUCTS[0].category);
  const [packSize, setPackSize] = useState<PackSize>(CATALOG_PRODUCTS[0].packSize);
  const [quantity, setQuantity] = useState(24);
  const [unitPrice, setUnitPrice] = useState(CATALOG_PRODUCTS[0].wholesalePrice);
  const [orderDate, setOrderDate] = useState(getTodayISO());
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('Delivered');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const activeCustomers = customers.filter((c) => c.status !== 'archived');
    const targetId =
      defaultCustomerId && activeCustomers.some((c) => c.id === defaultCustomerId)
        ? defaultCustomerId
        : activeCustomers[0]?.id || '';
    setCustomerId(targetId);

    const cust = activeCustomers.find((c) => c.id === targetId);
    const matchingProd =
      CATALOG_PRODUCTS.find((p) =>
        cust?.preferredProduct.toLowerCase().includes(p.category.toLowerCase()),
      ) || CATALOG_PRODUCTS[0];

    setSelectedSku(matchingProd.id);
    setProductName(matchingProd.name);
    setCategory(matchingProd.category);
    setPackSize(matchingProd.packSize);
    setUnitPrice(matchingProd.wholesalePrice);
    setQuantity(matchingProd.minWholesaleQty);
    setOrderDate(getTodayISO());
    setPaymentStatus('Paid');
    setDeliveryStatus('Pending');
  }, [open, customers, defaultCustomerId]);

  if (!open) return null;

  const handleCatalogPick = (skuId: string) => {
    setSelectedSku(skuId);
    const prod = CATALOG_PRODUCTS.find((p) => p.id === skuId);
    if (!prod) return;
    setProductName(prod.name);
    setCategory(prod.category);
    setPackSize(prod.packSize);
    setUnitPrice(prod.wholesalePrice);
    setQuantity(prod.minWholesaleQty);
  };

  const totalLiters = Number((quantity * PACK_SIZE_LITERS[packSize]).toFixed(1));
  const totalAmount = Math.max(0, Math.round(quantity * unitPrice));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      setError('Please select a customer before recording an order.');
      return;
    }
    if (quantity < 1 || unitPrice < 1) {
      setError('Quantity and unit price must be positive numbers.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(customer, {
        customerId: customer.id,
        productName,
        category,
        packSize,
        quantity: Math.round(quantity),
        unitPrice: Number(unitPrice),
        orderDate,
        paymentStatus,
        deliveryStatus,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="order-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Record Sales Order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 text-sm text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Select Customer
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {customers
                  .filter((c) => c.status !== 'archived')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.businessName} — {c.city} ({c.segment})
                    </option>
                  ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Quick-Fill from Yash Enterprises Catalog
              </label>
              <select
                value={selectedSku}
                onChange={(e) => handleCatalogPick(e.target.value)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {CATALOG_PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.packSize}) — Wholesale {formatINR(p.wholesalePrice)}/unit
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Product Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Pack Size
              </label>
              <select
                value={packSize}
                onChange={(e) => setPackSize(e.target.value as PackSize)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {PACK_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Quantity (Units / Bottles / Cans)
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Unit Price (INR)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(Math.max(1, Number(e.target.value)))}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Order Date
              </label>
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Partial">Partial</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Delivery Status
              </label>
              <select
                value={deliveryStatus}
                onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                <option value="Pending">Pending Dispatch</option>
                <option value="Dispatched">Dispatched</option>
                <option value="Delivered">Delivered</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Liquid Volume</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {totalLiters} L
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Order Total Value</div>
              <div className="text-lg font-mono font-semibold tabular-nums text-brand">
                {formatINR(totalAmount)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? 'Recording...' : 'Record Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
