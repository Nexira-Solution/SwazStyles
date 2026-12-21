import mongoose from 'mongoose';

// Order payload held between "Razorpay order created" and "order saved".
// Kept 30 days so a paid-but-missing order can be recovered.
// NOTE: an existing TTL index is not updated by this file. Run collMod once (see README).
const PendingOrderSchema = new mongoose.Schema({
  razorpayOrderId: { type: String, required: true, unique: true },
  items: { type: mongoose.Schema.Types.Mixed, required: true },
  customer: { type: mongoose.Schema.Types.Mixed, required: true },
  shippingAddress: { type: mongoose.Schema.Types.Mixed, required: true },
  couponCode: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }
});

export default mongoose.models.PendingOrder || mongoose.model('PendingOrder', PendingOrderSchema);
