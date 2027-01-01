import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rentalIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Rental' }],
  status: { type: String, enum: ['PENDING', 'CONFIRMED', 'CANCELLED'], default: 'PENDING', index: true },
  deliveryAddress: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  deliveryAt: { type: Date, required: true },
  monthlyTotal: { type: Number, required: true, min: 0 },
  depositTotal: { type: Number, required: true, min: 0 },
}, { timestamps: true });

export default mongoose.models.Order || mongoose.model('Order', orderSchema);
