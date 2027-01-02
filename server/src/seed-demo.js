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
  { slug: 'marlow-3-seat-sofa', name: 'Marlow 3-Seat Sofa', category: 'Furniture', type: 'Living room', price: 3199, deposit: 3999, image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 5, color: 'Sand beige' },
  { slug: 'ellis-lounge-chair', name: 'Ellis Lounge Chair', category: 'Furniture', type: 'Living room', price: 1099, deposit: 1499, image: 'https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 7, color: 'Sage green' },
  { slug: 'harper-king-bed', name: 'Harper King Bed', category: 'Furniture', type: 'Bedroom', price: 2599, deposit: 3499, image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=85', rating: 4.9, stock: 4, color: 'Light oak' },
  { slug: 'cove-bedside-table-pair', name: 'Cove Bedside Table Pair', category: 'Furniture', type: 'Bedroom', price: 599, deposit: 899, image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 8, color: 'Walnut' },
  { slug: 'atelier-writing-desk', name: 'Atelier Writing Desk', category: 'Furniture', type: 'Workspace', price: 899, deposit: 1299, image: 'https://images.unsplash.com/photo-1594620302200-9a762244a156?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 6, color: 'Natural ash' },
  { slug: 'horizon-ergonomic-chair', name: 'Horizon Ergonomic Chair', category: 'Furniture', type: 'Workspace', price: 799, deposit: 1199, image: 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 9, color: 'Charcoal' },
  { slug: 'solenne-4-seat-dining-table', name: 'Solenne 4-Seat Dining Table', category: 'Furniture', type: 'Dining', price: 1799, deposit: 2399, image: 'https://images.unsplash.com/photo-1617104678098-de229db51175?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 4, color: 'Honey oak' },
  { slug: 'rowan-dining-chair-set', name: 'Rowan Dining Chair Set', category: 'Furniture', type: 'Dining', price: 999, deposit: 1499, image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 8, color: 'Natural wood' },
  { slug: 'mira-3-door-wardrobe', name: 'Mira 3-Door Wardrobe', category: 'Furniture', type: 'Storage', price: 2299, deposit: 3199, image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 3, color: 'Warm white' },
  { slug: 'nook-open-bookcase', name: 'Nook Open Bookcase', category: 'Furniture', type: 'Storage', price: 699, deposit: 999, image: 'https://images.unsplash.com/photo-1594620302200-9a762244a156?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 7, color: 'Smoked oak' },
  { slug: 'vale-tv-console', name: 'Vale TV Console', category: 'Furniture', type: 'Living room', price: 899, deposit: 1299, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 5, color: 'Walnut' },
  { slug: 'cloudline-3-seat-sofa-bed', name: 'Cloudline 3-Seat Sofa Bed', category: 'Furniture', type: 'Living room', price: 2799, deposit: 3599, image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 4, color: 'Slate blue' },
  { slug: 'juniper-coffee-table', name: 'Juniper Coffee Table', category: 'Furniture', type: 'Living room', price: 649, deposit: 899, image: 'https://images.unsplash.com/photo-1616486029423-aaa4789e8c9a?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 8, color: 'Natural oak' },
  { slug: 'arcadia-modular-shelf', name: 'Arcadia Modular Shelf', category: 'Furniture', type: 'Storage', price: 799, deposit: 1099, image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 6, color: 'Matte white' },
  { slug: 'soren-single-bed', name: 'Soren Single Bed', category: 'Furniture', type: 'Bedroom', price: 1199, deposit: 1799, image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 5, color: 'Ash grey' },
  { slug: 'monroe-dressing-table', name: 'Monroe Dressing Table', category: 'Furniture', type: 'Bedroom', price: 899, deposit: 1299, image: 'https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 4, color: 'Ivory' },
  { slug: 'atlas-standing-desk', name: 'Atlas Standing Desk', category: 'Furniture', type: 'Workspace', price: 1499, deposit: 1999, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 5, color: 'Black and oak' },
  { slug: 'piper-storage-ottoman', name: 'Piper Storage Ottoman', category: 'Furniture', type: 'Living room', price: 499, deposit: 699, image: 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 9, color: 'Rust' },
  { slug: 'easton-balcony-bistro-set', name: 'Easton Balcony Bistro Set', category: 'Furniture', type: 'Outdoor', price: 999, deposit: 1499, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 3, color: 'Forest green' },
  { slug: 'linden-compact-dining-set', name: 'Linden Compact Dining Set', category: 'Furniture', type: 'Dining', price: 1399, deposit: 1899, image: 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 4, color: 'Natural beech' },
  { slug: 'prism-front-load-washer', name: 'Prism Front-Load Washer', category: 'Appliances', type: 'Laundry', price: 1599, deposit: 2299, image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=900&q=85', rating: 4.9, stock: 5, color: 'Arctic white' },
  { slug: 'polar-frost-double-door-fridge', name: 'Polar Frost Double-Door Fridge', category: 'Appliances', type: 'Kitchen', price: 2299, deposit: 2999, image: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 4, color: 'Stainless steel' },
  { slug: 'breeze-inverter-air-conditioner', name: 'Breeze Inverter Air Conditioner', category: 'Appliances', type: 'Comfort', price: 2499, deposit: 3299, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 3, color: 'White' },
  { slug: 'ember-convection-microwave', name: 'Ember Convection Microwave', category: 'Appliances', type: 'Kitchen', price: 799, deposit: 1199, image: 'https://images.unsplash.com/photo-1574269909862-7e1d70bb8078?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 6, color: 'Graphite' },
  { slug: 'cadenza-espresso-machine', name: 'Cadenza Espresso Machine', category: 'Appliances', type: 'Kitchen', price: 699, deposit: 999, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 7, color: 'Matte black' },
  { slug: 'halo-robot-vacuum', name: 'Halo Robot Vacuum', category: 'Appliances', type: 'Cleaning', price: 999, deposit: 1499, image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 5, color: 'Pearl white' },
  { slug: 'sora-55-inch-smart-tv', name: 'Sora 55-Inch Smart TV', category: 'Appliances', type: 'Entertainment', price: 1899, deposit: 2499, image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=900&q=85', rating: 4.8, stock: 4, color: 'Black' },
  { slug: 'nova-air-fryer', name: 'Nova 5L Air Fryer', category: 'Appliances', type: 'Kitchen', price: 499, deposit: 799, image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 8, color: 'Charcoal' },
  { slug: 'solis-water-purifier', name: 'Solis Water Purifier', category: 'Appliances', type: 'Kitchen', price: 599, deposit: 899, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 7, color: 'White' },
  { slug: 'luna-dishwasher', name: 'Luna 12-Place Dishwasher', category: 'Appliances', type: 'Kitchen', price: 1799, deposit: 2399, image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 3, color: 'Silver' },
  { slug: 'sonnet-bluetooth-speaker', name: 'Sonnet Bluetooth Speaker', category: 'Appliances', type: 'Entertainment', price: 299, deposit: 499, image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 10, color: 'Midnight black' },
  { slug: 'aeris-tower-fan', name: 'Aeris Tower Fan', category: 'Appliances', type: 'Comfort', price: 399, deposit: 599, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 8, color: 'White' },
  { slug: 'tundra-chest-freezer', name: 'Tundra Chest Freezer', category: 'Appliances', type: 'Kitchen', price: 1499, deposit: 1999, image: 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 3, color: 'Silver' },
  { slug: 'ripple-top-load-washer', name: 'Ripple Top-Load Washer', category: 'Appliances', type: 'Laundry', price: 1199, deposit: 1799, image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 5, color: 'White' },
  { slug: 'sienna-electric-oven', name: 'Sienna Electric Oven', category: 'Appliances', type: 'Kitchen', price: 999, deposit: 1499, image: 'https://images.unsplash.com/photo-1588854337115-1c67d9247e4d?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 4, color: 'Stainless steel' },
  { slug: 'clearview-cordless-vacuum', name: 'Clearview Cordless Vacuum', category: 'Appliances', type: 'Cleaning', price: 699, deposit: 999, image: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=900&q=85', rating: 4.7, stock: 6, color: 'Violet' },
  { slug: 'mistral-dehumidifier', name: 'Mistral Dehumidifier', category: 'Appliances', type: 'Comfort', price: 799, deposit: 1099, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 5, color: 'White' },
  { slug: 'pixel-32-inch-smart-tv', name: 'Pixel 32-Inch Smart TV', category: 'Appliances', type: 'Entertainment', price: 999, deposit: 1399, image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=900&q=85', rating: 4.6, stock: 4, color: 'Black' },
  { slug: 'aurora-induction-cooktop', name: 'Aurora Induction Cooktop', category: 'Appliances', type: 'Kitchen', price: 349, deposit: 549, image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 8, color: 'Black' },
  { slug: 'vento-pedestal-fan', name: 'Vento Pedestal Fan', category: 'Appliances', type: 'Comfort', price: 249, deposit: 399, image: 'https://images.unsplash.com/photo-1585779034823-7e9ac8faec70?auto=format&fit=crop&w=900&q=85', rating: 4.5, stock: 9, color: 'White' },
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
