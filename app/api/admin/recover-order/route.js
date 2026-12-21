import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import PendingOrder from '@/models/PendingOrder';
import { requireAdmin } from '@/lib/apiAuth';
import { getRazorpay } from '@/lib/razorpay';
import { createOrderIdempotent } from '@/lib/orderService';

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

export const POST = requireAdmin(async (req) => {
  try {
    await dbConnect();
    const { paymentId } = await req.json();
    if (!String(paymentId || '').startsWith('pay_')) return fail('Enter a payment ID starting with pay_');

    const razorpay = getRazorpay();
    if (!razorpay) return fail('Razorpay is not configured', 500);

    // Confirm with Razorpay that the money was really captured
    const payment = await razorpay.payments.fetch(paymentId);
    if (payment.status !== 'captured') return fail(`Payment status is "${payment.status}"`);
    const razorpayOrderId = payment.order_id;
    if (!razorpayOrderId) return fail('This payment has no Razorpay order ID');

    const existing = await Order.findOne({ razorpayOrderId });
    if (existing) return NextResponse.json({ order: existing, created: false });

    const pending = await PendingOrder.findOne({ razorpayOrderId }).lean();
    if (!pending) {
      return fail(
        `No saved cart for ${razorpayOrderId} (expired). Customer: ${payment.contact || '-'} ${payment.email || ''}`,
        404
      );
    }

    const { order, created } = await createOrderIdempotent(
      {
        items: pending.items,
        customer: pending.customer,
        shippingAddress: pending.shippingAddress,
        couponCode: pending.couponCode,
        paymentMethod: 'razorpay',
        razorpayOrderId,
        razorpayPaymentId: payment.id
      },
      { skipSignatureVerification: true, paidAmount: payment.amount / 100 }
    );

    await PendingOrder.deleteOne({ razorpayOrderId });
    return NextResponse.json({ order, created });
  } catch (err) {
    console.error('Order recovery failed:', err);
    return fail(err.error?.description || err.message || 'Recovery failed', 500);
  }
});
