import 'dotenv/config';
import mongoose from 'mongoose';
import Product from './models/Product.js';
import ServiceArea from './models/ServiceArea.js';

const demoProducts = [
  { slug: 'solace-2-seater-sofa', name: 'Solace 2-Seater Sofa', category: 'Furniture', type: 'Living room', price: 2499, deposit: 2999, image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 8, color: 'Forest green' },
  { slug: 'noma-queen-bed', name: 'Noma Queen Bed', category: 'Furniture', type: 'Bedroom', price: 1799, deposit: 2499, image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 5, color: 'Warm oak' },
  { slug: 'arc-9-cycle-washer', name: 'Arc 9-Cycle Washer', category: 'Appliances', type: 'Laundry', price: 1299, deposit: 1999, image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=900&q=85', rating: 4.9, stock: 7, color: 'Pearl white' },
  { slug: 'linea-2-door-fridge', name: 'Linea 2-Door Fridge', category: 'Appliances', type: 'Kitchen', price: 1899, deposit: 2499, image: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 6, color: 'Silver' },
  { slug: 'oasis-dining-set', name: 'Oasis Dining Set', category: 'Furniture', type: 'Dining', price: 2199, deposit: 2799, image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 4, color: 'Natural wood' },
  { slug: 'aero-air-purifier', name: 'Aero Air Purifier', category: 'Appliances', type: 'Comfort', price: 899, deposit: 999, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 9, color: 'Graphite' },
];

try {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  await mongoose.connect(process.env.DATABASE_URL);
  await Promise.all(demoProducts.map(({ slug, ...product }) => Product.updateOne(
    { slug },
    { $set: { ...product, slug, isDemo: true, isActive: true, serviceCities: ['Bengaluru'] } },
    { upsert: true },
  )));
  await ServiceArea.updateOne(
    { city: 'Bengaluru' },
    { $setOnInsert: { city: 'Bengaluru', isActive: true, deliveryStartHour: 9, deliveryEndHour: 18 } },
    { upsert: true },
  );
  console.log(`Seeded ${demoProducts.length} clearly labeled demo products and the Bengaluru service area`);
} catch (error) {
  console.error('Demo product seeding failed', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
