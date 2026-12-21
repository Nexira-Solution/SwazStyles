'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function RecoverOrderPage() {
  const [paymentId, setPaymentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function recover() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch('/api/admin/recover-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: paymentId.trim() })
      });
      setResult(await res.json());
    } catch (err) {
      setResult({ error: err.message });
    } finally {
      setBusy(false);
    }
  }

  const order = result?.order;

  return (
    <div className="max-w-md">
      <h1 className="font-display text-2xl font-bold text-brand-magenta mb-3">Recover paid order</h1>
      <input
        value={paymentId}
        onChange={(e) => setPaymentId(e.target.value)}
        placeholder="pay_XXXXXXXX"
        className="w-full border rounded-lg px-3 py-2.5 text-sm mb-3"
      />
      <button onClick={recover} disabled={busy || !paymentId.trim()} className="btn-outline text-sm disabled:opacity-50">
        {busy ? 'Recovering…' : 'Recover order'}
      </button>

      {result?.error && <p className="text-sm text-red-600 mt-3">{result.error}</p>}
      {order && (
        <div className="card-soft p-4 mt-4 text-sm">
          <p className="font-semibold">
            {result.created ? 'Order created' : 'Order already exists'}: {order.orderNumber}
          </p>
          {order.notes && <p className="text-amber-700 mt-2">{order.notes}</p>}
          <Link href={`/admin/orders/${order._id}`} className="underline text-brand-magenta mt-2 inline-block">
            View order
          </Link>
        </div>
      )}
    </div>
  );
}
