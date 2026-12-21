import crypto from 'crypto';
import Order from '@/models/Order';
import Product from '@/models/Product';
import Combo from '@/models/Combo';
import Coupon from '@/models/Coupon';
import { genOrderNumber } from '@/lib/utils';
import { buildOrderItemsAndTotals, OrderError } from '@/lib/orderCalc';
import { INDIAN_STATES } from '@/lib/indianStates';

// Shared by /api/orders, the Razorpay webhook and admin recovery.
// Idempotent on razorpayOrderId.
//
// opts.skipSignatureVerification: the caller has already authenticated.
// opts.paidAmount: rupees actually captured (used to flag mismatches).
export async function createOrderIdempotent(payload, opts = {}) {
  const {
    items, customer, shippingAddress, couponCode, paymentMethod,
    razorpayOrderId, razorpayPaymentId, razorpaySignature
  } = payload;

  if (!items?.length) throw new OrderError('Cart is empty');
  if (!customer?.name || !customer?.phone) throw new OrderError('Name and phone are required');

  if (razorpayOrderId) {
    const existing = await Order.findOne({ razorpayOrderId });
    if (existing) return { order: existing, created: false };
  }

  const isPaid = paymentMethod === 'razorpay';

  if (isPaid) {
    if (!razorpayOrderId || !razorpayPaymentId) {
      throw new OrderError('Missing Razorpay payment identifiers');
    }
    if (!opts.skipSignatureVerification) {
      if (!razorpaySignature) throw new OrderError('Missing payment verification data');
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');
      if (expected !== razorpaySignature) throw new OrderError('Payment verification failed');
    }
  }

  if (!shippingAddress?.state || !INDIAN_STATES.includes(shippingAddress.state)) {
    throw new OrderError('Please select a valid delivery state');
  }

  // A paid order must be saved even if stock ran out meanwhile.
  const {
    orderItems, stockUpdateItems, subtotal, discount, appliedCoupon, shippingFee, total, warnings
  } = await buildOrderItemsAndTotals(items, couponCode, shippingAddress.state, {
    allowOutOfStock: isPaid,
    allowUndeliverable: isPaid
  });

  const problems = [...warnings];
  if (opts.paidAmount != null && Math.abs(opts.paidAmount - total) > 1) {
    problems.push(`Customer paid Rs ${opts.paidAmount}, recalculated total is Rs ${total}`);
  }

  let order;
  try {
    order = await Order.create({
      orderNumber: genOrderNumber(),
      items: orderItems,
      customer,
      shippingAddress,
      subtotal,
      discount,
      couponCode: appliedCoupon,
      shippingFee,
      total,
      paymentMethod: paymentMethod || 'cod',
      paymentStatus: isPaid ? 'paid' : 'pending',
      razorpayOrderId,
      razorpayPaymentId,
      notes: problems.length ? `REVIEW: ${problems.join('; ')}` : ''
    });
  } catch (err) {
    // Race: two callers creating the same order.
    if (err.code === 11000 && razorpayOrderId) {
      const existing = await Order.findOne({ razorpayOrderId });
      if (existing) return { order: existing, created: false };
    }
    throw err;
  }

  if (appliedCoupon) {
    await Coupon.updateOne({ code: appliedCoupon }, { $inc: { usedCount: 1 } });
  }

  for (const entry of stockUpdateItems) {
    if (entry.isPackMeta) {
      await Combo.updateOne(
        { _id: entry.comboId, packOptions: { $elemMatch: { size: entry.packSize, stock: { $ne: null } } } },
        { $inc: { 'packOptions.$[p].stock': -entry.qty } },
        { arrayFilters: [{ 'p.size': entry.packSize, 'p.stock': { $ne: null } }] }
      );
      for (const c of entry.colors) {
        await Combo.updateOne(
          { _id: entry.comboId, colors: { $elemMatch: { name: c.name, stock: { $ne: null } } } },
          { $inc: { 'colors.$[c].stock': -(c.qty * entry.qty) } },
          { arrayFilters: [{ 'c.name': c.name, 'c.stock': { $ne: null } }] }
        );
      }
      continue;
    }

    if (entry.isCombo) {
      for (const sub of entry.comboProducts) {
        if (!sub.variantId || !sub.size) continue;
        await Product.updateOne(
          { _id: sub.product, 'variants._id': sub.variantId, 'variants.sizes.size': sub.size },
          { $inc: { 'variants.$[v].sizes.$[s].stock': -entry.qty, soldCount: entry.qty } },
          { arrayFilters: [{ 'v._id': sub.variantId }, { 's.size': sub.size }] }
        );
      }
      continue;
    }

    await Product.updateOne(
      { _id: entry.productId, 'variants._id': entry.variantId, 'variants.sizes.size': entry.size },
      { $inc: { 'variants.$[v].sizes.$[s].stock': -entry.qty, soldCount: entry.qty } },
      { arrayFilters: [{ 'v._id': entry.variantId }, { 's.size': entry.size }] }
    );
    if (entry.pantOptionId) {
      await Product.updateOne(
        { _id: entry.productId, 'pantOptions._id': entry.pantOptionId },
        { $inc: { 'pantOptions.$.stock': -entry.qty } }
      );
    }
    if (entry.shawlOptionId) {
      await Product.updateOne(
        { _id: entry.productId, 'shawlOptions._id': entry.shawlOptionId },
        { $inc: { 'shawlOptions.$.stock': -entry.qty } }
      );
    }
  }

  return { order, created: true };
}
