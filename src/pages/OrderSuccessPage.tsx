import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useRouter, matchRoute, Link } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/format';
import type { Order } from '../types';
import {
  CheckCircle2,
  XCircle,
  Package,
  Truck,
  Loader2,
  SearchX,
  Copy,
  Check,
  Download,
  Printer,
} from 'lucide-react';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized, fillTokens } from '../components/Localized';
import { orderStatusLabel } from '../data/siteContent';
import { dataLoader, DEFAULT_STORE_INFO, type StoreInfo } from '../lib/dataLoader';
import { downloadOrderSlip, formatOrderDate, PAYMENT_LABELS } from '../lib/orderSlip';

/**
 * Dedicated order-confirmation page at /order-success/:id.
 * The ID comes from the URL path (with a legacy ?id= fallback) and the order
 * is loaded from local state first, then from the backend so the page
 * survives a refresh and works even after the cart has been cleared.
 */
export function OrderSuccessPage() {
  const { path, query } = useRouter();
  const { getOrderById, fetchOrderById } = useStore();
  // Page copy lives in Admin → Storefront → Orders & tracking (src/data/siteContent.ts).
  const { content } = useSiteContent();
  const t = useLocalized();
  const reduceMotion = useReducedMotion();

  const pathId = matchRoute('/order-success/:id', path)?.id ?? '';
  const id = pathId || query.get('id') || '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<StoreInfo>(DEFAULT_STORE_INFO);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    dataLoader.loadStoreInfo().then(setStore).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      // 1) Instant: the order just placed lives in local state (also persisted
      //    to localStorage, so a refresh in the same browser finds it here).
      const local = getOrderById(id);
      if (local && !cancelled) {
        setOrder(local);
        setLoading(false);
        return;
      }
      // 2) Backend: survives refreshes and works for guest checkout too.
      const fetched = await fetchOrderById(id);
      if (!cancelled) {
        setOrder(fetched);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center">
        <Loader2 className="w-8 h-8 text-[#1E9A6C] animate-spin mx-auto" />
        <p className="mt-4 text-sm text-neutral-500">
          {t(content.orderSuccessLoading, content.orderSuccessLoadingBn)}
        </p>
      </div>
    );
  }

  /* ── Not found ── */
  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="w-16 h-16 bg-brand-50 text-[#1E9A6C] rounded-full flex items-center justify-center mx-auto mb-4">
          <SearchX className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-black text-neutral-900">
          {t(content.orderSuccessNotFoundTitle, content.orderSuccessNotFoundTitleBn)}
        </h1>
        <p className="mt-2 text-sm text-neutral-500 max-w-md mx-auto">
          {t(content.orderSuccessNotFoundBody, content.orderSuccessNotFoundBodyBn)}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/track-order"
            className="px-6 py-2.5 bg-[#1E9A6C] hover:bg-[#17835B] text-white text-xs font-black rounded-full transition-colors"
          >
            {t(content.orderSuccessTrackCta, content.orderSuccessTrackCtaBn)}
          </Link>
          <Link
            to="/products"
            className="px-6 py-2.5 border border-neutral-300 hover:border-neutral-400 text-neutral-700 text-xs font-bold rounded-full transition-colors"
          >
            {t(content.cartContinue, content.cartContinueBn)}
          </Link>
        </div>
      </div>
    );
  }

  /* ── Success ── */
  const addr = order.shippingAddress;
  const isCancelled = order.status === 'cancelled';

  // "…keep your tracking code AKS-BD-XXXX handy…" — the code stays bold, so the
  // sentence is split around it (same pattern as the cart's free-delivery line).
  const nextNote = fillTokens(t(content.orderSuccessNextNote, content.orderSuccessNextNoteBn), {
    code: order.trackingCode,
  });
  const [nextBefore, nextAfter] = order.trackingCode
    ? nextNote.split(order.trackingCode)
    : [nextNote, ''];

  const firstName = (addr?.fullName ?? '').trim().split(/\s+/)[0];
  const paymentLabel = PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the code is still visible to copy by hand */
    }
  };

  const onDownload = async () => {
    setDownloading(true);
    try {
      await downloadOrderSlip(order, store);
    } catch {
      window.print(); // fall back to the browser's Save-as-PDF
    } finally {
      setDownloading(false);
    }
  };

  const label = 'text-[11px] font-semibold uppercase tracking-wider text-neutral-400';

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      {/* ── Heading ── */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="no-print text-center"
      >
        <div
          className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${
            isCancelled ? 'bg-neutral-100 text-neutral-500' : 'bg-emerald-50 text-emerald-600'
          }`}
        >
          {isCancelled ? <XCircle className="w-7 h-7" /> : <CheckCircle2 className="w-7 h-7" />}
        </div>
        <h1 className="mt-5 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
          {isCancelled
            ? t(content.orderSuccessCancelledTitle, content.orderSuccessCancelledTitleBn)
            : firstName
              ? `Thank you, ${firstName}`
              : t(content.orderSuccessTitle, content.orderSuccessTitleBn)}
        </h1>
        <p className="mt-2 text-sm text-neutral-500 max-w-md mx-auto leading-relaxed">
          {isCancelled
            ? t(content.orderSuccessThanks, content.orderSuccessThanksBn)
            : 'Your order has been placed successfully. We’ll contact you shortly to confirm it.'}
        </p>
      </motion.div>

      {/* ── Order slip (what Print / Save PDF sends to the printer) ── */}
      <div className="print-area mt-8 bg-white border border-neutral-200 rounded-2xl">
        {/* Store + date — mainly for the printed copy */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-neutral-100">
          <p className="text-sm font-bold text-neutral-900 truncate">{store.name}</p>
          <p className="text-xs text-neutral-500 shrink-0">{formatOrderDate(order.createdAt)}</p>
        </div>

        {/* Key details */}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 sm:px-6 py-5 border-b border-neutral-100">
          <div className="min-w-0">
            <dt className={label}>{t(content.orderIdLabel, content.orderIdLabelBn)}</dt>
            <dd className="mt-1 text-sm font-semibold text-neutral-900 break-all">
              {order.orderNumber || order.id}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className={label}>{t(content.orderTrackingLabel, content.orderTrackingLabelBn)}</dt>
            <dd className="mt-1 flex items-center gap-1.5">
              <span className="text-sm font-semibold text-neutral-900 break-all">{order.trackingCode}</span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Copy tracking code"
                className="no-print shrink-0 p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className={label}>{t(content.orderStatusLabel, content.orderStatusLabelBn)}</dt>
            <dd className="mt-1">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isCancelled ? 'text-red-600' : 'text-neutral-900'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isCancelled ? 'bg-red-500' : 'bg-amber-500'}`}
                />
                {orderStatusLabel(content, t, order.status)}
              </span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className={label}>Estimated delivery</dt>
            <dd className="mt-1 text-sm font-semibold text-neutral-900">
              {order.estimatedDelivery || '2–5 days'}
            </dd>
          </div>
        </dl>

        {/* Items */}
        <ul className="px-5 sm:px-6 py-2 divide-y divide-neutral-100 border-b border-neutral-100">
          {order.items.map((item) => {
            const variant = [item.selectedColor?.name, item.selectedSize?.size].filter(Boolean).join(' · ');
            return (
              <li key={item.cartItemId} className="flex items-center gap-3 py-3">
                <div className="w-12 h-12 rounded-lg bg-neutral-100 overflow-hidden shrink-0">
                  {item.product.images?.[0] ? (
                    <img
                      src={item.product.images[0]}
                      alt={item.product.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-300">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-900 truncate">{item.product.name}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {variant && `${variant} · `}
                    {fillTokens(t(content.orderItemQty, content.orderItemQtyBn), {
                      count: String(item.quantity),
                    })}
                  </p>
                </div>
                <p className="text-sm font-semibold text-neutral-900 shrink-0">
                  {formatPrice(item.product.price * item.quantity, 'BDT')}
                </p>
              </li>
            );
          })}
        </ul>

        {/* Totals */}
        <div className="px-5 sm:px-6 py-4 space-y-2 text-sm border-b border-neutral-100">
          <div className="flex justify-between text-neutral-600">
            <span>{t(content.cartSubtotal, content.cartSubtotalBn)}</span>
            <span>{formatPrice(order.subtotal, 'BDT')}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>{t(content.cartDiscountShort, content.cartDiscountShortBn)}</span>
              <span>−{formatPrice(order.discount, 'BDT')}</span>
            </div>
          )}
          <div className="flex justify-between text-neutral-600">
            <span>{t(content.orderDeliveryCharge, content.orderDeliveryChargeBn)}</span>
            <span>
              {order.shippingFee === 0
                ? t(content.cartDeliveryFreeWord, content.cartDeliveryFreeWordBn)
                : formatPrice(order.shippingFee, 'BDT')}
            </span>
          </div>
          <div className="flex justify-between items-baseline pt-3 mt-1 border-t border-neutral-100">
            <span className="font-semibold text-neutral-900">{t(content.cartTotalShort, content.cartTotalShortBn)}</span>
            <span className="text-lg font-bold text-neutral-900">{formatPrice(order.total, 'BDT')}</span>
          </div>
        </div>

        {/* Delivery + payment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 px-5 sm:px-6 py-5">
          <div className="min-w-0">
            <p className={label}>{t(content.orderDeliveryAddress, content.orderDeliveryAddressBn)}</p>
            <p className="mt-1.5 text-sm text-neutral-700 leading-relaxed">
              <span className="font-medium text-neutral-900">{addr?.fullName}</span>
              <br />
              {addr?.phone}
              <br />
              {[addr?.streetAddress, addr?.thana, addr?.district, addr?.division, addr?.postalCode]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
          <div className="min-w-0">
            <p className={label}>{t(content.orderSuccessPaymentLabel, content.orderSuccessPaymentLabelBn)}</p>
            <p className="mt-1.5 text-sm font-medium text-neutral-900">{paymentLabel}</p>
            <p className="mt-0.5 text-xs text-neutral-500 leading-relaxed">
              {order.paymentMethod === 'cod'
                ? t(content.orderSuccessCodNote, content.orderSuccessCodNoteBn)
                : order.paymentReference
                  ? `Reference: ${order.paymentReference} — we'll verify it shortly.`
                  : 'We will confirm your payment shortly.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Slip actions ── */}
      <div className="no-print mt-3 flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={onDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-60"
        >
          {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          Download slip
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> Print
        </button>
      </div>

      {/* ── Next step ── */}
      {!isCancelled && (
        <p className="no-print mt-6 text-center text-xs text-neutral-500 leading-relaxed max-w-md mx-auto">
          {nextBefore}
          <span className="font-semibold text-neutral-800">{order.trackingCode}</span>
          {nextAfter}
        </p>
      )}

      {/* ── CTAs ── */}
      <div className="no-print mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          to="/track-order"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-neutral-900 hover:bg-black text-white text-sm font-semibold rounded-full transition-colors"
        >
          <Truck className="w-4 h-4" /> {t(content.orderSuccessTrackCta, content.orderSuccessTrackCtaBn)}
        </Link>
        <Link
          to="/products"
          className="w-full sm:w-auto px-6 py-3 border border-neutral-300 hover:border-neutral-400 text-neutral-700 text-sm font-semibold rounded-full transition-colors text-center"
        >
          {t(content.cartContinue, content.cartContinueBn)}
        </Link>
      </div>
    </div>
  );
}
