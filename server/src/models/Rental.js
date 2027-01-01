import mongoose from 'mongoose';

const rentalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  status: { type: String, enum: ['ACTIVE', 'RETURN_REQUESTED', 'RETURNED', 'CANCELLED', 'PENDING'], default: 'PENDING', index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  tenureMonths: { type: Number, required: true },
  monthlyPrice: { type: Number, required: true, min: 0 },
  deposit: { type: Number, required: true, min: 0 },
}, { timestamps: true });

export default mongoose.models.Rental || mongoose.model('Rental', rentalSchema);
