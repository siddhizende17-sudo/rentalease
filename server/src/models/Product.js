import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema({
  rentalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rental', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: ['PENDING', 'CONFIRMED', 'RELEASED'], default: 'PENDING' },
  expiresAt: { type: Date, default: null },
}, { _id: false });

const productSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ['Furniture', 'Appliances'], required: true },
  type: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  deposit: { type: Number, required: true, min: 0 },
  image: { type: String, required: true },
  rating: { type: Number, min: 0, max: 5, default: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  color: { type: String, default: '' },
  serviceCities: { type: [String], default: ['Bengaluru'] },
  isDemo: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true, index: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  reservations: { type: [reservationSchema], default: [] },
}, { timestamps: true });

export default mongoose.models.Product || mongoose.model('Product', productSchema);
