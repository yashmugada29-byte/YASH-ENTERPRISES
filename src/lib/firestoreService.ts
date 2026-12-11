import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { SAMPLE_CUSTOMERS, SAMPLE_ORDERS } from '../data/catalog';
import { isOwnerEmail, isOwnerPhone } from '../data/contact';
import { getDateDaysAgoISO } from './analytics';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  PACK_SIZE_LITERS,
  SCHEMA_LIMITS,
  type CustomerRecord,
  type CustomerSegment,
  type CustomerStatus,
  type DeliveryStatus,
  type InquiryRecord,
  type InquiryStatus,
  type OrderRecord,
  type PackSize,
  type PaymentStatus,
  type PaymentTerms,
  type PreferredProduct,
  type ProductCategory,
} from '../types/business';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function sanitizePhone(val: string): string {
  const cleaned = val.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, SCHEMA_LIMITS.phoneMax);
  return cleaned.length >= SCHEMA_LIMITS.phoneMin ? cleaned : '+91 00000 00000';
}

export function isVerifiedOwnerPhoneUser(user: User | null | undefined): boolean {
  if (!user) return false;
  const hasPhoneProvider = user.providerData.some((provider) => provider.providerId === 'phone');
  return hasPhoneProvider && isOwnerPhone(user.phoneNumber);
}

export function isAuthorizedOwnerUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (isVerifiedOwnerPhoneUser(user)) return true;
  return Boolean(user.emailVerified && isOwnerEmail(user.email));
}

export function subscribeCustomers(
  onData: (customers: CustomerRecord[]) => void,
): Unsubscribe {
  const path = 'customers';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: CustomerRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CustomerRecord, 'id'>),
      }));
      list.sort((a, b) => a.businessName.localeCompare(b.businessName));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeOrders(
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const list: OrderRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderRecord, 'id'>),
      }));
      list.sort((a, b) => b.orderDate.localeCompare(a.orderDate));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeInquiries(
  onData: (inquiries: InquiryRecord[]) => void,
): Unsubscribe {
  const path = 'inquiries';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: InquiryRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<InquiryRecord, 'id'>),
      }));
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export interface CustomerFormInput {
  name: string;
  businessName: string;
  segment: CustomerSegment;
  phone: string;
  city: string;
  preferredProduct: PreferredProduct;
  reorderCycleDays: number;
  paymentTerms: PaymentTerms;
  notes: string;
}

export async function createCustomer(uid: string, input: CustomerFormInput): Promise<string> {
  const id = makeSafeId('cust');
  const path = `customers/${id}`;
  const reorderCycleDays = Math.min(
    SCHEMA_LIMITS.reorderDaysMax,
    Math.max(SCHEMA_LIMITS.reorderDaysMin, Math.round(Number(input.reorderCycleDays) || 30)),
  );

  try {
    await setDoc(doc(db, 'customers', id), {
      ownerId: uid,
      name: sanitizeText(input.name, SCHEMA_LIMITS.nameMax),
      businessName: sanitizeText(input.businessName, SCHEMA_LIMITS.businessNameMax),
      segment: input.segment,
      phone: sanitizePhone(input.phone),
      city: sanitizeText(input.city, SCHEMA_LIMITS.cityMax),
      preferredProduct: input.preferredProduct,
      reorderCycleDays,
      paymentTerms: input.paymentTerms,
      status: 'active' as CustomerStatus,
      notes: sanitizeText(input.notes || '', SCHEMA_LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerProfile(
  customerId: string,
  input: CustomerFormInput,
): Promise<void> {
  const path = `customers/${customerId}`;
  const reorderCycleDays = Math.min(
    SCHEMA_LIMITS.reorderDaysMax,
    Math.max(SCHEMA_LIMITS.reorderDaysMin, Math.round(Number(input.reorderCycleDays) || 30)),
  );

  try {
    await updateDoc(doc(db, 'customers', customerId), {
      name: sanitizeText(input.name, SCHEMA_LIMITS.nameMax),
      businessName: sanitizeText(input.businessName, SCHEMA_LIMITS.businessNameMax),
      segment: input.segment,
      phone: sanitizePhone(input.phone),
      city: sanitizeText(input.city, SCHEMA_LIMITS.cityMax),
      preferredProduct: input.preferredProduct,
      reorderCycleDays,
      paymentTerms: input.paymentTerms,
      notes: sanitizeText(input.notes || '', SCHEMA_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomerStatus(
  customerId: string,
  status: CustomerStatus,
): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await updateDoc(doc(db, 'customers', customerId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCustomer(customerId: string): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface OrderFormInput {
  customerId: string;
  productName: string;
  category: ProductCategory;
  packSize: PackSize;
  quantity: number;
  unitPrice: number;
  orderDate: string;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
}

export async function createOrder(
  uid: string,
  customer: CustomerRecord,
  input: OrderFormInput,
): Promise<string> {
  const id = makeSafeId('ord');
  const path = `orders/${id}`;
  const quantity = Math.min(
    SCHEMA_LIMITS.quantityMax,
    Math.max(SCHEMA_LIMITS.quantityMin, Math.round(Number(input.quantity) || 1)),
  );
  const unitPrice = Math.min(100000, Math.max(1, Number(input.unitPrice) || 1));
  const litersTotal = Number((quantity * PACK_SIZE_LITERS[input.packSize]).toFixed(2));
  const totalAmount = Math.min(50000000, Math.max(1, Math.round(quantity * unitPrice)));
  const orderDate = SCHEMA_LIMITS.orderDatePattern.test(input.orderDate)
    ? input.orderDate
    : getDateDaysAgoISO(0);

  try {
    await setDoc(doc(db, 'orders', id), {
      ownerId: uid,
      customerId: customer.id,
      customerName: sanitizeText(customer.businessName, SCHEMA_LIMITS.businessNameMax),
      customerSegment: customer.segment,
      productName: sanitizeText(input.productName, SCHEMA_LIMITS.productNameMax),
      category: input.category,
      packSize: input.packSize,
      quantity,
      litersTotal,
      unitPrice,
      totalAmount,
      orderDate,
      paymentStatus: input.paymentStatus,
      deliveryStatus: input.deliveryStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderPayment(
  orderId: string,
  paymentStatus: PaymentStatus,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderDelivery(
  orderId: string,
  deliveryStatus: DeliveryStatus,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      deliveryStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface InquiryFormInput {
  contactName: string;
  businessName: string;
  phone: string;
  city: string;
  productInterest: string;
  estimatedLiters: number;
}

export async function createWholesaleInquiry(
  uid: string,
  input: InquiryFormInput,
): Promise<string> {
  const id = makeSafeId('inq');
  const path = `inquiries/${id}`;
  const estimatedLiters = Math.min(
    100000,
    Math.max(1, Math.round(Number(input.estimatedLiters) || 20)),
  );

  try {
    await setDoc(doc(db, 'inquiries', id), {
      ownerId: uid,
      contactName: sanitizeText(input.contactName, SCHEMA_LIMITS.nameMax),
      businessName: sanitizeText(input.businessName, SCHEMA_LIMITS.businessNameMax),
      phone: sanitizePhone(input.phone),
      city: sanitizeText(input.city, SCHEMA_LIMITS.cityMax),
      productInterest: sanitizeText(input.productInterest, SCHEMA_LIMITS.productInterestMax),
      estimatedLiters,
      status: 'New' as InquiryStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hasSeededSampleData(uid: string): Promise<boolean> {
  const path = `userSettings/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userSettings', uid));
    return snap.exists() && snap.data()?.seededSampleData === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function seedSampleBusinessData(uid: string): Promise<void> {
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'owner';
  const customerIdMap = new Map<string, string>();
  const customerMetaMap = new Map<string, { businessName: string; segment: CustomerSegment }>();

  // Step 1: Commit 5 customers first so Firestore exists() relational checks pass on order creation
  try {
    const custBatch = writeBatch(db);
    for (const c of SAMPLE_CUSTOMERS) {
      const cid = `cust_${c.key.replace(/[^a-zA-Z0-9_]/g, '_')}_${suffix}`;
      customerIdMap.set(c.key, cid);
      customerMetaMap.set(c.key, { businessName: c.businessName, segment: c.segment });

      custBatch.set(doc(db, 'customers', cid), {
        ownerId: uid,
        name: c.name,
        businessName: c.businessName,
        segment: c.segment,
        phone: c.phone,
        city: c.city,
        preferredProduct: c.preferredProduct,
        reorderCycleDays: c.reorderCycleDays,
        paymentTerms: c.paymentTerms,
        status: 'active',
        notes: c.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await custBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'customers');
  }

  // Step 2: Commit 5 orders + userSettings sentinel (10 total business records)
  try {
    const ordBatch = writeBatch(db);
    SAMPLE_ORDERS.forEach((o, idx) => {
      const cid = customerIdMap.get(o.customerKey)!;
      const meta = customerMetaMap.get(o.customerKey)!;
      const oid = `ord_sample_${idx + 1}_${suffix}`;

      ordBatch.set(doc(db, 'orders', oid), {
        ownerId: uid,
        customerId: cid,
        customerName: meta.businessName,
        customerSegment: meta.segment,
        productName: o.productName,
        category: o.category,
        packSize: o.packSize,
        quantity: o.quantity,
        litersTotal: o.litersTotal,
        unitPrice: o.unitPrice,
        totalAmount: o.totalAmount,
        orderDate: getDateDaysAgoISO(o.daysAgo),
        paymentStatus: o.paymentStatus,
        deliveryStatus: o.deliveryStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    ordBatch.set(doc(db, 'userSettings', uid), {
      ownerId: uid,
      seededSampleData: true,
      updatedAt: serverTimestamp(),
    });
    await ordBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}
