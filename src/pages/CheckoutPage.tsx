import React, { useEffect, useRef, useState } from 'react';
import {
  itemFromCartItem,
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
} from '../lib/tracking';
import { useStore } from '../context/StoreContext';
import { CART_REMINDER_CONSENT_TEXT, syncCheckoutSession, withdrawReminderConsent } from '../lib/checkoutSession';
import { formatPrice } from '../utils/format';
import { isFreeDeliveryCoupon } from '../utils/coupons';
import { maxOrderableQty } from '../utils/stock';
import { apiErrorMessage } from '../api';
import { navigate } from '../lib/router';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized, fillTokens } from '../components/Localized';
import type { Order } from '../types';
import type { BdDivision } from '../data/bdLocations';
import { SearchableSelect } from '../components/SearchableSelect';
import {
  Banknote,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';

/** Bangladeshi mobile numbers: starts 01, second digit 3-9, then 8 more digits. */
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
const PHONE_ERROR_MESSAGE =
  'Please enter a valid Bangladeshi mobile number — সঠিক বাংলাদেশি মোবাইল নম্বর দিন (01712345678)।';

// Delivery zones and payment methods come from Admin -> Settings (see src/data/checkout.ts);
// the values in DEFAULT_CHECKOUT_CONFIG are the fallback used while settings load.

const inputClass =
  'w-full pl-9 pr-3 py-2.5 text-sm border border-neutral-300 rounded-xl outline-none focus:border-[#1E9A6C] transition-colors';
const labelClass = 'block text-xs font-bold text-neutral-700 mb-1.5';

/** Dhaka-district upazilas outside the city — couriers price these as sub-Dhaka. */
const DHAKA_OUTER_UPAZILAS = new Set(['Savar', 'Dhamrai', 'Keraniganj', 'Nawabganj', 'Dohar']);
const SUB_DHAKA_DISTRICTS = new Set(['Gazipur', 'Narayanganj']);

/** Suggested delivery zone id for an address (the shopper can still change it). */
function suggestZoneId(district: string, thana: string): string {
  if (district === 'Dhaka') return thana && DHAKA_OUTER_UPAZILAS.has(thana) ? 'sub_dhaka' : 'inside_dhaka';
  if (SUB_DHAKA_DISTRICTS.has(district)) return 'sub_dhaka';
  return 'outside_dhaka';
}

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    freeShippingThreshold,
    cartDiscount,
    appliedCoupon,
    currency,
    createOrder,
  } = useStore();

  // Address form — starts empty; never pre-fill customer identity.
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [thana, setThana] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  // Delivery zones + payment methods come from Admin → Settings through the
  // shared settings context; the default config is used until that arrives.
  const { checkout: checkoutConfig } = useSiteContent();
  const { content } = useSiteContent();
  // Checkout copy — Admin → Storefront → Shop UI (see src/data/siteContent.ts).
  const t = useLocalized();
  const [deliveryMethod, setDeliveryMethod] = useState(checkoutConfig.zones[0].id);
  const [paymentMethodId, setPaymentMethodId] = useState(checkoutConfig.paymentMethods[0].id);
  const [paymentReference, setPaymentReference] = useState('');

  useEffect(() => {
    // Once the configured zones/methods arrive, keep the current selection valid.
    setDeliveryMethod((current) =>
      checkoutConfig.zones.some((z) => z.id === current) ? current : checkoutConfig.zones[0].id
    );
    setPaymentMethodId((current) =>
      checkoutConfig.paymentMethods.some((m) => m.id === current) ? current : checkoutConfig.paymentMethods[0].id
    );
  }, [checkoutConfig]);

  // ── Address pickers: Division → District → Thana/Upazila → Postcode ──
  // The location list (~55 KB) is loaded only when checkout opens.
  const [geo, setGeo] = useState<BdDivision[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    import('../data/bdLocations').then((m) => {
      if (!cancelled) setGeo(m.BD_LOCATIONS);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const divisionRow = geo?.find((d) => d[0] === division);
  const districtRow = divisionRow?.[2].find((d) => d[0] === district);
  const areaRow = districtRow?.[2].find((a) => a[0] === thana);
  const divisionOptions = (geo ?? []).map(([n, bn]) => ({ value: n, label: n, hint: bn }));
  const districtOptions = (divisionRow?.[2] ?? []).map(([n, bn]) => ({ value: n, label: n, hint: bn }));
  const thanaOptions = (districtRow?.[2] ?? []).map(([n, bn]) => ({ value: n, label: n, hint: bn }));
  const postcodeOptions = (areaRow?.[2] ?? []).map(([code, office]) => ({ value: code, label: code, hint: office }));
  // A postcode we filled in ourselves may be replaced; one the shopper typed is kept.
  const postcodeWasSuggested = useRef(false);
  const [zoneAutoFor, setZoneAutoFor] = useState<string | null>(null);
  const [addressError, setAddressError] = useState(false);

  const applySuggestedZone = (dist: string, area: string) => {
    const id = suggestZoneId(dist, area);
    if (checkoutConfig.zones.some((z) => z.id === id)) {
      setDeliveryMethod(id);
      setZoneAutoFor(area || dist);
    }
  };
  const clearPostcodeIfSuggested = () => {
    if (postcodeWasSuggested.current) {
      setPostalCode('');
      postcodeWasSuggested.current = false;
    }
  };
  const onDivisionChange = (v: string) => {
    if (v === division) return;
    setDivision(v);
    setDistrict('');
    setThana('');
    clearPostcodeIfSuggested();
  };
  const onDistrictChange = (v: string) => {
    if (v === district) return;
    setDistrict(v);
    setThana('');
    clearPostcodeIfSuggested();
    applySuggestedZone(v, '');
  };
  const onThanaChange = (v: string) => {
    setThana(v);
    setAddressError(false);
    applySuggestedZone(district, v);
    const first = districtRow?.[2].find((a) => a[0] === v)?.[2][0]?.[0];
    if (first && (postalCode === '' || postcodeWasSuggested.current)) {
      setPostalCode(first);
      postcodeWasSuggested.current = true;
    } else if (!first) {
      clearPostcodeIfSuggested();
    }
  };

  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Delivery-zone math — totals computed here so the charged amount always
  // matches what the customer sees on this screen.
  const isFreeShip =
    cart.length > 0 &&
    (isFreeDeliveryCoupon(appliedCoupon) || cartSubtotal >= freeShippingThreshold);
  const activeZone = checkoutConfig.zones.find((z) => z.id === deliveryMethod) ?? checkoutConfig.zones[0];
  const zoneShipping = isFreeShip ? 0 : activeZone.fee;
  const selectedPayment =
    checkoutConfig.paymentMethods.find((m) => m.id === paymentMethodId) ?? checkoutConfig.paymentMethods[0];
  const orderTotal = Math.max(0, cartSubtotal - cartDiscount + zoneShipping);

  // Tracking: goods value after the coupon (shipping is reported on Purchase).
  const checkoutSnapshot = () => ({
    items: cart.map((item) => itemFromCartItem(item)),
    value: Math.max(0, cartSubtotal - cartDiscount),
    coupon: appliedCoupon?.code,
  });
  // begin_checkout / InitiateCheckout once per visit to this page (the ref
  // survives StrictMode's double effect and re-renders).
  const beganCheckout = useRef(false);
  useEffect(() => {
    if (beganCheckout.current || cart.length === 0) return;
    beganCheckout.current = true;
    trackBeginCheckout(checkoutSnapshot());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length]);
  // Abandoned-cart analytics: sync the (anonymous) cart while on checkout.
  // Contact details go along only if the shopper ticks the reminder opt-in.
  const [remindMe, setRemindMe] = useState(false);
  const reminderPhone = phone.trim();
  const reminderContact = remindMe && BD_PHONE_REGEX.test(reminderPhone) ? { phone: reminderPhone, email: email.trim() || undefined } : undefined;
  const cartKey = cart.map((c) => `${c.product.sku}:${c.quantity}:${c.selectedSize?.size ?? ''}:${c.selectedColor?.name ?? ''}`).join('|');
  useEffect(() => {
    if (cart.length === 0) return;
    const timer = window.setTimeout(() => void syncCheckoutSession(cart, reminderContact), 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, reminderContact?.phone, reminderContact?.email]);
  const onRemindMeChange = (checked: boolean) => {
    setRemindMe(checked);
    if (!checked) void withdrawReminderConsent();
  };
  const reportedShipping = useRef('');
  const reportedPayment = useRef('');

  // Empty-cart guard — never allow checkout without items.
  if (cart.length === 0) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-neutral-100 flex items-center justify-center">
          <Truck className="w-7 h-7 text-neutral-400" />
        </div>
        <h1 className="mt-5 text-xl font-black text-neutral-900 tracking-tight">{t(content.cartEmptyTitle, content.cartEmptyTitleBn)}</h1>
        <p className="mt-1.5 text-sm text-neutral-500">{t(content.checkoutEmptyHint, content.checkoutEmptyHintBn)}</p>
        <button
          onClick={() => navigate('/products')}
          className="mt-6 py-3 px-6 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    // Real validation (not just HTML `required`) for the customer phone number.
    if (!BD_PHONE_REGEX.test(phone.trim())) {
      setPhoneError(PHONE_ERROR_MESSAGE);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // The pickers must hold real choices from the list, not stray typed text.
    if (!divisionRow || !districtRow || !areaRow) {
      setAddressError(true);
      setOrderError('Please choose your division, district and thana / upazila from the lists.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // Guard: ignore accidental double-clicks while an order is being placed.
    if (isPlacingOrder) return;
    // A manual transfer needs its transaction ID before the order can be taken.
    if (selectedPayment.manual && !paymentReference.trim()) {
      setOrderError(`${selectedPayment.label} needs the transaction ID from your payment.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsPlacingOrder(true);
    setOrderError(null);
    // Pre-flight: the API refuses a tracked product with no units left, so catch
    // it here with a clear, per-item message and keep the cart intact.
    const shortOnStock = cart.find((item) => item.quantity > maxOrderableQty(item));
    if (shortOnStock) {
      const left = maxOrderableQty(shortOnStock);
      setOrderError(
        left <= 0
          ? `${shortOnStock.product.name} is out of stock right now. Please remove it from your bag.`
          : `Only ${left} left of ${shortOnStock.product.name} — please lower the quantity in your bag to continue.`
      );
      setIsPlacingOrder(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // The shopper has submitted valid delivery + payment details. Report each
    // step once per choice, so a retry after an API error does not repeat it.
    const snapshot = checkoutSnapshot();
    if (reportedShipping.current !== deliveryMethod) {
      reportedShipping.current = deliveryMethod;
      trackAddShippingInfo({ ...snapshot, shippingTier: activeZone.label });
    }
    if (reportedPayment.current !== selectedPayment.id) {
      reportedPayment.current = selectedPayment.id;
      trackAddPaymentInfo({ ...snapshot, paymentType: selectedPayment.id });
    }
    try {
      const newOrder = await createOrder({
        items: cart,
        shippingAddress: {
          fullName,
          phone,
          email,
          division,
          district,
          thana,
          streetAddress,
          postalCode,
          deliveryInstructions,
        },
        deliveryMethod,
        paymentMethod: selectedPayment.id as Order['paymentMethod'],
        paymentReference: selectedPayment.manual ? paymentReference.trim() : undefined,
        subtotal: cartSubtotal,
        discount: cartDiscount,
        shippingFee: zoneShipping,
        couponApplied: appliedCoupon || undefined,
        total: orderTotal,
        estimatedDelivery: 'Delivery time will be confirmed after your order is placed.',
      });
      navigate(`/order-success/${newOrder.id}`);
    } catch (e) {
      // Honest failure: keep the page, keep the cart, let the customer retry —
      // and show the reason the API gave (stock, delivery area, payment method…).
      setOrderError(
        apiErrorMessage(e, "We couldn't place your order right now. Please try again.")
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsPlacingOrder(false);
    }
  };
  /* __CHECKOUT_FORM__ */
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-black text-neutral-900 tracking-tight">Checkout</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Delivery address ঠিকানা — please double-check before placing your order.
      </p>

      {orderError && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {orderError}
        </div>
      )}

      <form id="checkout-form" onSubmit={handlePlaceOrder} className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* ── Left: delivery info + area + payment ── */}
        <div className="lg:col-span-2 space-y-8">
          {/* Delivery Information */}
          <section className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6">
            <h2 className="text-sm font-black text-neutral-900 tracking-tight flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#1E9A6C]" /> {t(content.checkoutDeliveryHeading, content.checkoutDeliveryHeadingBn)}
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="co-name" className={labelClass}>{t(content.checkoutFullName, content.checkoutFullNameBn)}</label>
                <div className="relative">
                  <User className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id="co-name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t(content.checkoutNamePlaceholder, content.checkoutNamePlaceholderBn)} className={inputClass} />
                </div>
              </div>
              <div>
                <label htmlFor="co-phone" className={labelClass}>Mobile Number মোবাইল নম্বর</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); if (phoneError) setPhoneError(null); }}
                    placeholder="01XXXXXXXXX"
                    className={`${inputClass} ${phoneError ? 'border-red-400 bg-red-50/40' : ''}`}
                  />
                </div>
                {phoneError && <p className="mt-1.5 text-[11px] font-semibold text-red-600">{phoneError}</p>}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="co-email" className={labelClass}>{t(content.checkoutEmailLabel, content.checkoutEmailLabelBn)}</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input id="co-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@email.com" className={inputClass} />
                </div>
              </div>
              <div className="sm:col-span-2">
                {/* Optional, unticked by default — nothing is stored for reminders unless ticked. */}
                <label htmlFor="co-remind" className="flex items-start gap-2.5 text-xs text-neutral-600 cursor-pointer">
                  <input
                    id="co-remind"
                    type="checkbox"
                    checked={remindMe}
                    onChange={(e) => onRemindMeChange(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#1E9A6C] shrink-0"
                  />
                  <span>
                    {CART_REMINDER_CONSENT_TEXT}
                    {remindMe && !BD_PHONE_REGEX.test(reminderPhone) && (
                      <span className="block text-[11px] text-neutral-400 mt-0.5">Add your mobile number above to receive the reminder.</span>
                    )}
                  </span>
                </label>
              </div>
              {/* Searchable cascade: Division → District → Thana/Upazila → Postcode */}
              <div>
                <label htmlFor="co-division" className={labelClass}>{t(content.checkoutDivision, content.checkoutDivisionBn)}</label>
                <SearchableSelect
                  id="co-division"
                  required
                  value={division}
                  onChange={onDivisionChange}
                  options={divisionOptions}
                  placeholder={geo ? 'Search division…' : 'Loading…'}
                  disabled={!geo}
                  invalid={addressError && !divisionRow}
                />
              </div>
              <div>
                <label htmlFor="co-district" className={labelClass}>{t(content.checkoutDistrict, content.checkoutDistrictBn)}</label>
                <SearchableSelect
                  id="co-district"
                  required
                  value={district}
                  onChange={onDistrictChange}
                  options={districtOptions}
                  placeholder="Search district…"
                  disabled={!divisionRow}
                  disabledHint="Choose a division first"
                  invalid={addressError && !districtRow}
                />
              </div>
              <div>
                <label htmlFor="co-thana" className={labelClass}>Thana / Upazila থানা / উপজেলা</label>
                <SearchableSelect
                  id="co-thana"
                  required
                  value={thana}
                  onChange={onThanaChange}
                  options={thanaOptions}
                  placeholder="Search thana / upazila…"
                  disabled={!districtRow}
                  disabledHint="Choose a district first"
                  invalid={addressError && !areaRow}
                />
              </div>
              <div>
                <label htmlFor="co-postal" className={labelClass}>{t(content.checkoutPostal, content.checkoutPostalBn)}</label>
                <SearchableSelect
                  id="co-postal"
                  allowCustom
                  inputMode="numeric"
                  value={postalCode}
                  onChange={(v) => {
                    setPostalCode(v);
                    postcodeWasSuggested.current = false;
                  }}
                  options={postcodeOptions}
                  placeholder={postcodeOptions.length ? 'Pick or type postcode' : 'e.g. 1205'}
                />
                {postcodeWasSuggested.current && postalCode && (
                  <p className="mt-1 text-[11px] text-neutral-400">Suggested for {thana} — change it if yours differs.</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="co-street" className={labelClass}>Street Address ঠিকানা</label>
                <input id="co-street" type="text" required value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} placeholder={t(content.checkoutStreetPlaceholder, content.checkoutStreetPlaceholderBn)} className={`${inputClass} pl-3.5`} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="co-note" className={labelClass}>{t(content.checkoutNote, content.checkoutNoteBn)}</label>
                <textarea
                  id="co-note"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  rows={2}
                  placeholder={t(content.checkoutNotePlaceholder, content.checkoutNotePlaceholderBn)}
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl outline-none focus:border-[#1E9A6C] resize-none"
                />
              </div>
            </div>
          </section>
          {/* __CHECKOUT_AREA_PAYMENT__ */}
          <section className="bg-white rounded-2xl border border-neutral-200 p-5">
            <h2 className="text-sm font-black text-neutral-900 flex items-center gap-2 mb-4">
              <Truck className="w-4 h-4 text-[#1E9A6C]" /> {t(content.checkoutAreaPaymentHeading, content.checkoutAreaPaymentHeadingBn)}
            </h2>

            {/* Free-delivery nudge */}
            {isFreeShip ? (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> You've unlocked FREE delivery on this order!
              </div>
            ) : (
              cartSubtotal < freeShippingThreshold && (
                <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5">
                  <p className="text-xs text-amber-900">
                    Add <strong>{formatPrice(freeShippingThreshold - cartSubtotal, currency)}</strong> more for{' '}
                    <strong>FREE delivery</strong>
                  </p>
                  <div className="mt-2 h-1.5 rounded-full bg-amber-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${Math.min(100, (cartSubtotal / freeShippingThreshold) * 100)}%` }}
                    />
                  </div>
                </div>
              )
            )}

            {/* Delivery zones — simple rows, the price is the hero */}
            <div className="space-y-2.5 mb-6" role="radiogroup" aria-label="Delivery area">
              {checkoutConfig.zones.map((zone) => {
                const selected = deliveryMethod === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setDeliveryMethod(zone.id);
                      setZoneAutoFor(null);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-brand-500 bg-brand-50 shadow-sm'
                        : 'border-neutral-200 bg-white hover:border-neutral-300'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                        selected ? 'border-brand-500' : 'border-neutral-300'
                      }`}
                    >
                      {selected && <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-bold text-neutral-900">
                        {zone.label}
                        {zone.labelBn && <span className="block sm:inline sm:ml-1.5 text-xs sm:text-sm font-medium text-neutral-500">{zone.labelBn}</span>}
                      </span>
                      {selected && zoneAutoFor && (
                        <span className="block text-[11px] text-brand-500 mt-0.5">Auto-selected for {zoneAutoFor}</span>
                      )}
                    </span>
                    {isFreeShip ? (
                      <span className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-black text-white">
                        FREE
                      </span>
                    ) : (
                      <span
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-black ${
                          selected ? 'bg-brand-500 text-white' : 'bg-neutral-100 text-neutral-800'
                        }`}
                      >
                        {formatPrice(zone.fee, currency)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Payment method — only methods the merchant has enabled & configured */}
            <div className="space-y-2.5">
              {checkoutConfig.paymentMethods.map((method) => {
                const selected = method.id === paymentMethodId;
                return (
                  <div key={method.id}>
                    <button
                      type="button"
                      onClick={() => setPaymentMethodId(method.id)}
                      className={`w-full text-left rounded-xl border-2 p-3 flex items-center gap-3 transition-colors cursor-pointer ${
                        selected ? 'border-[#1E9A6C] bg-brand-50' : 'border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#1E9A6C]' : 'border-neutral-300'
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#1E9A6C]" />}
                      </span>
                      <span className="flex-1">
                        <span className="block text-xs font-bold text-neutral-900">{method.label}</span>
                        <span className="block text-[11px] text-neutral-500">
                          {method.manual ? method.labelBn || 'Send the money first, then add the transaction ID' : method.labelBn || 'Pay when your order arrives'}
                        </span>
                      </span>
                      <Banknote className="w-4 h-4 text-[#1E9A6C]" />
                    </button>

                    {selected && method.manual && (
                      <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                        <p className="text-[11px] font-bold text-amber-900">
                          Send {formatPrice(orderTotal, currency)} to:
                        </p>
                        <p className="text-xs text-amber-900 whitespace-pre-line break-words">{method.instructions}</p>
                        <label className="block text-[11px] font-bold text-amber-900" htmlFor="payment-reference">
                          Transaction ID (TrxID)
                        </label>
                        <input
                          id="payment-reference"
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder="e.g. 8N7A2K4LQ9"
                          className="w-full px-3 py-2.5 text-sm border border-amber-300 rounded-xl outline-none focus:border-[#1E9A6C] bg-white"
                        />
                        <p className="text-[10px] text-amber-800">
                          Your order stays unpaid until our team verifies the transfer.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

        </div>
        {/* __CHECKOUT_SUMMARY__ */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 lg:sticky lg:top-20">
            <h2 className="text-sm font-black text-neutral-900 mb-4">{t(content.cartOrderSummary, content.cartOrderSummaryBn)}</h2>

            {/* Line items */}
            <ul className="divide-y divide-neutral-100 mb-4">
              {cart.map((item) => (
                <li key={item.cartItemId} className="py-2.5 flex items-start gap-3">
                  <img
                    src={item.product.images[0] || item.selectedColor.image}
                    alt={item.product.name}
                    className="w-12 h-14 rounded-lg object-cover bg-neutral-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-neutral-900 truncate">{item.product.name}</p>
                    <p className="text-[10px] text-neutral-400">
                      {item.selectedColor?.name ?? 'Default'}
                      {item.selectedSize?.size ? ` · ${item.selectedSize.size}` : ''} · ×{item.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-neutral-900 shrink-0">
                    {formatPrice(item.product.price * item.quantity, currency)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Totals */}
            <dl className="space-y-2 text-xs border-t border-neutral-100 pt-3">
              <div className="flex justify-between text-neutral-600">
                <dt>{t(content.cartSubtotal, content.cartSubtotalBn)}</dt>
                <dd className="font-semibold text-neutral-900">{formatPrice(cartSubtotal, currency)}</dd>
              </div>
              {cartDiscount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>{t(content.cartDiscountShort, content.cartDiscountShortBn)}</dt>
                  <dd className="font-semibold">−{formatPrice(cartDiscount, currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <dt>{t(content.cartDeliveryShort, content.cartDeliveryShortBn)} ({activeZone.label})</dt>
                <dd className="font-semibold text-neutral-900">
                  {zoneShipping === 0 ? (
                    <span className="text-emerald-600 font-bold">
                      {t(content.cartDeliveryFreeWord, content.cartDeliveryFreeWordBn)}
                    </span>
                  ) : (
                    formatPrice(zoneShipping, currency)
                  )}
                </dd>
              </div>
              <div className="border-t border-neutral-100 pt-2 flex justify-between">
                <dt className="font-black text-neutral-900">{t(content.cartTotalShort, content.cartTotalShortBn)}</dt>
                <dd className="text-base font-black text-[#1E9A6C]">{formatPrice(orderTotal, currency)}</dd>
              </div>
            </dl>

            {/* Place Order */}
            <button
              type="submit"
              form="checkout-form"
              disabled={isPlacingOrder || !!phoneError}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1E9A6C] text-white text-xs font-black rounded-full hover:bg-[#17835B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isPlacingOrder ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> {t(content.checkoutPlacingOrder, content.checkoutPlacingOrderBn)}
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" /> {t(content.checkoutPlaceOrder, content.checkoutPlaceOrderBn)}
                </>
              )}
            </button>
            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-neutral-400">
              <ShieldCheck className="w-3 h-3" /> Secure checkout · {selectedPayment.label}
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
