import mongoose from 'mongoose';

const deliverySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  rentalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rental', required: true },
  kind: { type: String, enum: ['DELIVERY', 'PICKUP'], default: 'DELIVERY', index: true },
  city: { type: String, required: true, trim: true },
  scheduledAt: { type: Date, required: true, index: true },
  status: { type: String, enum: ['SCHEDULED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'], default: 'SCHEDULED' },
  address: { type: String, required: true, trim: true },
}, { timestamps: true });

export default mongoose.models.Delivery || mongoose.model('Delivery', deliverySchema);
