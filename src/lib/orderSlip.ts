import type { Order } from '../types';
import type { StoreInfo } from './dataLoader';
import { formatPrice } from '../utils/format';

export const PAYMENT_LABELS: Record<string, string> = {
  cod: 'Cash on Delivery',
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  bank: 'Bank transfer',
  card: 'Card',
};

export function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

const BRAND = '#1E9A6C';
const INK = '#171717';
const MUTED = '#737373';
const LINE = '#E5E5E5';

/**
 * Draws a receipt-style order slip onto a canvas and downloads it as a PNG.
 * Pure canvas (no extra dependency), so it works offline and on any phone.
 */
export async function downloadOrderSlip(order: Order, store: StoreInfo): Promise<void> {
  const W = 720; // CSS px; rendered at 2x for a crisp image
  const SCALE = 2;
  const PAD = 40;
  const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  await document.fonts?.ready;

  // Draw on a tall scratch canvas, then crop to the used height.
  const scratch = document.createElement('canvas');
  scratch.width = W * SCALE;
  scratch.height = 4000 * SCALE;
  const ctx = scratch.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'top';

  const setFont = (size: number, weight = 400) => {
    ctx.font = `${weight} ${size}px ${font}`;
  };
  const text = (s: string, x: number, y: number, size: number, weight = 400, color = INK, align: CanvasTextAlign = 'left') => {
    setFont(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
    ctx.textAlign = 'left';
  };
  /** Wraps text to maxWidth; returns the lines. */
  const wrap = (s: string, maxWidth: number, size: number, weight = 400): string[] => {
    setFont(size, weight);
    const words = s.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  };
  const dashed = (y: number) => {
    ctx.save();
    ctx.strokeStyle = '#D4D4D4';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();
    ctx.restore();
  };

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, 4000);

  // Header band
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 0, W, 110);
  text(store.name || 'AKS Mart', PAD, 28, 28, 800, '#FFFFFF');
  if (store.tagline) text(store.tagline, PAD, 66, 13, 400, 'rgba(255,255,255,0.85)');
  text('ORDER SLIP', W - PAD, 34, 14, 800, '#FFFFFF', 'right');
  text(formatOrderDate(order.createdAt), W - PAD, 58, 13, 400, 'rgba(255,255,255,0.85)', 'right');

  let y = 136;

  // Confirmed badge
  ctx.fillStyle = '#ECFDF5';
  ctx.beginPath();
  ctx.roundRect(PAD, y, W - PAD * 2, 48, 12);
  ctx.fill();
  text('✓  Order placed successfully — thank you for shopping with us!', PAD + 18, y + 15, 15, 700, '#047857');
  y += 72;

  // Key facts (2 x 2)
  const facts: [string, string, string?][] = [
    ['ORDER NUMBER', order.orderNumber || order.id],
    ['TRACKING CODE', order.trackingCode, BRAND],
    ['PAYMENT', PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod],
    ['ESTIMATED DELIVERY', order.estimatedDelivery || '—'],
  ];
  const colW = (W - PAD * 2) / 2;
  facts.forEach(([label, value, color], i) => {
    const x = PAD + (i % 2) * colW;
    const fy = y + Math.floor(i / 2) * 56;
    text(label, x, fy, 11, 700, MUTED);
    text(wrap(value, colW - 16, 16, 800)[0], x, fy + 18, 16, 800, color ?? INK);
  });
  y += 120;
  dashed(y);
  y += 22;

  // Delivered to
  const a = order.shippingAddress;
  text('DELIVER TO', PAD, y, 11, 700, MUTED);
  y += 20;
  text(a?.fullName ?? '', PAD, y, 16, 700);
  y += 24;
  if (a?.phone) {
    text(a.phone, PAD, y, 14, 400, INK);
    y += 22;
  }
  const addrLine = [a?.streetAddress, a?.thana, a?.district, a?.division, a?.postalCode].filter(Boolean).join(', ');
  for (const l of wrap(addrLine, W - PAD * 2, 14)) {
    text(l, PAD, y, 14, 400, '#404040');
    y += 21;
  }
  y += 12;
  dashed(y);
  y += 22;

  // Items
  text('ITEM', PAD, y, 11, 700, MUTED);
  text('QTY', W - PAD - 170, y, 11, 700, MUTED, 'right');
  text('AMOUNT', W - PAD, y, 11, 700, MUTED, 'right');
  y += 24;
  for (const item of order.items) {
    const variant = [item.selectedColor?.name, item.selectedSize?.size].filter(Boolean).join(' · ');
    const nameLines = wrap(item.product.name, W - PAD * 2 - 220, 15, 600).slice(0, 2);
    nameLines.forEach((l, i) => text(l, PAD, y + i * 20, 15, 600));
    text(`× ${item.quantity}`, W - PAD - 170, y, 15, 600, INK, 'right');
    text(formatPrice(item.product.price * item.quantity, 'BDT'), W - PAD, y, 15, 700, INK, 'right');
    y += nameLines.length * 20;
    if (variant) {
      text(variant, PAD, y + 2, 12, 400, MUTED);
      y += 18;
    }
    y += 14;
    ctx.fillStyle = LINE;
    ctx.fillRect(PAD, y - 7, W - PAD * 2, 1);
  }
  y += 8;

  // Totals
  const row = (label: string, value: string, color = '#404040', size = 14, weight = 400) => {
    text(label, W - PAD - 260, y, size, weight, color);
    text(value, W - PAD, y, size, weight === 400 ? 600 : weight, color, 'right');
    y += size + 12;
  };
  row('Subtotal', formatPrice(order.subtotal, 'BDT'));
  if (order.discount > 0) row('Discount', `−${formatPrice(order.discount, 'BDT')}`, '#059669');
  row('Delivery charge', order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee, 'BDT'));
  y += 4;
  ctx.fillStyle = '#E2F4EC';
  ctx.beginPath();
  ctx.roundRect(W - PAD - 280, y - 10, 280, 46, 10);
  ctx.fill();
  text('Total', W - PAD - 260, y + 2, 18, 800, INK);
  text(formatPrice(order.total, 'BDT'), W - PAD - 16, y, 22, 800, BRAND, 'right');
  y += 58;
  if (order.paymentMethod === 'cod') {
    text('Please keep the total ready in cash when the rider arrives.', W - PAD, y, 12, 400, MUTED, 'right');
    y += 22;
  } else if (order.paymentReference) {
    text(`Payment reference: ${order.paymentReference}`, W - PAD, y, 12, 400, MUTED, 'right');
    y += 22;
  }

  // Footer
  y += 16;
  dashed(y);
  y += 24;
  text('Thank you for choosing us! ❤', W / 2, y, 16, 700, INK, 'center');
  y += 26;
  const contact = [store.phone, store.site?.replace(/^https?:\/\//, '')].filter(Boolean).join('   •   ');
  if (contact) {
    text(contact, W / 2, y, 13, 400, MUTED, 'center');
    y += 22;
  }
  text(`Track your order with code ${order.trackingCode}`, W / 2, y, 12, 400, MUTED, 'center');
  y += 36;

  // Crop and download
  const out = document.createElement('canvas');
  out.width = W * SCALE;
  out.height = Math.ceil(y * SCALE);
  out.getContext('2d')!.drawImage(scratch, 0, 0);
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
  if (!blob) throw new Error('Could not create image');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `order-slip-${order.orderNumber || order.id}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
