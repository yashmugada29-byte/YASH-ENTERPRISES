import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CUSTOMER_SEGMENTS,
  PAYMENT_TERMS_LIST,
  PREFERRED_PRODUCTS,
  SCHEMA_LIMITS,
  type CustomerRecord,
  type CustomerSegment,
  type PaymentTerms,
  type PreferredProduct,
} from '../types/business';
import type { CustomerFormInput } from '../lib/firestoreService';

interface CustomerModalProps {
  open: boolean;
  editingCustomer: CustomerRecord | null;
  initialDraft?: Partial<CustomerFormInput> | null;
  onClose: () => void;
  onSave: (input: CustomerFormInput, editingId: string | null) => Promise<void>;
}

export function CustomerModal({
  open,
  editingCustomer,
  initialDraft,
  onClose,
  onSave,
}: CustomerModalProps) {
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [segment, setSegment] = useState<CustomerSegment>('Retail Kirana');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [preferredProduct, setPreferredProduct] = useState<PreferredProduct>('Pine White Phenyl');
  const [reorderCycleDays, setReorderCycleDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>('Cash / UPI');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingCustomer) {
      setName(editingCustomer.name);
      setBusinessName(editingCustomer.businessName);
      setSegment(editingCustomer.segment);
      setPhone(editingCustomer.phone);
      setCity(editingCustomer.city);
      setPreferredProduct(editingCustomer.preferredProduct);
      setReorderCycleDays(editingCustomer.reorderCycleDays);
      setPaymentTerms(editingCustomer.paymentTerms);
      setNotes(editingCustomer.notes || '');
    } else {
      setName(initialDraft?.name || '');
      setBusinessName(initialDraft?.businessName || '');
      setSegment(initialDraft?.segment || 'Retail Kirana');
      setPhone(initialDraft?.phone || '');
      setCity(initialDraft?.city || '');
      setPreferredProduct(initialDraft?.preferredProduct || 'Pine White Phenyl');
      setReorderCycleDays(initialDraft?.reorderCycleDays || 30);
      setPaymentTerms(initialDraft?.paymentTerms || 'Cash / UPI');
      setNotes(initialDraft?.notes || '');
    }
  }, [open, editingCustomer, initialDraft]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !businessName.trim() || !city.trim()) {
      setError('Contact name, business name, and city are required.');
      return;
    }
    const cleanPhone = phone.trim();
    if (
      cleanPhone.length < SCHEMA_LIMITS.phoneMin ||
      cleanPhone.length > SCHEMA_LIMITS.phoneMax ||
      !SCHEMA_LIMITS.phonePattern.test(cleanPhone)
    ) {
      setError('Enter a valid phone number (7–20 digits, +, -, spaces allowed).');
      return;
    }
    if (
      reorderCycleDays < SCHEMA_LIMITS.reorderDaysMin ||
      reorderCycleDays > SCHEMA_LIMITS.reorderDaysMax
    ) {
      setError('Reorder cycle must be between 7 and 180 days.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          name,
          businessName,
          segment,
          phone: cleanPhone,
          city,
          preferredProduct,
          reorderCycleDays: Number(reorderCycleDays),
          paymentTerms,
          notes,
        },
        editingCustomer?.id ?? null,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="customer-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingCustomer ? 'Edit Customer Profile' : 'Add New Customer'}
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
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Shop / Organization Name
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.businessNameMax}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Shree Balaji Super Mart"
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Contact Person
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.nameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rajesh Kulkarni"
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Customer Segment
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as CustomerSegment)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {CUSTOMER_SEGMENTS.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                required
                maxLength={SCHEMA_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 95052 44584"
                className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                City / Delivery Route
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.cityMax}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Hyderabad, Pune"
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Formulation
              </label>
              <select
                value={preferredProduct}
                onChange={(e) => setPreferredProduct(e.target.value as PreferredProduct)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {PREFERRED_PRODUCTS.map((prod) => (
                  <option key={prod} value={prod}>
                    {prod}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Expected Reorder Cycle (Days)
              </label>
              <input
                type="number"
                min={SCHEMA_LIMITS.reorderDaysMin}
                max={SCHEMA_LIMITS.reorderDaysMax}
                required
                value={reorderCycleDays}
                onChange={(e) => setReorderCycleDays(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Terms
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value as PaymentTerms)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              >
                {PAYMENT_TERMS_LIST.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Account Notes (Optional)
            </label>
            <textarea
              rows={3}
              maxLength={SCHEMA_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery timings, carton preferences, GST details..."
              className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand resize-none"
            />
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
              {submitting ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
