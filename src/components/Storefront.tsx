import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Lock,
  Mail,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND_IMAGES, CATALOG_PRODUCTS } from '../data/catalog';
import {
  BUSINESS_CONTACT,
  getMailtoUrl,
  getPhoneUrl,
  getWhatsAppUrl,
} from '../data/contact';
import { formatINR } from '../lib/analytics';
import { createWholesaleInquiry, isAuthorizedOwnerUser } from '../lib/firestoreService';
import {
  SCHEMA_LIMITS,
  type CartItem,
  type CatalogProduct,
  type ProductCategory,
} from '../types/business';
import { BrandLogo } from './BrandLogo';
import { ProductImage } from './ProductImage';
import { ThemeControls } from './ThemeControls';

interface StorefrontProps {
  user: User | null;
  onOpenAnalytics: () => void;
  onSignIn: () => Promise<void>;
}

type FilterOption = 'All' | ProductCategory;

export function Storefront({ user, onOpenAnalytics, onSignIn }: StorefrontProps) {
  const [categoryFilter, setCategoryFilter] = useState<FilterOption>('All');
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Wholesale Quote Inquiry Form state
  const [contactName, setContactName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [productInterest, setProductInterest] = useState(
    'Pine White Phenyl 5L & Power Blue Toilet Cleaner 500ml',
  );
  const [estimatedLiters, setEstimatedLiters] = useState(120);
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [quoteStatus, setQuoteStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [quoteMessage, setQuoteMessage] = useState('');

  const filteredProducts =
    categoryFilter === 'All'
      ? CATALOG_PRODUCTS
      : CATALOG_PRODUCTS.filter((p) => p.category === categoryFilter);

  const totalCartUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartLiters = cart.reduce(
    (sum, item) => sum + item.product.liters * item.quantity,
    0,
  );
  const totalCartAmount = cart.reduce((sum, item) => {
    const unitRate =
      item.quantity >= item.product.minWholesaleQty
        ? item.product.wholesalePrice
        : item.product.retailPrice;
    return sum + unitRate * item.quantity;
  }, 0);

  const addToCart = (product: CatalogProduct, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + qty } : i,
        );
      }
      return [...prev, { product, quantity: qty }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const buildCartMessageText = (): string => {
    const lines = cart.map((i) => {
      const rate =
        i.quantity >= i.product.minWholesaleQty
          ? i.product.wholesalePrice
          : i.product.retailPrice;
      return `- ${i.product.name} (${i.product.packSize}) x ${i.quantity} = ${formatINR(rate * i.quantity)}`;
    });
    return `Hello Yash Enterprises,\n\nI would like a wholesale quote for:\n${lines.join('\n')}\n\nTotal Volume: ${totalCartLiters.toFixed(1)}L\nEstimated Subtotal: ${formatINR(totalCartAmount)}`;
  };

  const buildCartWhatsAppUrl = (): string => {
    if (cart.length === 0) return getWhatsAppUrl();
    return getWhatsAppUrl(buildCartMessageText());
  };

  const buildCartEmailUrl = (): string => {
    if (cart.length === 0) return getMailtoUrl();
    return getMailtoUrl(
      `Wholesale Quote Request (${totalCartUnits} units) — Yash Enterprises`,
      buildCartMessageText(),
    );
  };

  const handleTransferCartToQuote = () => {
    if (cart.length === 0) return;
    const summary = cart
      .map((i) => `${i.product.name} (${i.product.packSize}) x ${i.quantity}`)
      .join(', ')
      .slice(0, SCHEMA_LIMITS.productInterestMax);
    setProductInterest(summary);
    setEstimatedLiters(Math.max(1, Math.round(totalCartLiters)));
    setCartOpen(false);
    const el = document.getElementById('wholesale-inquiry');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteMessage('');

    if (!contactName.trim() || !businessName.trim() || !city.trim()) {
      setQuoteStatus('error');
      setQuoteMessage('Please fill in your name, business name, and city.');
      return;
    }

    const cleanPhone = phone.trim();
    if (
      cleanPhone.length < SCHEMA_LIMITS.phoneMin ||
      !SCHEMA_LIMITS.phonePattern.test(cleanPhone)
    ) {
      setQuoteStatus('error');
      setQuoteMessage('Please provide a valid contact phone number.');
      return;
    }

    if (!user) {
      setSubmittingQuote(true);
      try {
        await onSignIn();
      } catch {
        setQuoteStatus('error');
        setQuoteMessage(
          'Sign-in was cancelled. Sign in with Google to save your inquiry directly to Yash Enterprises.',
        );
      } finally {
        setSubmittingQuote(false);
      }
      return;
    }

    setSubmittingQuote(true);
    try {
      await createWholesaleInquiry(user.uid, {
        contactName,
        businessName,
        phone: cleanPhone,
        city,
        productInterest,
        estimatedLiters,
      });
      setQuoteStatus('saved');
      setQuoteMessage(
        'Thank you! Your wholesale inquiry has been sent to Yash Enterprises. Our team will reach out shortly on your phone number.',
      );
      setContactName('');
      setBusinessName('');
      setPhone('');
      setCity('');
      setCart([]);
    } catch (err) {
      setQuoteStatus('error');
      setQuoteMessage(err instanceof Error ? err.message : 'Unable to submit inquiry.');
    } finally {
      setSubmittingQuote(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Official Yash Enterprises Brand Logo */}
          <a
            href="#top"
            aria-label={BUSINESS_CONTACT.brandName}
            className="inline-flex items-center whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
          </a>

          {/* Zone 2: 4 Clean Single-Line Customer Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#products"
              className="hover:text-brand transition-colors whitespace-nowrap shrink-0"
            >
              Products
            </a>
            <a
              href="#standards"
              className="hover:text-brand transition-colors whitespace-nowrap shrink-0"
            >
              Standards
            </a>
            <a
              href="#wholesale-inquiry"
              className="hover:text-brand transition-colors whitespace-nowrap shrink-0"
            >
              Wholesale
            </a>
            <a
              href="#contact"
              className="hover:text-brand transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action — Owner Portal */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              Owner Portal
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Hero Split + Theme & Direct Contact Strip + Quantitative Proof */}
        <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-6 lg:px-8 pt-6 pb-12 lg:pt-8 lg:pb-16">
            {/* Hero Utility Row: Direct Contact & Theme Controls (outside Header) */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-8 mb-8 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <a
                  href={getPhoneUrl()}
                  className="inline-flex items-center gap-1.5 hover:text-brand transition-colors font-mono tabular-nums font-semibold"
                >
                  <Phone className="w-3.5 h-3.5 text-brand shrink-0" />
                  Call {BUSINESS_CONTACT.phoneDisplay}
                </a>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <a
                  href={getMailtoUrl()}
                  className="inline-flex items-center gap-1.5 hover:text-brand transition-colors font-semibold"
                >
                  <Mail className="w-3.5 h-3.5 text-brand shrink-0" />
                  {BUSINESS_CONTACT.email}
                </a>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  WhatsApp Direct
                </a>
              </div>

              <ThemeControls />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-brand mb-4">
                    Direct Hygiene Manufacturing &amp; Institutional Supply
                  </p>
                  <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.08] mb-5">
                    Hospital-grade phenyl and toilet cleaners, formulated for lasting hygiene.
                  </h1>
                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
                    Yash Enterprises manufactures concentrated pine white phenyl, thick blue cling
                    toilet cleaners, and industrial black disinfectant for kirana stores, hospitals,
                    hotels, and regional distributors—backed by digital customer ordering and
                    reorder analytics.
                  </p>

                  <div className="flex flex-wrap items-center gap-3.5">
                    <a
                      href="#products"
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Explore Formulations
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Order on WhatsApp
                    </a>
                  </div>
                </div>

                <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Factory-Direct GST Billing</span>
                  <span aria-hidden="true">·</span>
                  <span>Batch-Tested Viscosity &amp; pH</span>
                  <span aria-hidden="true">·</span>
                  <span>500ml Retail to 20L Commercial Drums</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
                  <ProductImage
                    src={BRAND_IMAGES.heroRange}
                    alt="Yash Enterprises pine white phenyl, cobalt blue toilet cleaner, and 5-litre commercial jerrycan lineup"
                    title="Yash Enterprises Product Lineup"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4-Column Full-Width Quantitative Proof Strip */}
            <div className="mt-12 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
              <div>
                <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  99.9%
                </div>
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                  Germ-Kill Efficacy
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Verified across every pine &amp; acidic batch
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  4 Sizes
                </div>
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                  500ml · 1L · 5L · 20L
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Retail bottles to institutional bulk drums
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  24 hrs
                </div>
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                  Wholesale Dispatch
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Scheduled route delivery for repeat buyers
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  28%
                </div>
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
                  Avg. Retailer Margin
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Direct factory slabs for kirana &amp; stockists
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Featured Product Catalog */}
        <section id="products" className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Core Cleaning Formulations
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-xl">
                Consistent emulsion density, leak-proof HDPE packaging, and transparent retail and
                wholesale slabs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Interactive Category Filter Segmented Control */}
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-lg"
                role="tablist"
                aria-label="Filter products by category"
              >
                {(
                  [
                    'All',
                    'White Phenyl',
                    'Toilet Cleaner',
                    'Black Phenyl',
                    'Floor Cleaner',
                  ] as FilterOption[]
                ).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === tab}
                    onClick={() => setCategoryFilter(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === tab
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-brand" />
                Quote Bag ({totalCartUnits})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product) => {
              const inCart = cart.find((i) => i.product.id === product.id);
              return (
                <article
                  key={product.id}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-slate-700"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="block w-full aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden text-left cursor-pointer"
                  >
                    <ProductImage
                      src={product.image}
                      alt={`${product.name} ${product.packSize}`}
                      title={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{product.packSize}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{product.sku}</span>
                      </div>

                      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug mb-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="text-left hover:text-brand transition-colors cursor-pointer"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">
                        {product.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-baseline justify-between gap-4 mb-4">
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Wholesale ({product.minWholesaleQty}+)
                          </div>
                          <div className="text-lg font-mono font-semibold tabular-nums text-brand">
                            {formatINR(product.wholesalePrice)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Retail MRP</div>
                          <div className="text-sm font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                            {formatINR(product.retailPrice)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => addToCart(product, product.minWholesaleQty)}
                          className="flex-1 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {inCart
                            ? `Added (${inCart.quantity}) · Add Bulk`
                            : `Add ${product.minWholesaleQty} Bulk`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Specs
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 3: Quality Standards, Direct Contact & Wholesale Inquiry */}
        <section
          id="standards"
          className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
              {/* Left: Quality Lab & 3 Editorial Standards */}
              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mb-3">
                    Formulation discipline that builds repeat buyers
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
                    Every batch blended at Yash Enterprises undergoes viscosity, active-acid, and
                    pine-emulsion stability checks before sealing so retailers and facility teams
                    receive identical performance every single month.
                  </p>

                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[16/9] mb-8 bg-slate-100 dark:bg-slate-800">
                    <ProductImage
                      src={BRAND_IMAGES.qualityLab}
                      alt="Yash Enterprises hygiene formulation and quality testing laboratory"
                      title="Quality Assurance Laboratory"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  <div className="py-4">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      01. High-Viscosity Cling Toilet Disinfectant
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Formulated to coat vertical ceramic surfaces longer than watery alternatives,
                      removing mineral scale and bacteria in one application.
                    </p>
                  </div>
                  <div className="py-4">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      02. Non-Separating White Pine Emulsion
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Balanced emulsifier blend keeps bottles uniform milky-white on retail shelves
                      for 18 months without oil-layer separation.
                    </p>
                  </div>
                  <div className="py-4">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      03. Digital Customer &amp; Reorder Intelligence
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Track every buyer's preferred pack size, monthly liter volume, payment
                      credit cycle, and upcoming restock date inside the Yash Enterprises portal.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right: Direct Contact Channels + Live Wholesale Inquiry Form */}
              <div id="wholesale-inquiry" className="lg:col-span-6 flex flex-col justify-between gap-6">
                {/* Direct Contact Desk */}
                <div
                  id="contact"
                  className="bg-[#F8FAFC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
                >
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    Contact Yash Enterprises Directly
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    Reach our order desk by phone, WhatsApp, or email for instant rate slabs.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <a
                      href={getPhoneUrl()}
                      className="flex flex-col p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-lg transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        <Phone className="w-3.5 h-3.5 text-brand" />
                        Direct Call
                      </span>
                      <span className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {BUSINESS_CONTACT.phoneDisplay}
                      </span>
                    </a>

                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col p-3.5 bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 hover:border-emerald-300 dark:hover:border-emerald-700 rounded-lg transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp Direct
                      </span>
                      <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                        Chat Now →
                      </span>
                    </a>

                    <a
                      href={getMailtoUrl()}
                      className="flex flex-col p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-lg transition-colors min-w-0"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        <Mail className="w-3.5 h-3.5 text-brand" />
                        Direct Email
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {BUSINESS_CONTACT.email}
                      </span>
                    </a>
                  </div>
                </div>

                {/* Wholesale Quote Form */}
                <div className="bg-[#F8FAFC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex-1">
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-50 mb-2">
                    Request Factory Wholesale Pricing
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                    Submit your shop, hospital, hotel, or distributorship requirement. Inquiries
                    flow straight into the Yash Enterprises Customer Analytics dashboard.
                  </p>

                  {quoteStatus === 'saved' && (
                    <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-sm text-emerald-900 dark:text-emerald-200">
                      <div className="flex items-center gap-2 font-semibold mb-1">
                        <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        Wholesale Inquiry Recorded
                      </div>
                      <p className="text-emerald-800 dark:text-emerald-300">{quoteMessage}</p>
                      {isAuthorizedOwnerUser(user) && (
                        <button
                          type="button"
                          onClick={onOpenAnalytics}
                          className="mt-3 text-xs font-semibold text-brand hover:underline cursor-pointer"
                        >
                          Review in Owner Portal →
                        </button>
                      )}
                    </div>
                  )}

                  {quoteStatus === 'error' && quoteMessage && (
                    <div className="mb-6 p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-sm text-red-800 dark:text-red-300">
                      {quoteMessage}
                    </div>
                  )}

                  <form onSubmit={handleSubmitQuote} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Your Name
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={SCHEMA_LIMITS.nameMax}
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Full name"
                          className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Shop / Business / Hospital Name
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={SCHEMA_LIMITS.businessNameMax}
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Organization name"
                          className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Phone / WhatsApp Number
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={SCHEMA_LIMITS.phoneMax}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 95052 44584"
                          className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          City / District
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={SCHEMA_LIMITS.cityMax}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g. Hyderabad, Pune"
                          className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Products &amp; Pack Sizes Needed
                      </label>
                      <textarea
                        rows={2}
                        required
                        maxLength={SCHEMA_LIMITS.productInterestMax}
                        value={productInterest}
                        onChange={(e) => setProductInterest(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Estimated Monthly Requirement (Litres)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        required
                        value={estimatedLiters}
                        onChange={(e) => setEstimatedLiters(Math.max(1, Number(e.target.value)))}
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingQuote}
                      className="w-full py-3 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {submittingQuote
                        ? 'Processing...'
                        : user
                          ? 'Submit Wholesale Inquiry'
                          : 'Sign in with Google to Submit Inquiry'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer with Official Logo, Direct Contacts & Theme Switch */}
      <footer className="bg-[#F8FAFC] dark:bg-slate-950 py-10 pb-24 sm:pb-12">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <BrandLogo size="sm" />
              <span>Phenyl, Toilet Cleaner &amp; Institutional Hygiene Supply</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
              <a
                href={getPhoneUrl()}
                className="inline-flex items-center gap-1.5 font-mono hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-brand" />
                {BUSINESS_CONTACT.phoneDisplay}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={getMailtoUrl()}
                className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-brand" />
                {BUSINESS_CONTACT.email}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
              <a href="#products" className="hover:text-slate-900 dark:hover:text-slate-100">
                Catalog
              </a>
              <a href="#wholesale-inquiry" className="hover:text-slate-900 dark:hover:text-slate-100">
                Bulk Supply
              </a>
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                Owner Login
              </button>
            </div>
            <ThemeControls compact />
          </div>
        </div>
      </footer>

      {/* Compact Direct Contact Dock: Call, Email & WhatsApp */}
      <div
        aria-label="Direct contact actions"
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 p-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg"
      >
        <a
          href={getPhoneUrl()}
          aria-label={`Call Yash Enterprises at ${BUSINESS_CONTACT.phoneDisplay}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <Phone className="w-3.5 h-3.5 text-brand shrink-0" />
          Call
        </a>
        <a
          href={getMailtoUrl()}
          aria-label={`Email Yash Enterprises at ${BUSINESS_CONTACT.email}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
        >
          <Mail className="w-3.5 h-3.5 text-brand shrink-0" />
          Email
        </a>
        <a
          href={getWhatsAppUrl()}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with Yash Enterprises on WhatsApp"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          WhatsApp
        </a>
      </div>

      {/* Product Specification Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden shadow-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="bg-slate-100 dark:bg-slate-800 min-h-[260px]">
                <ProductImage
                  src={selectedProduct.image}
                  alt={selectedProduct.name}
                  title={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedProduct.category} · {selectedProduct.packSize}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product details"
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h3
                    id="product-detail-title"
                    className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-3"
                  >
                    {selectedProduct.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">
                    {selectedProduct.summary}
                  </p>

                  <dl className="space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Active Formulation</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {selectedProduct.activeSpec}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Dilution / Usage</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {selectedProduct.dilutionRatio}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Recommended Buyers</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {selectedProduct.idealFor}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-baseline justify-between mb-2">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Wholesale ({selectedProduct.minWholesaleQty}+ units)
                      </div>
                      <div className="text-xl font-mono font-semibold tabular-nums text-brand">
                        {formatINR(selectedProduct.wholesalePrice)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Retail Price</div>
                      <div className="text-sm font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300">
                        {formatINR(selectedProduct.retailPrice)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(selectedProduct, selectedProduct.minWholesaleQty);
                      setSelectedProduct(null);
                      setCartOpen(true);
                    }}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors cursor-pointer"
                  >
                    Add {selectedProduct.minWholesaleQty} Units to Quote Bag
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <a
                      href={getPhoneUrl()}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5 text-brand" />
                      Call
                    </a>
                    <a
                      href={getMailtoUrl(
                        `Price Inquiry: ${selectedProduct.name} (${selectedProduct.packSize})`,
                        `Hello Yash Enterprises,\n\nPlease share wholesale pricing and delivery terms for ${selectedProduct.name} (${selectedProduct.packSize}).`,
                      )}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5 text-brand" />
                      Email
                    </a>
                    <a
                      href={getWhatsAppUrl(
                        `Hello Yash Enterprises, please share wholesale rates for ${selectedProduct.name} (${selectedProduct.packSize}).`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Quote / Order Bag Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full flex flex-col border-l border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Wholesale Quote Bag
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-3" />
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Your quote bag is empty
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                    Add phenyl or toilet cleaner packs from the catalog to build a bulk pricing
                    request.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {cart.map((item) => {
                    const isWholesale = item.quantity >= item.product.minWholesaleQty;
                    const unitRate = isWholesale
                      ? item.product.wholesalePrice
                      : item.product.retailPrice;
                    return (
                      <li
                        key={item.product.id}
                        className="py-4 flex items-start justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.product.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.product.packSize} · {formatINR(unitRate)}/unit (
                            {isWholesale ? 'Wholesale' : 'Retail'})
                          </div>
                          <div className="flex items-center gap-2 mt-3">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, -1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-sm font-mono tabular-nums w-10 text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, -item.quantity)}
                              aria-label="Remove item"
                              className="ml-2 p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                          {formatINR(unitRate * item.quantity)}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Total Volume</span>
                  <span className="font-mono tabular-nums font-medium">
                    {totalCartLiters.toFixed(1)} Litres
                  </span>
                </div>
                <div className="flex items-center justify-between text-base font-semibold text-slate-900 dark:text-slate-100 pb-1">
                  <span>Estimated Subtotal</span>
                  <span className="font-mono tabular-nums text-brand">
                    {formatINR(totalCartAmount)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleTransferCartToQuote}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors cursor-pointer"
                >
                  Proceed to Wholesale Quote Form
                </button>
                <a
                  href={buildCartWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send Order Bag on WhatsApp
                </a>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={getPhoneUrl()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-brand" />
                    Call Direct
                  </a>
                  <a
                    href={buildCartEmailUrl()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-brand" />
                    Email Quote
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
