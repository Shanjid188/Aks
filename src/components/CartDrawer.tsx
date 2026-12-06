import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/format';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  Sparkles,
  Truck,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Bi } from './Bi';
import { navigate } from '../lib/router';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized, fillTokens } from './Localized';

export const CartDrawer: React.FC = () => {
  const {
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    cart,
    removeFromCart,
    updateCartQuantity,
    cartSubtotal,
    cartDiscount,
    shippingFee,
    cartTotal,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    freeShippingThreshold,
    currency,
    clearCart,
  } = useStore();
  // Cart copy — Admin → Storefront → Shop UI (see src/data/siteContent.ts).
  const { content } = useSiteContent();
  const t = useLocalized();

  const [couponInput, setCouponInput] = useState('');
  if (!isCartDrawerOpen) return null;

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Free shipping math
  const amountNeededForFreeShipping = Math.max(0, freeShippingThreshold - cartSubtotal);
  const freeShippingProgress = Math.min(100, Math.round((cartSubtotal / freeShippingThreshold) * 100));

  // "Add ৳X more for Free Delivery" — the amount is bolded, so the sentence is
  // split around it. If an admin removes {amount} the sentence renders as typed.
  const amountLabel = formatPrice(amountNeededForFreeShipping, currency);
  const remainingLabel = fillTokens(t(content.cartFreeDeliveryRemaining, content.cartFreeDeliveryRemainingBn), {
    amount: amountLabel,
  });
  const [remainingBefore, remainingAfter] = remainingLabel.split(amountLabel);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCoupon(couponInput);
    if (res.success) {
      setCouponInput('');
    }
  };

  const handleProceedToCheckout = () => {
    setIsCartDrawerOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setIsCartDrawerOpen(false)}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
      />

      {/* Drawer Panel */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 26, stiffness: 300 }}
        className="relative w-full max-w-md bg-white h-full shadow-2xl z-10 flex flex-col justify-between overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#1E9A6C]" />
            <h2 className="font-black text-base text-neutral-900 tracking-tight">
              {t(content.cartBagTitle, content.cartBagTitleBn)} ({totalCartCount})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-neutral-400 hover:text-red-600 font-semibold transition-colors mr-2 cursor-pointer"
              >
                Empty
              </button>
            )}
            <button
              onClick={() => setIsCartDrawerOpen(false)}
              className="p-1.5 rounded-full hover:bg-neutral-200 text-neutral-500 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Free Shipping Progress Bar */}
        <div className="bg-amber-50/80 px-5 py-3 border-b border-amber-200/60">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-800 mb-1.5">
            <span className="flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#1E9A6C]" />
              {amountNeededForFreeShipping === 0 ? (
                <span className="text-emerald-700 font-black">
                  {t(content.cartFreeDeliveryUnlocked, content.cartFreeDeliveryUnlockedBn)}
                </span>
              ) : (
                <span>
                  {remainingBefore}
                  {remainingAfter !== undefined && (
                    <>
                      <strong className="text-[#1E9A6C]">{amountLabel}</strong>
                      {remainingAfter}
                    </>
                  )}
                </span>
              )}
            </span>
            <span className="text-neutral-500">{freeShippingProgress}%</span>
          </div>
          <div className="w-full h-1.5 bg-amber-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1E9A6C] rounded-full transition-all duration-500"
              style={{ width: `${freeShippingProgress}%` }}
            />
          </div>
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-brand-50 text-[#1E9A6C] rounded-full flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-neutral-900">{t(content.cartEmptyTitle, content.cartEmptyTitleBn)}</h3>
              <p className="text-xs text-neutral-500 mt-2 max-w-xs mx-auto">
                {t(content.cartEmptyHint, content.cartEmptyHintBn)}
              </p>
              <button
                onClick={() => setIsCartDrawerOpen(false)}
                className="mt-6 px-6 py-2.5 bg-[#1E9A6C] text-white text-xs font-bold rounded-full hover:bg-[#17835B] transition-colors cursor-pointer"
              >
                {t(content.cartContinue, content.cartContinueBn)}
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.cartItemId}
                className="flex gap-3.5 p-3 rounded-2xl bg-neutral-50 border border-neutral-200/80 relative"
              >
                {/* Image */}
                <img
                  src={item.selectedColor.image || item.product.images[0]}
                  alt={item.product.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-cover rounded-xl border border-neutral-200 shrink-0 bg-white"
                />

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400">
                        {item.product.brand}
                      </span>
                      <button
                        onClick={() => removeFromCart(item.cartItemId)}
                        className="text-neutral-400 hover:text-red-600 transition-colors p-0.5 cursor-pointer"
                        title={t(content.cartRemoveItem, content.cartRemoveItemBn)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h4 className="text-xs font-bold text-neutral-900 truncate">
                      {item.product.name}
                    </h4>

                    <div className="flex items-center gap-2 mt-1 text-[11px] text-neutral-500 font-medium">
                      Size: <strong className="text-neutral-800">{item.selectedSize.size}</strong>
                      <span>•</span>
                      <span className="truncate max-w-[100px]">{item.selectedColor.name}</span>
                    </div>
                  </div>

                  {/* Quantity Stepper & Price */}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-neutral-200/60">
                    <div className="flex items-center border border-neutral-300 rounded-lg bg-white p-0.5">
                      <button
                        onClick={() => updateCartQuantity(item.cartItemId, item.quantity - 1)}
                        className="p-1 hover:bg-neutral-100 text-neutral-600 rounded transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold text-neutral-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateCartQuantity(item.cartItemId, item.quantity + 1)}
                        className="p-1 hover:bg-neutral-100 text-neutral-600 rounded transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-xs font-black text-neutral-900">
                      {formatPrice(item.product.price * item.quantity, currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer with Promo Code & Checkout Totals */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-neutral-200 bg-neutral-50 space-y-4">
            {/* Promo Code Input */}
            <div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {fillTokens(t(content.cartCouponActive, content.cartCouponActiveBn), {
                        code: appliedCoupon.code,
                        description: t(appliedCoupon.description, appliedCoupon.descriptionBn || appliedCoupon.description),
                      })}
                    </span>
                  </div>
                  <button
                    onClick={removeCoupon}
                    className="text-red-600 hover:underline text-[11px] cursor-pointer"
                  >
                    {t(content.cartRemoveCoupon, content.cartRemoveCouponBn)}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={t(content.cartPromoPlaceholder, content.cartPromoPlaceholderBn)}
                      className="w-full pl-8 pr-3 py-2 bg-white text-xs rounded-xl border border-neutral-300 outline-none focus:border-[#1E9A6C] uppercase"
                    />
                    <Tag className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-neutral-900 text-white text-xs font-bold rounded-xl hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    {t(content.cartApplyCoupon, content.cartApplyCouponBn)}
                  </button>
                </form>
              )}
            </div>

            {/* Price Calculations */}
            <div className="space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>{t(content.cartSubtotal, content.cartSubtotalBn)}</span>
                <span className="font-bold text-neutral-900">{formatPrice(cartSubtotal, currency)}</span>
              </div>
              {cartDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>{t(content.cartCouponDiscount, content.cartCouponDiscountBn)}</span>
                  <span>-{formatPrice(cartDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{t(content.cartEstimatedShipping, content.cartEstimatedShippingBn)}</span>
                <span className="font-bold text-neutral-900">
                  {shippingFee === 0 ? (
                    <span className="text-emerald-700">{t(content.cartShippingFree, content.cartShippingFreeBn)}</span>
                  ) : (
                    formatPrice(shippingFee, currency)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm font-black text-neutral-900 pt-2 border-t border-neutral-200">
                <span>{t(content.cartTotalAmount, content.cartTotalAmountBn)}</span>
                <span className="text-base text-[#1E9A6C]">{formatPrice(cartTotal, currency)}</span>
              </div>
            </div>

            {/* Checkout Action Button */}
            <button
              onClick={handleProceedToCheckout}
              className="w-full py-4 px-6 bg-[#1E9A6C] hover:bg-[#17835B] text-white font-extrabold text-sm rounded-2xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t(content.cartProceedToCheckout, content.cartProceedToCheckoutBn)}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
