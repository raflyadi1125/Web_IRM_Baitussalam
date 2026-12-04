import { createHash, timingSafeEqual } from 'node:crypto';
import { AppError } from '../../shared/errors/app-error';
import { METODE, type Metode } from './pembayaran.constants';

const serverKey = () => {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new AppError('Midtrans belum dikonfigurasi (MIDTRANS_SERVER_KEY)', 500);
  return key;
};
const isProduction = () => process.env.MIDTRANS_IS_PRODUCTION === 'true';

const SNAP_API = () =>
  isProduction()
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

export const snapJsUrl = () =>
  isProduction() ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js';
export const clientKey = () => process.env.MIDTRANS_CLIENT_KEY ?? '';

export interface SnapParams {
  orderId: string;
  grossAmount: number; // rupiah, bilangan bulat
  itemName: string;
  email?: string;
}

export const createSnapTransaction = async (p: SnapParams) => {
  const res = await fetch(SNAP_API(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Basic ${Buffer.from(`${serverKey()}:`).toString('base64')}`,
    },
    body: JSON.stringify({
      transaction_details: { order_id: p.orderId, gross_amount: p.grossAmount },
      item_details: [{ id: p.orderId, price: p.grossAmount, quantity: 1, name: p.itemName.slice(0, 50) }],
      ...(p.email ? { customer_details: { email: p.email } } : {}),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };
  if (!res.ok || !data.token) {
    throw new AppError(`Gagal membuat pembayaran: ${data.error_messages?.join(', ') ?? res.status}`, 502);
  }
  return { token: data.token, redirectUrl: data.redirect_url ?? null };
};

export interface MidtransNotification {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
}

/** signature_key = SHA512(order_id + status_code + gross_amount + ServerKey) */
export const verifySignature = (n: MidtransNotification) => {
  const expected = createHash('sha512').update(`${n.order_id}${n.status_code}${n.gross_amount}${serverKey()}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(n.signature_key);
  return a.length === b.length && timingSafeEqual(a, b);
};

export type StatusBayar = 'PENDING' | 'DIBAYAR' | 'EXPIRED' | 'FAILED';

export const mapStatus = (n: MidtransNotification): StatusBayar => {
  const t = n.transaction_status;
  if (t === 'settlement' || (t === 'capture' && n.fraud_status === 'accept')) return 'DIBAYAR';
  if (t === 'pending' || t === 'capture') return 'PENDING';
  if (t === 'expire') return 'EXPIRED';
  return 'FAILED'; // deny, cancel, failure
};

export const mapMetode = (paymentType?: string): Metode => (paymentType === 'qris' ? METODE.QRIS : METODE.TRANSFER);