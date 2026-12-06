import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/format';
import { Link, useRouter } from '../lib/router';
import { ShoppingBag, Trash2, Minus, Plus, Tag, ArrowRight, Truck } from 'lucide-react';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized, fillTokens } from '../components/Localized';
import { eraseDetailsByRestoreCode, fetchRestoredCart } from '../lib/checkoutSession';

/**
 * `/cart?restore=<code>` (sent by the shop on WhatsApp to shoppers who opted
 * in): puts the saved items back in the bag and lets the shopper erase the
 * contact details they shared.
 */
function RestoreCartNotice() {
  const { query, navigate } = useRouter();
  const { products, cart, addToCart } = useStore();
  const [code] = useState(() => query.get('restore'));
  const [state, setState] = useState<{ kind: 'loading' | 'restored' | 'missing' | 'erased' | 'error'; count?: number }>({ kind: 'loading' });
  const done = useRef(false);

  useEffect(() => {
    if (!code || done.current || products.length === 0) return;
    done.current = true;
    // Drop the code from the address bar so it isn't shared or bookmarked.
    navigate('/cart', { replace: true });
    fetchRestoredCart(code)
      .then(({ items }) => {
        let count = 0;
        for (const it of items) {
          const product = products.find((p) => p.sku === it.sku);
          if (!product) continue;
          const color = product.colors.find((c) => c.name === it.color) ?? product.colors[0];
          const size = product.sizes.find((z) => z.size === it.size) ?? product.sizes[0];
          const already = cart.some((c) => c.product.id === product.id && (c.selectedSize?.size ?? '') === (size?.size ?? '') && c.selectedColor?.name === color?.name);
          if (!already) addToCart(product, color, size, it.quantity);
          count++;
        }
        setState({ kind: 'restored', count });
      })
      .catch(() => setState({ kind: 'missing' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, products.length]);

  if (!code || state.kind === 'loading') return null;
  const erase = () =>
    eraseDetailsByRestoreCode(code)
      .then(() => setState({ kind: 'erased' }))
      .catch(() => setState({ kind: 'error' }));
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-700 flex flex-wrap items-center gap-x-4 gap-y-2">
        {state.kind === 'restored' && (
          <>
            <span className="font-semibold">
              {state.count ? `We've put ${state.count} saved item(s) back in your bag.` : 'The items you saved are no longer available.'}
            </span>
            <button onClick={erase} className="ml-auto text-[11px] font-bold text-neutral-500 underline hover:text-neutral-900 cursor-pointer">
              Forget my contact details
            </button>
          </>
        )}
        {state.kind === 'missing' && <span>This cart link is no longer available.</span>}
        {state.kind === 'erased' && <span className="font-semibold text-emerald-700">Done — your phone number and email have been erased. We won't send you cart reminders.</span>}
        {state.kind === 'error' && <span className="text-red-700">Something went wrong. Please try again.</span>}
      </div>
    </div>
  );
}

/** Dedicated cart page at /cart. */
export const CartPage: React.FC = () => (
  <>
    <RestoreCartNotice />
    <CartContents />
  </>
);

const CartContents: React.FC = () => {
  // Cart copy — Admin → Storefront → Shop UI (see src/data/siteContent.ts).
  const { content } = useSiteContent();
  const t = useLocalized();
  const {
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    cartSubtotal,
    cartDiscount,
    cartTotal,
    shippingFee,
    freeShippingThreshold,
    currency,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
  } = useStore();
  const { navigate } = useRouter();
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCoupon(couponInput.trim());
    setCouponMsg({ ok: res.success, text: res.message });
    if (res.success) setCouponInput('');
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 bg-brand-50 text-[#1E9A6C] rounded-full flex items-center justify-center mx-auto mb-5">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-black text-neutral-900">{t(content.cartEmptyTitle, content.cartEmptyTitleBn)}</h1>
        <p className="text-sm text-neutral-500 mt-2">{t(content.cartEmptyHint, content.cartEmptyHintBn)}</p>
        <Link
          to="/products"
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-[#1E9A6C] text-white text-xs font-bold rounded-full hover:bg-[#17835B] transition-colors"
        >
          {t(content.cartContinue, content.cartContinueBn)} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* __CART_HEAD__ */}
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-black text-neutral-900">{t(content.cartPageTitle, content.cartPageTitleBn)}</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {totalCartCount}{' '}
            {totalCartCount === 1
              ? t(content.cartItemOne, content.cartItemOneBn)
              : t(content.cartItemMany, content.cartItemManyBn)}
          </p>
        </div>
        <button
          onClick={clearCart}
          className="text-xs font-bold text-neutral-400 hover:text-[#1E9A6C] transition-colors cursor-pointer"
        >
          Clear cart
        </button>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Items */}
        <div className="lg:col-span-2">
          <ul className="divide-y divide-neutral-100 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
            {cart.map((item) => (
              <li key={item.cartItemId} className="p-4 sm:p-5 flex gap-4">
                <Link to={`/products/${item.product.slug}`} className="shrink-0">
                  <img
                    src={item.product.images[0] || item.selectedColor.image}
                    alt={item.product.name}
                    className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl object-cover bg-neutral-100"
                    loading="lazy"
                  />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/products/${item.product.slug}`}
                        className="text-sm font-bold text-neutral-900 hover:text-[#1E9A6C] transition-colors line-clamp-2"
                      >
                        {item.product.name}
                      </Link>
                      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-neutral-500">
                        {item.selectedColor?.hex && (
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-neutral-200 inline-block"
                            style={{ backgroundColor: item.selectedColor.hex }}
                            title={item.selectedColor.name}
                          />
                        )}
                        <span>{item.selectedColor?.name}</span>
                        {item.selectedSize?.size && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span>{fillTokens(t(content.cartSizeBadge, content.cartSizeBadgeBn), { size: item.selectedSize.size })}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.cartItemId)}
                      className="p-1.5 rounded-lg text-neutral-300 hover:text-[#1E9A6C] hover:bg-red-50 transition-colors cursor-pointer"
                      aria-label={t(content.cartRemoveItem, content.cartRemoveItemBn)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-3">
                    <div className="inline-flex items-center border border-neutral-200 rounded-full">
                      <button
                        onClick={() => updateCartQuantity(item.cartItemId, item.quantity - 1)}
                        className="p-2 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                        aria-label={t(content.cartDecreaseQty, content.cartDecreaseQtyBn)}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold text-neutral-900">{item.quantity}</span>
                      <button
                        onClick={() => updateCartQuantity(item.cartItemId, item.quantity + 1)}
                        className="p-2 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                        aria-label={t(content.cartIncreaseQty, content.cartIncreaseQtyBn)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-black text-neutral-900">
                      {formatPrice(item.product.price * item.quantity, currency)}
                    </p>
                  </div>

                </div>
              </li>
            ))}
          </ul>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 mt-4 text-xs font-bold text-neutral-500 hover:text-[#1E9A6C] transition-colors"
          >
            {t(content.cartContinue, content.cartContinueBn)}
          </Link>
        </div>
        {/* __CART_SUMMARY__ */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 lg:sticky lg:top-24">
            <h2 className="text-sm font-black text-neutral-900 mb-4">{t(content.cartOrderSummary, content.cartOrderSummaryBn)}</h2>
            {/* __CART_SUMMARY_ROWS__ */}
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <dt>{t(content.cartSubtotal, content.cartSubtotalBn)}</dt>
                <dd className="font-semibold text-neutral-900">{formatPrice(cartSubtotal, currency)}</dd>
              </div>
              {cartDiscount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>{t(content.cartDiscountShort, content.cartDiscountShortBn)}{appliedCoupon ? ` (${appliedCoupon.code})` : ''}</dt>
                  <dd className="font-semibold">−{formatPrice(cartDiscount, currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <dt>{t(content.cartDeliveryShort, content.cartDeliveryShortBn)}</dt>
                <dd className="font-semibold text-neutral-900">
                  {shippingFee === 0 ? (
                    <span className="text-emerald-600 font-bold">
                      {t(content.cartDeliveryFreeWord, content.cartDeliveryFreeWordBn)}
                    </span>
                  ) : (
                    formatPrice(shippingFee, currency)
                  )}
                </dd>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex justify-between">
                <dt className="font-black text-neutral-900">{t(content.cartTotalShort, content.cartTotalShortBn)}</dt>
                <dd className="text-base font-black text-[#1E9A6C]">{formatPrice(cartTotal, currency)}</dd>
              </div>
            </dl>

            {/* __CART_COUPON__ */}
            {appliedCoupon ? (
              <div className="mt-4 flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
                <span className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                  <Tag className="w-3.5 h-3.5" /> {appliedCoupon.code}
                </span>
                <button
                  onClick={removeCoupon}
                  className="text-xs font-bold text-emerald-700 hover:text-red-600 cursor-pointer"
                >
                  {t(content.cartRemoveCoupon, content.cartRemoveCouponBn)}
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="mt-4 flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t(content.cartCouponPlaceholder, content.cartCouponPlaceholderBn)}
                  aria-label={t(content.cartCouponPlaceholder, content.cartCouponPlaceholderBn)}
                  className="flex-1 min-w-0 text-xs font-semibold rounded-lg border border-neutral-200 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E9A6C]/30 focus:border-[#1E9A6C]"
                />
                <button
                  type="submit"
                  className="text-xs font-black rounded-lg px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer"
                >
                  {t(content.cartApplyCoupon, content.cartApplyCouponBn)}
                </button>
              </form>
            )}
            {couponMsg && (
              <p className={`mt-2 text-[11px] font-bold ${couponMsg.ok ? 'text-emerald-600' : 'text-red-500'}`}>
                {couponMsg.text}
              </p>
            )}

            <Link
              to="/checkout"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1E9A6C] text-white text-xs font-black rounded-full hover:bg-[#17835B] transition-colors"
            >
              {t(content.cartProceedToCheckout, content.cartProceedToCheckoutBn)} <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400">
              <Truck className="w-3.5 h-3.5" />{' '}
              {fillTokens(t(content.cartFreeDeliveryNote, content.cartFreeDeliveryNoteBn), {
                amount: formatPrice(freeShippingThreshold, currency),
              })}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
};
