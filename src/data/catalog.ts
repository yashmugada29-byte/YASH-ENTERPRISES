import type {
  CatalogProduct,
  CustomerSegment,
  PackSize,
  PaymentStatus,
  PaymentTerms,
  PreferredProduct,
  ProductCategory,
  DeliveryStatus,
} from '../types/business';

export const BRAND_IMAGES = {
  heroRange: '/src/assets/images/hero_yash_hygiene_range_1796948282082.jpg',
  pineWhitePhenyl: '/src/assets/images/product_pine_white_phenyl_1796948282803.jpg',
  blueToiletCleaner: '/src/assets/images/product_blue_toilet_cleaner_1796948283801.jpg',
  blackPhenyl5L: '/src/assets/images/product_black_phenyl_5l_1796948284802.jpg',
  floralFloorCleaner: '/src/assets/images/product_floral_floor_cleaner_1796948286025.jpg',
  qualityLab: '/src/assets/images/facility_quality_lab_1796948286594.jpg',
} as const;

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'ye-pine-1l',
    sku: 'YE-WP-001',
    name: 'Yash Pine White Phenyl',
    category: 'White Phenyl',
    packSize: '1L',
    liters: 1,
    retailPrice: 85,
    wholesalePrice: 62,
    minWholesaleQty: 24,
    image: BRAND_IMAGES.pineWhitePhenyl,
    summary:
      'Thick milky-white pine oil emulsion formulated for rapid daily floor sanitization and lingering natural forest freshness.',
    activeSpec: 'Pure Pine Oil + Non-Ionic Emulsifier (pH 7.2)',
    dilutionRatio: '25 ml per 4L bucket of water',
    idealFor: 'Homes, Clinics, Retail Kirana & Offices',
  },
  {
    id: 'ye-power-tc-500',
    sku: 'YE-TC-002',
    name: 'Yash Power Blue Toilet Cleaner',
    category: 'Toilet Cleaner',
    packSize: '500ml',
    liters: 0.5,
    retailPrice: 95,
    wholesalePrice: 68,
    minWholesaleQty: 24,
    image: BRAND_IMAGES.blueToiletCleaner,
    summary:
      'High-viscosity cobalt cling formula with angled rim nozzle that dissolves limescale, yellow stains, and 99.9% of toilet germs.',
    activeSpec: '10.5% Hydrochloric Active + Thickened Surfactant',
    dilutionRatio: 'Ready to use — apply directly under rim',
    idealFor: 'Households, Hotels, Restaurants & Supermarkets',
  },
  {
    id: 'ye-black-5l',
    sku: 'YE-BP-003',
    name: 'Yash Concentrated Black Phenyl',
    category: 'Black Phenyl',
    packSize: '5L',
    liters: 5,
    retailPrice: 340,
    wholesalePrice: 265,
    minWholesaleQty: 10,
    image: BRAND_IMAGES.blackPhenyl5L,
    summary:
      'Heavy-duty phenolic disinfectant concentrate engineered for drains, hospital corridors, municipal areas, and industrial floors.',
    activeSpec: 'IS-1061 Grade RWC 5+ Phenolic Concentrate',
    dilutionRatio: '1:50 water dilution for general mopping',
    idealFor: 'Hospitals, Warehouses, Schools & Municipal Contractors',
  },
  {
    id: 'ye-citrus-5l',
    sku: 'YE-FC-004',
    name: 'Yash Citrus Floral Floor Cleaner',
    category: 'Floor Cleaner',
    packSize: '5L',
    liters: 5,
    retailPrice: 410,
    wholesalePrice: 315,
    minWholesaleQty: 10,
    image: BRAND_IMAGES.floralFloorCleaner,
    summary:
      'Streak-free lemon and botanical surface cleaner safe on Italian marble, vitrified tiles, and granite with rapid-dry finish.',
    activeSpec: 'Benzalkonium Chloride 2.4% + Natural Citrus Oil',
    dilutionRatio: '20 ml per 5L water (no rinse required)',
    idealFor: 'Hotels, Showrooms, Clinics & Corporate Offices',
  },
  {
    id: 'ye-power-tc-5l',
    sku: 'YE-TC-005',
    name: 'Yash Ultra-Thick Toilet Cleaner Can',
    category: 'Toilet Cleaner',
    packSize: '5L',
    liters: 5,
    retailPrice: 520,
    wholesalePrice: 395,
    minWholesaleQty: 8,
    image: BRAND_IMAGES.blueToiletCleaner,
    summary:
      'Institutional 5-litre refill pack of our heavy-duty blue toilet disinfectant designed to lower housekeeping cost per washroom.',
    activeSpec: 'Extra-Cling Acidic Descaler + Odor Neutralizer',
    dilutionRatio: 'Refill directly into 500ml angled dispenser bottles',
    idealFor: 'Hospitals, Hostels, Schools & Facility Managers',
  },
  {
    id: 'ye-pine-20l',
    sku: 'YE-WP-006',
    name: 'Yash Hospital-Grade Phenyl Drum',
    category: 'White Phenyl',
    packSize: '20L',
    liters: 20,
    retailPrice: 1280,
    wholesalePrice: 980,
    minWholesaleQty: 4,
    image: BRAND_IMAGES.heroRange,
    summary:
      'Bulk 20-litre commercial drum of stabilized white pine phenyl concentrate with tamper-evident seal for distributors and institutions.',
    activeSpec: 'High-Density Pine Disinfectant Emulsion',
    dilutionRatio: '15 ml per 4L water for commercial floor scrubbing',
    idealFor: 'Regional Distributors, Hospitals & Cleaning Agencies',
  },
];

export interface SampleCustomerSeed {
  key: string;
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

export interface SampleOrderSeed {
  customerKey: string;
  productName: string;
  category: ProductCategory;
  packSize: PackSize;
  quantity: number;
  litersTotal: number;
  unitPrice: number;
  totalAmount: number;
  daysAgo: number;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
}

// Strictly 5 customers + 5 orders = 10 documents total (respects <= 10 docs seeding budget)
export const SAMPLE_CUSTOMERS: SampleCustomerSeed[] = [
  {
    key: 'shree-balaji',
    name: 'Rajeshwar Kulkarni',
    businessName: 'Shree Balaji Super Mart',
    segment: 'Retail Kirana',
    phone: '+91 98230 44120',
    city: 'Pune',
    preferredProduct: 'Power Blue Toilet Cleaner',
    reorderCycleDays: 21,
    paymentTerms: '15-Day Credit',
    notes: 'Orders 500ml toilet cleaner & 1L white phenyl cartons every 3 weeks.',
  },
  {
    key: 'lifecare-hospital',
    name: 'Dr. Meenakshi Deshmukh',
    businessName: 'LifeCare Multispeciality Hospital',
    segment: 'Hospital & Clinic',
    phone: '+91 98501 77812',
    city: 'Nagpur',
    preferredProduct: 'Pine White Phenyl',
    reorderCycleDays: 15,
    paymentTerms: '30-Day Credit',
    notes: 'Requires batch COA with every 20L pine phenyl and 5L black phenyl delivery.',
  },
  {
    key: 'sai-distributors',
    name: 'Vikramaditya Patil',
    businessName: 'Sai Hygiene Distributors',
    segment: 'Distributor',
    phone: '+91 97654 22019',
    city: 'Nashik',
    preferredProduct: 'Mixed Bulk Supply',
    reorderCycleDays: 30,
    paymentTerms: '15-Day Credit',
    notes: 'Regional stockist covering 40+ kirana counters across Nashik East.',
  },
  {
    key: 'grand-deccan',
    name: 'Sandeep Joshi',
    businessName: 'Hotel Grand Deccan',
    segment: 'Hotel & Restaurant',
    phone: '+91 99220 63890',
    city: 'Pune',
    preferredProduct: 'Citrus Floral Floor Cleaner',
    reorderCycleDays: 25,
    paymentTerms: 'Cash / UPI',
    notes: 'Prefers 5L citrus floor cleaner and 5L blue toilet cleaner refill cans.',
  },
  {
    key: 'vidya-campus',
    name: 'Anjali Gokhale',
    businessName: 'Vidya Bharati Public School',
    segment: 'Office & School',
    phone: '+91 94221 51094',
    city: 'Kolhapur',
    preferredProduct: 'Black Disinfectant Phenyl',
    reorderCycleDays: 30,
    paymentTerms: 'Advance',
    notes: 'Monthly institutional hygiene supply before first week of every month.',
  },
];

export const SAMPLE_ORDERS: SampleOrderSeed[] = [
  {
    customerKey: 'sai-distributors',
    productName: 'Yash Pine White Phenyl',
    category: 'White Phenyl',
    packSize: '1L',
    quantity: 240,
    litersTotal: 240,
    unitPrice: 62,
    totalAmount: 14880,
    daysAgo: 62,
    paymentStatus: 'Paid',
    deliveryStatus: 'Delivered',
  },
  {
    customerKey: 'lifecare-hospital',
    productName: 'Yash Hospital-Grade Phenyl Drum',
    category: 'White Phenyl',
    packSize: '20L',
    quantity: 12,
    litersTotal: 240,
    unitPrice: 980,
    totalAmount: 11760,
    daysAgo: 38,
    paymentStatus: 'Paid',
    deliveryStatus: 'Delivered',
  },
  {
    customerKey: 'shree-balaji',
    productName: 'Yash Power Blue Toilet Cleaner',
    category: 'Toilet Cleaner',
    packSize: '500ml',
    quantity: 120,
    litersTotal: 60,
    unitPrice: 68,
    totalAmount: 8160,
    daysAgo: 26,
    paymentStatus: 'Paid',
    deliveryStatus: 'Delivered',
  },
  {
    customerKey: 'grand-deccan',
    productName: 'Yash Citrus Floral Floor Cleaner',
    category: 'Floor Cleaner',
    packSize: '5L',
    quantity: 30,
    litersTotal: 150,
    unitPrice: 315,
    totalAmount: 9450,
    daysAgo: 14,
    paymentStatus: 'Pending',
    deliveryStatus: 'Delivered',
  },
  {
    customerKey: 'vidya-campus',
    productName: 'Yash Concentrated Black Phenyl',
    category: 'Black Phenyl',
    packSize: '5L',
    quantity: 24,
    litersTotal: 120,
    unitPrice: 265,
    totalAmount: 6360,
    daysAgo: 4,
    paymentStatus: 'Paid',
    deliveryStatus: 'Dispatched',
  },
];
