// scripts/set-shipping.mjs
// One-time update of the shipping charges in the database.
// Run from the project root:
//   node --env-file=.env.local scripts/set-shipping.mjs
import mongoose from 'mongoose';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is not set');

await mongoose.connect(uri);
const settings = mongoose.connection.collection('settings');

const doc = await settings.findOne({ key: 'global' });
if (!doc) throw new Error('No settings document found. Check the database name in MONGODB_URI.');

const isTN = (r) => String(r.state).trim().toLowerCase() === 'tamil nadu';

const tamilNadu = {
  state: 'Tamil Nadu',
  enabled: true,
  pricePerKg: null,
  defaultShippingCharge: null,
  freeShippingAbove: null,
  basePieceCharge: 50,
  extraPieceCharge: 0, // flat ₹50 for 1-4 pieces
  freeShippingPieces: null, // uses the default (5)
};

await settings.updateOne(
  { _id: doc._id },
  {
    $set: {
      basePieceCharge: 50, // first piece
      extraPieceCharge: 20, // each extra piece
      freeShippingPieces: 5, // free from 5 pieces
      freeShippingAbove: 0, // no free shipping by order value
      stateShipping: [...(doc.stateShipping || []).filter((r) => !isTN(r)), tamilNadu],
    },
  }
);

console.log('Shipping charges updated.');
const others = (doc.stateShipping || []).filter((r) => !isTN(r));
if (others.length) console.log('Check these existing state rules in Admin:', others.map((r) => r.state).join(', '));
await mongoose.disconnect();