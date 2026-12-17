// app/api/orders/route.js  (FULL FILE)
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import PendingOrder from '@/models/PendingOrder';
import { requireAdmin } from '@/lib/apiAuth';
import { createOrderIdempotent } from '@/lib/orderService';
import { OrderError } from '@/lib/orderCalc';

const MAX_LIMIT = 5000;

function isValidSignature(orderId, paymentId, signature) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return expected === signature;
}

// Online payments only. The cart, customer, address and coupon come from the
// PendingOrder saved when the Razorpay order was created, never from the browser.
export async function POST(req) {
  try {
    await dbConnect();
    const body = await req.json();
    const razorpayOrderId = String(body?.razorpayOrderId || '');
    const razorpayPaymentId = String(body?.razorpayPaymentId || '');
    const razorpaySignature = String(body?.razorpaySignature || '');

    if (
      !razorpayOrderId ||
      !razorpayPaymentId ||
      !isValidSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature)
    ) {
      return NextResponse.json({ error: 'Payment verification failed' }, { status: 400 });
    }

    const pending = await PendingOrder.findOne({ razorpayOrderId }).lean();

    if (!pending) {
      // The webhook may already have created the order.
      const existing = await Order.findOne({ razorpayOrderId });
      if (existing) return NextResponse.json({ order: existing }, { status: 200 });
      return NextResponse.json(
        { error: 'Order details not found. Contact support with your payment ID.' },
        { status: 400 }
      );
    }

    const { order, created } = await createOrderIdempotent({
      items: pending.items,
      customer: pending.customer,
      shippingAddress: pending.shippingAddress,
      couponCode: pending.couponCode,
      paymentMethod: 'razorpay',
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    });

    await PendingOrder.deleteOne({ razorpayOrderId });

    return NextResponse.json({ order }, { status: created ? 201 : 200 });
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('Order creation failed:', err);
    return NextResponse.json(
      { error: 'Could not create order. If you were charged, contact support with your payment ID.' },
      { status: 500 }
    );
  }
}

function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const GET = requireAdmin(async (req) => {
  await dbConnect();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const search = searchParams.get('search');
  // `from` / `to` are ISO timestamps (the client converts the admin's local
  // day boundaries), so the server's timezone doesn't matter.
  const from = parseDate(searchParams.get('from'));
  const to = parseDate(searchParams.get('to'));

  const query = {};
  if (status) query.status = status;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { orderNumber: { $regex: escaped, $options: 'i' } },
      { 'customer.name': { $regex: escaped, $options: 'i' } },
      { 'customer.phone': { $regex: escaped, $options: 'i' } }
    ];
  }
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = from;
    if (to) query.createdAt.$lte = to;
  }

  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = Math.min(Math.max(1, Number(searchParams.get('limit') || 20)), MAX_LIMIT);

  const [orders, total] = await Promise.all([
    Order.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(query)
  ]);
  return NextResponse.json({ orders, total, page, pages: Math.ceil(total / limit) });
});
