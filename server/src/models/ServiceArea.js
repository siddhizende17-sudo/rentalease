import mongoose from 'mongoose';

const serviceAreaSchema = new mongoose.Schema({
  city: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
  isActive: { type: Boolean, default: true, index: true },
  deliveryStartHour: { type: Number, min: 6, max: 20, default: 9 },
  deliveryEndHour: { type: Number, min: 7, max: 22, default: 18 },
}, { timestamps: true });

export default mongoose.models.ServiceArea || mongoose.model('ServiceArea', serviceAreaSchema);
