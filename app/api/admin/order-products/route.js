import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import '@/models/Category';
import { requireAdmin } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

// Every product, including inactive and sold-out ones, for matching order items
export const GET = requireAdmin(async () => {
  await dbConnect();
  const products = await Product.find({}).populate('category').lean();
  return NextResponse.json({ products });
});