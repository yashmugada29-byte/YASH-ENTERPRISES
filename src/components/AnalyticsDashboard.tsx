import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Download,
  Inbox,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Search,
  Store,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BUSINESS_CONTACT,
  getMailtoUrl,
  getPhoneUrl,
  getWhatsAppUrl,
} from '../data/contact';
import {
  computeCategoryBreakdown,
  computeCustomerInsights,
  computeMonthlySeries,
  computeSegmentSeries,
  downloadCsv,
  formatINR,
  formatLiters,
} from '../lib/analytics';
import {
  createCustomer,
  createOrder,
  hasSeededSampleData,
  isAuthorizedOwnerUser,
  removeCustomer,
  removeOrder,
  seedSampleBusinessData,
  subscribeCustomers,
  subscribeInquiries,
  subscribeOrders,
  updateCustomerProfile,
  updateInquiryStatus,
  updateOrderDelivery,
  updateOrderPayment,
  type CustomerFormInput,
  type OrderFormInput,
} from '../lib/firestoreService';
import { useTheme } from '../lib/theme';
import {
  CUSTOMER_SEGMENTS,
  PRODUCT_CATEGORIES,
  type CustomerInsight,
  type CustomerRecord,
  type CustomerSegment,
  type DeliveryStatus,
  type InquiryRecord,
  type InquiryStatus,
  type OrderRecord,
  type PaymentStatus,
  type ProductCategory,
  type ReorderHealth,
} from '../types/business';
import { BrandLogo } from './BrandLogo';
import { CustomerDetailDrawer } from './CustomerDetailDrawer';
import { CustomerModal } from './CustomerModal';
import { OrderModal } from './OrderModal';
import { OwnerPhoneLoginCard } from './OwnerPhoneLoginCard';
import { ThemeControls } from './ThemeControls';

type DashboardTab = 'overview' | 'customers' | 'orders' | 'reorders' | 'inquiries';

interface AnalyticsDashboardProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToStorefront: () => void;
}

const TAB_TITLES: Record<DashboardTab, string> = {
  overview: 'Analytics Overview',
  customers: 'Customer Directory',
  orders: 'Orders Ledger',
  reorders: 'Reorder Intelligence',
  inquiries: 'Wholesale Inquiries',
};

function buildBuyerWhatsAppLink(phone: string, businessName: string, product: string): string {
  const digits = phone.replace(/\D/g, '');
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  const msg = encodeURIComponent(
    `Hello ${businessName}, this is Yash Enterprises (${BUSINESS_CONTACT.phoneDisplay}). Your ${product} stock may be due for reorder—reply here to confirm your next dispatch.`,
  );
  return `https://wa.me/${fullNumber}?text=${msg}`;
}

export function AnalyticsDashboard({
  user,
  authReady,
  onSignIn,
  onSignOut,
  onBackToStorefront,
}: AnalyticsDashboardProps) {
  const { mode, activeThemeMeta } = useTheme();
  const isDark = mode === 'dark';

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore data state
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [alreadySeeded, setAlreadySeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Filters
  const [customerSearch, setCustomerSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'All' | CustomerSegment>('All');
  const [healthFilter, setHealthFilter] = useState<'All' | ReorderHealth>('All');

  const [orderSearch, setOrderSearch] = useState('');
  const [orderCategoryFilter, setOrderCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<'All' | PaymentStatus>('All');

  // Modals & Drawers
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [customerDraft, setCustomerDraft] = useState<Partial<CustomerFormInput> | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderDefaultCustomerId, setOrderDefaultCustomerId] = useState<string | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [pendingDeleteCustomer, setPendingDeleteCustomer] = useState<CustomerRecord | null>(null);

  const uid = user?.uid;
  const isOwnerAuthorized = isAuthorizedOwnerUser(user);

  useEffect(() => {
    if (!authReady || !uid || !isOwnerAuthorized) {
      setCustomers([]);
      setOrders([]);
      setInquiries([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) setDataLoading(false);
    };

    const unsubCustomers = subscribeCustomers((list) => {
      setCustomers(list);
      markLoaded();
    });
    const unsubOrders = subscribeOrders((list) => {
      setOrders(list);
      markLoaded();
    });
    const unsubInquiries = subscribeInquiries((list) => {
      setInquiries(list);
      markLoaded();
    });

    hasSeededSampleData(uid)
      .then((seeded) => setAlreadySeeded(seeded))
      .catch(() => setAlreadySeeded(false));

    return () => {
      unsubCustomers();
      unsubOrders();
      unsubInquiries();
    };
  }, [authReady, uid, isOwnerAuthorized]);

  // Digital Analytics Computations
  const insights = useMemo(
    () => computeCustomerInsights(customers, orders),
    [customers, orders],
  );
  const monthlySeries = useMemo(() => computeMonthlySeries(orders), [orders]);
  const segmentSeries = useMemo(() => computeSegmentSeries(orders), [orders]);
  const categoryBreakdown = useMemo(() => computeCategoryBreakdown(orders), [orders]);

  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.deliveryStatus !== 'Cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
    const collectedRevenue = validOrders.reduce((s, o) => {
      if (o.paymentStatus === 'Paid') return s + o.totalAmount;
      if (o.paymentStatus === 'Partial') return s + Math.round(o.totalAmount * 0.5);
      return s;
    }, 0);
    const pendingReceivables = Math.max(0, totalRevenue - collectedRevenue);
    const totalLiters = validOrders.reduce((s, o) => s + o.litersTotal, 0);
    const activeCustomers = customers.filter((c) => c.status === 'active').length;
    const buyersWithOrders = insights.filter((i) => i.orderCount > 0).length;
    const repeatBuyers = insights.filter((i) => i.orderCount >= 2).length;
    const repeatRate =
      buyersWithOrders > 0 ? Math.round((repeatBuyers / buyersWithOrders) * 100) : 0;
    const dueOrOverdueCount = insights.filter(
      (i) => i.reorderHealth === 'Overdue' || i.reorderHealth === 'Due Soon',
    ).length;

    return {
      totalRevenue,
      collectedRevenue,
      pendingReceivables,
      totalLiters,
      activeCustomers,
      repeatBuyers,
      repeatRate,
      dueOrOverdueCount,
      orderCount: validOrders.length,
    };
  }, [customers, orders, insights]);

  const filteredInsights = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return insights
      .filter((item) => {
        if (segmentFilter !== 'All' && item.customer.segment !== segmentFilter) return false;
        if (healthFilter !== 'All' && item.reorderHealth !== healthFilter) return false;
        if (!q) return true;
        return (
          item.customer.businessName.toLowerCase().includes(q) ||
          item.customer.name.toLowerCase().includes(q) ||
          item.customer.city.toLowerCase().includes(q) ||
          item.customer.phone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend);
  }, [insights, customerSearch, segmentFilter, healthFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderCategoryFilter !== 'All' && order.category !== orderCategoryFilter) return false;
      if (orderPaymentFilter !== 'All' && order.paymentStatus !== orderPaymentFilter) return false;
      if (!q) return true;
      return (
        order.customerName.toLowerCase().includes(q) ||
        order.productName.toLowerCase().includes(q) ||
        order.orderDate.includes(q)
      );
    });
  }, [orders, orderSearch, orderCategoryFilter, orderPaymentFilter]);

  const reorderAlerts = useMemo(() => {
    return insights
      .filter((i) => i.customer.status === 'active')
      .sort((a, b) => {
        const score = (h: ReorderHealth) =>
          h === 'Overdue' ? 0 : h === 'Due Soon' ? 1 : h === 'Healthy' ? 2 : 3;
        const diff = score(a.reorderHealth) - score(b.reorderHealth);
        if (diff !== 0) return diff;
        return (a.daysUntilReorder ?? 999) - (b.daysUntilReorder ?? 999);
      });
  }, [insights]);

  const selectedInsight: CustomerInsight | null = useMemo(
    () => insights.find((i) => i.customer.id === selectedCustomerId) ?? null,
    [insights, selectedCustomerId],
  );

  // Handlers
  const handleLoadSampleData = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleBusinessData(uid);
      setAlreadySeeded(true);
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveCustomer = async (input: CustomerFormInput, editingId: string | null) => {
    if (!uid) return;
    if (editingId) {
      await updateCustomerProfile(editingId, input);
    } else {
      await createCustomer(uid, input);
    }
  };

  const handleSaveOrder = async (customer: CustomerRecord, input: OrderFormInput) => {
    if (!uid) return;
    await createOrder(uid, customer, input);
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!pendingDeleteCustomer) return;
    const targetId = pendingDeleteCustomer.id;
    await removeCustomer(targetId);
    setPendingDeleteCustomer(null);
    if (selectedCustomerId === targetId) {
      setSelectedCustomerId(null);
    }
  };

  const handleConvertInquiryToCustomer = (inq: InquiryRecord) => {
    setEditingCustomer(null);
    setCustomerDraft({
      name: inq.contactName,
      businessName: inq.businessName,
      phone: inq.phone,
      city: inq.city,
      segment: 'Retail Kirana',
      preferredProduct: 'Mixed Bulk Supply',
      reorderCycleDays: 30,
      paymentTerms: 'Cash / UPI',
      notes: `Converted from storefront inquiry: ${inq.productInterest} (${inq.estimatedLiters}L/mo)`,
    });
    setCustomerModalOpen(true);
    if (inq.status !== 'Converted' && inq.status !== 'Closed') {
      void updateInquiryStatus(inq.id, 'Converted');
    }
  };

  const handleExportCustomersCsv = () => {
    downloadCsv(
      'yash-enterprises-customers.csv',
      [
        'Business Name',
        'Contact Person',
        'Segment',
        'City',
        'Phone',
        'Preferred Product',
        'Orders',
        'Total Liters',
        'Lifetime Spend (INR)',
        'Pending Balance (INR)',
        'Reorder Health',
        'Last Order Date',
      ],
      filteredInsights.map((i) => [
        i.customer.businessName,
        i.customer.name,
        i.customer.segment,
        i.customer.city,
        i.customer.phone,
        i.customer.preferredProduct,
        i.orderCount,
        i.totalLiters,
        i.lifetimeSpend,
        i.pendingBalance,
        i.reorderHealth,
        i.lastOrderDate || '',
      ]),
    );
  };

  const handleExportOrdersCsv = () => {
    downloadCsv(
      'yash-enterprises-orders.csv',
      [
        'Order Date',
        'Customer',
        'Segment',
        'Product',
        'Category',
        'Pack Size',
        'Quantity',
        'Liters',
        'Unit Price (INR)',
        'Total Amount (INR)',
        'Payment Status',
        'Delivery Status',
      ],
      filteredOrders.map((o) => [
        o.orderDate,
        o.customerName,
        o.customerSegment,
        o.productName,
        o.category,
        o.packSize,
        o.quantity,
        o.litersTotal,
        o.unitPrice,
        o.totalAmount,
        o.paymentStatus,
        o.deliveryStatus,
      ]),
    );
  };

  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    color: isDark ? '#F1F5F9' : '#0F172A',
    borderRadius: '8px',
    fontSize: '12px',
  };

  // Auth Readiness Gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Verifying Yash Enterprises owner session...
        </div>
      </div>
    );
  }

  // Unauthenticated -> Show Owner Phone + OTP Login
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 h-16 px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackToStorefront}
            aria-label={BUSINESS_CONTACT.brandName}
            className="inline-flex items-center shrink-0 cursor-pointer"
          >
            <BrandLogo size="md" />
          </button>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Storefront
          </button>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
          <OwnerPhoneLoginCard onGoogleOwnerSignIn={onSignIn} />
          <ThemeControls />
        </main>
      </div>
    );
  }

  // Signed in with non-owner account (e.g., Google storefront buyer or different phone)
  if (!isOwnerAuthorized) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 h-16 px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackToStorefront}
            aria-label={BUSINESS_CONTACT.brandName}
            className="inline-flex items-center shrink-0 cursor-pointer"
          >
            <BrandLogo size="md" />
          </button>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Storefront
          </button>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 lg:p-10">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400 mb-3">
              <Lock className="w-4 h-4" />
              Access Restricted · Owner Phone OTP Required
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mb-3">
              Customer Analytics is locked to the owner mobile number
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              You are currently signed in as{' '}
              <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {user.phoneNumber || user.email || 'a guest account'}
              </span>
              , which does not have owner permissions to view Yash Enterprises customer analytics.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              If you are a customer looking to place an order or request wholesale pricing, please
              return to the storefront or reach us on {BUSINESS_CONTACT.phoneDisplay}.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                }}
                className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign Out &amp; Verify as Owner
              </button>
              <button
                type="button"
                onClick={onBackToStorefront}
                className="py-2.5 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Return to Storefront
              </button>
            </div>
          </div>
          <ThemeControls />
        </main>
      </div>
    );
  }

  const navItems: { id: DashboardTab; label: string; icon: typeof BarChart3; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'orders', label: 'Orders Ledger', icon: Package, count: orders.length },
    {
      id: 'reorders',
      label: 'Reorder Alerts',
      icon: Clock,
      count: kpis.dueOrOverdueCount > 0 ? kpis.dueOrOverdueCount : undefined,
    },
    {
      id: 'inquiries',
      label: 'Wholesale Inquiries',
      icon: Inbox,
      count: inquiries.filter((i) => i.status === 'New').length || undefined,
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onBackToStorefront}
          aria-label={BUSINESS_CONTACT.brandName}
          className="inline-flex items-center cursor-pointer"
        >
          <BrandLogo size="sm" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Dashboard sections">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-brand-soft text-brand'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.count !== undefined && (
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Store className="w-4 h-4 shrink-0" />
            Public Storefront
          </button>
        </div>

        <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 px-2 space-y-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-medium text-slate-700 dark:text-slate-300">Direct Contact</div>
          <a
            href={getPhoneUrl()}
            className="flex items-center gap-1.5 font-mono hover:text-brand"
          >
            <Phone className="w-3 h-3 shrink-0" />
            {BUSINESS_CONTACT.phoneDisplay}
          </a>
          <a
            href={getMailtoUrl()}
            className="flex items-center gap-1.5 truncate hover:text-brand"
          >
            <Mail className="w-3 h-3 shrink-0" />
            <span className="truncate">{BUSINESS_CONTACT.email}</span>
          </a>
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
          >
            <MessageCircle className="w-3 h-3 shrink-0" />
            WhatsApp Desk
          </a>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <ThemeControls compact />

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="px-1 mb-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.displayName || 'Yash Enterprises Owner'}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
              {user.phoneNumber || user.email || BUSINESS_CONTACT.phoneDisplay}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-[2px]">
          <aside className="w-64 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800">
            {renderSidebarContent()}
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Workspace Header */}
        <header className="sticky top-0 z-20 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                Yash Enterprises
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setCustomerDraft(null);
                setCustomerModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Customer
            </button>
            <button
              type="button"
              disabled={customers.length === 0}
              onClick={() => {
                setOrderDefaultCustomerId(null);
                setOrderModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Record Order
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {/* Guarded One-Time Sample Data Banner */}
          {!dataLoading && customers.length === 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Start analyzing your Yash Enterprises customers
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                  Add your first kirana store, hospital, hotel, or distributor manually—or load 5
                  sample accounts and orders to preview revenue charts and reorder intelligence.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {!alreadySeeded && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleLoadSampleData}
                    className="px-4 py-2 text-xs font-semibold text-brand bg-brand-soft hover:bg-brand-soft-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomer(null);
                    setCustomerDraft(null);
                    setCustomerModalOpen(true);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Add First Customer
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4-Column Flat KPI Strip */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-6">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Revenue
                  </div>
                  {dataLoading ? (
                    <div className="h-8 w-28 bg-slate-100 dark:bg-slate-800 rounded mt-2 animate-pulse" />
                  ) : (
                    <>
                      <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
                        {formatINR(kpis.totalRevenue)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
                        Collected {formatINR(kpis.collectedRevenue)} · Due{' '}
                        <span
                          className={
                            kpis.pendingReceivables > 0
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : ''
                          }
                        >
                          {formatINR(kpis.pendingReceivables)}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="p-6">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Customers
                  </div>
                  {dataLoading ? (
                    <div className="h-8 w-20 bg-slate-100 dark:bg-slate-800 rounded mt-2 animate-pulse" />
                  ) : (
                    <>
                      <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
                        {kpis.activeCustomers}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Repeat buyer rate{' '}
                        <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                          {kpis.repeatRate}%
                        </span>{' '}
                        ({kpis.repeatBuyers} repeat)
                      </div>
                    </>
                  )}
                </div>

                <div className="p-6">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Liquid Volume Supplied
                  </div>
                  {dataLoading ? (
                    <div className="h-8 w-24 bg-slate-100 dark:bg-slate-800 rounded mt-2 animate-pulse" />
                  ) : (
                    <>
                      <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
                        {formatLiters(kpis.totalLiters)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
                        Across {kpis.orderCount} fulfilled &amp; active orders
                      </div>
                    </>
                  )}
                </div>

                <div className="p-6">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Reorder Follow-Ups
                  </div>
                  {dataLoading ? (
                    <div className="h-8 w-16 bg-slate-100 dark:bg-slate-800 rounded mt-2 animate-pulse" />
                  ) : (
                    <>
                      <div
                        className={`text-2xl font-mono font-semibold tabular-nums mt-1.5 ${
                          kpis.dueOrOverdueCount > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {kpis.dueOrOverdueCount}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveTab('reorders')}
                          className="text-brand hover:underline font-medium cursor-pointer"
                        >
                          Inspect reorder schedule →
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Monthly Revenue Chart */}
                <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <div className="mb-6">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Monthly Revenue by Formulation
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Comparing Phenyl, Power Toilet Cleaner, and Floor Cleaner sales (INR)
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monthlySeries}
                        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={chartGridColor}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: chartTickColor, fontSize: 12 }}
                          axisLine={{ stroke: chartGridColor }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: chartTickColor, fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                        />
                        <Tooltip
                          formatter={(value) => formatINR(Number(value ?? 0))}
                          contentStyle={tooltipStyle}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
                        <Bar
                          dataKey="phenylRevenue"
                          name="Phenyl (White & Black)"
                          fill={activeThemeMeta.chartPrimary}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="toiletCleanerRevenue"
                          name="Toilet Cleaner"
                          fill={activeThemeMeta.chartSecondary}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="floorCleanerRevenue"
                          name="Floor Cleaner"
                          fill="#64748B"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Buyer Segment Breakdown Chart */}
                <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Revenue by Customer Segment
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
                      Which buyer channels generate the highest sales volume
                    </p>
                  </div>

                  {segmentSeries.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                      Record orders to visualize segment demand.
                    </div>
                  ) : (
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={segmentSeries}
                          layout="vertical"
                          margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke={chartGridColor}
                            horizontal={false}
                          />
                          <XAxis
                            type="number"
                            tick={{ fill: chartTickColor, fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                          />
                          <YAxis
                            type="category"
                            dataKey="segment"
                            width={120}
                            tick={{ fill: chartTickColor, fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            formatter={(value) => formatINR(Number(value ?? 0))}
                            contentStyle={tooltipStyle}
                          />
                          <Bar
                            dataKey="revenue"
                            name="Revenue"
                            fill={activeThemeMeta.chartPrimary}
                            radius={[0, 4, 4, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Analytics Row */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Product Line Mix */}
                <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    Product Category Share
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                    Revenue and liter distribution across Yash Enterprises lines
                  </p>

                  <div className="space-y-4">
                    {categoryBreakdown.map((item) => (
                      <div key={item.category}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {item.category}
                          </span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {formatINR(item.revenue)} · {item.share}%
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand rounded-full transition-all duration-300"
                            style={{ width: `${item.share}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                          {formatLiters(item.liters)} · {item.orders} orders
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Customers by Lifetime Value */}
                <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Top Customers by Lifetime Value
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Click any buyer to inspect full digital profile and order history
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('customers')}
                      className="text-xs font-semibold text-brand hover:underline whitespace-nowrap cursor-pointer"
                    >
                      View All ({customers.length})
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-6">Customer</th>
                          <th className="py-3 px-4">Segment</th>
                          <th className="py-3 px-4 text-right">Volume</th>
                          <th className="py-3 px-4 text-right">Lifetime Spend</th>
                          <th className="py-3 px-6 text-right">Reorder Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                        {insights.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-10 text-center text-slate-500 dark:text-slate-400 text-sm"
                            >
                              No customer data yet.
                            </td>
                          </tr>
                        ) : (
                          [...insights]
                            .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend)
                            .slice(0, 6)
                            .map((item) => (
                              <tr
                                key={item.customer.id}
                                onClick={() => setSelectedCustomerId(item.customer.id)}
                                className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                              >
                                <td className="py-3 px-6">
                                  <div className="font-medium text-slate-900 dark:text-slate-100">
                                    {item.customer.businessName}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">
                                    {item.customer.name} · {item.customer.city}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                                  {item.customer.segment}
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                  {formatLiters(item.totalLiters)}
                                </td>
                                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {formatINR(item.lifetimeSpend)}
                                </td>
                                <td className="py-3 px-6 text-right text-xs font-medium">
                                  <span
                                    className={
                                      item.reorderHealth === 'Overdue'
                                        ? 'text-red-700 dark:text-red-400'
                                        : item.reorderHealth === 'Due Soon'
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : item.reorderHealth === 'Healthy'
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-slate-500 dark:text-slate-400'
                                    }
                                  >
                                    {item.reorderHealth}
                                  </span>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOMERS DIRECTORY */}
          {activeTab === 'customers' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search buyer, city, phone..."
                      className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                    />
                  </div>

                  <select
                    aria-label="Filter by segment"
                    value={segmentFilter}
                    onChange={(e) => setSegmentFilter(e.target.value as 'All' | CustomerSegment)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                  >
                    <option value="All">All Segments</option>
                    {CUSTOMER_SEGMENTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by reorder health"
                    value={healthFilter}
                    onChange={(e) => setHealthFilter(e.target.value as 'All' | ReorderHealth)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                  >
                    <option value="All">All Retention States</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Due Soon">Due Soon</option>
                    <option value="Healthy">Healthy</option>
                    <option value="No Orders">No Orders</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportCustomersCsv}
                  disabled={filteredInsights.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-6">Business &amp; Contact</th>
                      <th className="py-3 px-4">Segment / City</th>
                      <th className="py-3 px-4">Preferred Line</th>
                      <th className="py-3 px-4 text-right">Orders</th>
                      <th className="py-3 px-4 text-right">Total Litres</th>
                      <th className="py-3 px-4 text-right">Lifetime Spend</th>
                      <th className="py-3 px-4 text-right">Reorder Health</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {filteredInsights.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          No matching customers found.
                        </td>
                      </tr>
                    ) : (
                      filteredInsights.map((item) => (
                        <tr
                          key={item.customer.id}
                          onClick={() => setSelectedCustomerId(item.customer.id)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-6">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.customer.businessName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {item.customer.name} ·{' '}
                              <span className="font-mono">{item.customer.phone}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                            <div>{item.customer.segment}</div>
                            <div className="text-slate-400 dark:text-slate-500">
                              {item.customer.city}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                            {item.customer.preferredProduct}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {item.orderCount}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {formatLiters(item.totalLiters)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatINR(item.lifetimeSpend)}
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs font-medium">
                            <div
                              className={
                                item.reorderHealth === 'Overdue'
                                  ? 'text-red-700 dark:text-red-400'
                                  : item.reorderHealth === 'Due Soon'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : item.reorderHealth === 'Healthy'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {item.reorderHealth}
                            </div>
                            {item.lastOrderDate && (
                              <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                                Last {item.lastOrderDate}
                              </div>
                            )}
                          </td>
                          <td
                            className="py-3.5 px-6 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOrderDefaultCustomerId(item.customer.id);
                                setOrderModalOpen(true);
                              }}
                              className="text-xs font-semibold text-brand hover:underline mr-3 cursor-pointer"
                            >
                              + Order
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCustomer(item.customer);
                                setCustomerDraft(null);
                                setCustomerModalOpen(true);
                              }}
                              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: ORDERS LEDGER */}
          {activeTab === 'orders' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search customer, product, date..."
                      className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                    />
                  </div>

                  <select
                    aria-label="Filter orders by product category"
                    value={orderCategoryFilter}
                    onChange={(e) =>
                      setOrderCategoryFilter(e.target.value as 'All' | ProductCategory)
                    }
                    className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                  >
                    <option value="All">All Product Lines</option>
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter orders by payment status"
                    value={orderPaymentFilter}
                    onChange={(e) =>
                      setOrderPaymentFilter(e.target.value as 'All' | PaymentStatus)
                    }
                    className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                  >
                    <option value="All">All Payments</option>
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Partial">Partial</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  disabled={filteredOrders.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-6">Date</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Product &amp; Pack</th>
                      <th className="py-3 px-4 text-right">Qty / Volume</th>
                      <th className="py-3 px-4 text-right">Total (INR)</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Delivery</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          No orders match your current filters.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const deliveryLocked =
                          order.deliveryStatus === 'Delivered' ||
                          order.deliveryStatus === 'Cancelled';
                        return (
                          <tr
                            key={order.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3.5 px-6 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {order.orderDate}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {order.customerName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {order.customerSegment}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-slate-900 dark:text-slate-100">
                                {order.productName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {order.category} · {order.packSize}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {order.quantity} units · {order.litersTotal}L
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {formatINR(order.totalAmount)}
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Payment status for ${order.customerName}`}
                                value={order.paymentStatus}
                                disabled={order.deliveryStatus === 'Cancelled'}
                                onChange={(e) =>
                                  void updateOrderPayment(
                                    order.id,
                                    e.target.value as PaymentStatus,
                                  )
                                }
                                className={`text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:border-brand ${
                                  order.paymentStatus === 'Paid'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : order.paymentStatus === 'Pending'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <option value="Paid">Paid</option>
                                <option value="Partial">Partial</option>
                                <option value="Pending">Pending</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4">
                              {deliveryLocked ? (
                                <span
                                  className={`text-xs font-medium ${
                                    order.deliveryStatus === 'Delivered'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-red-700 dark:text-red-400'
                                  }`}
                                >
                                  {order.deliveryStatus}
                                </span>
                              ) : (
                                <select
                                  aria-label={`Delivery status for ${order.customerName}`}
                                  value={order.deliveryStatus}
                                  onChange={(e) =>
                                    void updateOrderDelivery(
                                      order.id,
                                      e.target.value as DeliveryStatus,
                                    )
                                  }
                                  className="text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:border-brand"
                                >
                                  <option value="Pending">Pending</option>
                                  <option value="Dispatched">Dispatched</option>
                                  <option value="Delivered">Delivered</option>
                                  <option value="Cancelled">Cancelled</option>
                                </select>
                              )}
                            </td>
                            <td className="py-3.5 px-6 text-right">
                              <button
                                type="button"
                                onClick={() => void removeOrder(order.id)}
                                className="text-xs font-medium text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: REORDER INTELLIGENCE */}
          {activeTab === 'reorders' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Digital Reorder Cycle Watchlist
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Automatically calculates when each buyer is due to restock phenyl or toilet
                  cleaner—follow up directly on WhatsApp or log a repeat order.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Preferred Product</th>
                      <th className="py-3 px-4 text-right">Cycle</th>
                      <th className="py-3 px-4 text-right">Last Order</th>
                      <th className="py-3 px-4 text-right">Next Expected</th>
                      <th className="py-3 px-6 text-right">Follow-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {reorderAlerts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          Add active customers to generate reorder predictions.
                        </td>
                      </tr>
                    ) : (
                      reorderAlerts.map((item) => (
                        <tr
                          key={item.customer.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="py-3.5 px-6 text-xs font-semibold whitespace-nowrap">
                            <span
                              className={
                                item.reorderHealth === 'Overdue'
                                  ? 'text-red-700 dark:text-red-400'
                                  : item.reorderHealth === 'Due Soon'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : item.reorderHealth === 'Healthy'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {item.reorderHealth}
                            </span>
                            {item.daysUntilReorder !== null && (
                              <div className="font-mono font-normal text-[11px] text-slate-500 dark:text-slate-400">
                                {item.daysUntilReorder < 0
                                  ? `${Math.abs(item.daysUntilReorder)}d overdue`
                                  : `in ${item.daysUntilReorder}d`}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomerId(item.customer.id)}
                              className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-brand cursor-pointer"
                            >
                              {item.customer.businessName}
                            </button>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                              {item.customer.phone} · {item.customer.city}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                            {item.customer.preferredProduct}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                            {item.customer.reorderCycleDays}d
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                            {item.lastOrderDate || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">
                            {item.nextExpectedDate || '—'}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <a
                                href={buildBuyerWhatsAppLink(
                                  item.customer.phone,
                                  item.customer.businessName,
                                  item.customer.preferredProduct,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-md transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                WhatsApp
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderDefaultCustomerId(item.customer.id);
                                  setOrderModalOpen(true);
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-md transition-colors cursor-pointer"
                              >
                                Log Order
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: WHOLESALE INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Storefront Wholesale Inquiries
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Bulk pricing requests submitted on the Yash Enterprises storefront. Convert
                    leads into tracked customers in one click.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onBackToStorefront}
                  className="text-xs font-semibold text-brand hover:underline whitespace-nowrap cursor-pointer"
                >
                  Open Storefront Form →
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-6">Buyer &amp; City</th>
                      <th className="py-3 px-4">Requirement</th>
                      <th className="py-3 px-4 text-right">Est. Monthly Vol.</th>
                      <th className="py-3 px-4">Lead Status</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {inquiries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          No storefront inquiries submitted yet.
                        </td>
                      </tr>
                    ) : (
                      inquiries.map((inq) => (
                        <tr
                          key={inq.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {inq.businessName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {inq.contactName} · <span className="font-mono">{inq.phone}</span> ·{' '}
                              {inq.city}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 max-w-xs">
                            {inq.productInterest}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatLiters(inq.estimatedLiters)}
                          </td>
                          <td className="py-3.5 px-4">
                            {inq.status === 'Closed' ? (
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                Closed
                              </span>
                            ) : (
                              <select
                                aria-label={`Status for ${inq.businessName}`}
                                value={inq.status}
                                onChange={(e) =>
                                  void updateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                                }
                                className="text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:border-brand"
                              >
                                <option value="New">New</option>
                                <option value="Contacted">Contacted</option>
                                <option value="Converted">Converted</option>
                                <option value="Closed">Closed</option>
                              </select>
                            )}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleConvertInquiryToCustomer(inq)}
                              className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                            >
                              Convert to Customer
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <CustomerModal
        open={customerModalOpen}
        editingCustomer={editingCustomer}
        initialDraft={customerDraft}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
          setCustomerDraft(null);
        }}
        onSave={handleSaveCustomer}
      />

      <OrderModal
        open={orderModalOpen}
        customers={customers}
        defaultCustomerId={orderDefaultCustomerId}
        onClose={() => {
          setOrderModalOpen(false);
          setOrderDefaultCustomerId(null);
        }}
        onSave={handleSaveOrder}
      />

      <CustomerDetailDrawer
        insight={selectedInsight}
        orders={orders}
        onClose={() => setSelectedCustomerId(null)}
        onEdit={() => {
          if (!selectedInsight) return;
          setEditingCustomer(selectedInsight.customer);
          setCustomerDraft(null);
          setCustomerModalOpen(true);
        }}
        onDelete={() => {
          if (!selectedInsight) return;
          setPendingDeleteCustomer(selectedInsight.customer);
        }}
        onRecordOrder={() => {
          if (!selectedInsight) return;
          setOrderDefaultCustomerId(selectedInsight.customer.id);
          setOrderModalOpen(true);
        }}
      />

      {/* Delete Customer Confirmation Dialog */}
      {pendingDeleteCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Delete {pendingDeleteCustomer.businessName}?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              This removes the customer profile from your Yash Enterprises directory. Past order
              entries will remain in the ledger unless deleted individually.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDeleteCustomer(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteCustomer()}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Delete Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
