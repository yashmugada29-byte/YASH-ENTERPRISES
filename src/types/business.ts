import type { Timestamp } from 'firebase/firestore';

export type CustomerSegment =
  | 'Retail Kirana'
  | 'Hospital & Clinic'
  | 'Hotel & Restaurant'
  | 'Distributor'
  | 'Office & School'
  | 'Household';

export type PreferredProduct =
  | 'Pine White Phenyl'
  | 'Power Blue Toilet Cleaner'
  | 'Black Disinfectant Phenyl'
  | 'Citrus Floral Floor Cleaner'
  | 'Mixed Bulk Supply';

export type PaymentTerms =
  | 'Cash / UPI'
  | '15-Day Credit'
  | '30-Day Credit'
  | 'Advance';

export type CustomerStatus = 'active' | 'paused' | 'archived';

export type ProductCategory =
  | 'White Phenyl'
  | 'Toilet Cleaner'
  | 'Black Phenyl'
  | 'Floor Cleaner';

export type PackSize = '500ml' | '1L' | '5L' | '20L';

export type PaymentStatus = 'Paid' | 'Pending' | 'Partial';

export type DeliveryStatus = 'Pending' | 'Dispatched' | 'Delivered' | 'Cancelled';

export type InquiryStatus = 'New' | 'Contacted' | 'Converted' | 'Closed';

export const CUSTOMER_SEGMENTS: CustomerSegment[] = [
  'Retail Kirana',
  'Hospital & Clinic',
  'Hotel & Restaurant',
  'Distributor',
  'Office & School',
  'Household',
];

export const PREFERRED_PRODUCTS: PreferredProduct[] = [
  'Pine White Phenyl',
  'Power Blue Toilet Cleaner',
  'Black Disinfectant Phenyl',
  'Citrus Floral Floor Cleaner',
  'Mixed Bulk Supply',
];

export const PAYMENT_TERMS_LIST: PaymentTerms[] = [
  'Cash / UPI',
  '15-Day Credit',
  '30-Day Credit',
  'Advance',
];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'White Phenyl',
  'Toilet Cleaner',
  'Black Phenyl',
  'Floor Cleaner',
];

export const PACK_SIZES: PackSize[] = ['500ml', '1L', '5L', '20L'];

export const PACK_SIZE_LITERS: Record<PackSize, number> = {
  '500ml': 0.5,
  '1L': 1,
  '5L': 5,
  '20L': 20,
};

// Validation constraints synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  nameMax: 120,
  businessNameMax: 160,
  phoneMin: 7,
  phoneMax: 20,
  phonePattern: /^[0-9+\-\s()]+$/,
  cityMax: 80,
  notesMax: 500,
  productNameMax: 120,
  productInterestMax: 240,
  reorderDaysMin: 7,
  reorderDaysMax: 180,
  quantityMin: 1,
  quantityMax: 10000,
  orderDatePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export interface CustomerRecord {
  id: string;
  ownerId: string;
  name: string;
  businessName: string;
  segment: CustomerSegment;
  phone: string;
  city: string;
  preferredProduct: PreferredProduct;
  reorderCycleDays: number;
  paymentTerms: PaymentTerms;
  status: CustomerStatus;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  customerSegment: CustomerSegment;
  productName: string;
  category: ProductCategory;
  packSize: PackSize;
  quantity: number;
  litersTotal: number;
  unitPrice: number;
  totalAmount: number;
  orderDate: string; // YYYY-MM-DD
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InquiryRecord {
  id: string;
  ownerId: string;
  contactName: string;
  businessName: string;
  phone: string;
  city: string;
  productInterest: string;
  estimatedLiters: number;
  status: InquiryStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ReorderHealth = 'Healthy' | 'Due Soon' | 'Overdue' | 'No Orders';

export interface CustomerInsight {
  customer: CustomerRecord;
  orderCount: number;
  lifetimeSpend: number;
  averageOrderValue: number;
  totalLiters: number;
  pendingBalance: number;
  lastOrderDate: string | null;
  daysSinceLastOrder: number | null;
  nextExpectedDate: string | null;
  daysUntilReorder: number | null;
  reorderHealth: ReorderHealth;
  topCategory: ProductCategory | null;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  packSize: PackSize;
  liters: number;
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  image: string;
  summary: string;
  activeSpec: string;
  dilutionRatio: string;
  idealFor: string;
}

export interface CartItem {
  product: CatalogProduct;
  quantity: number;
}
