import mongoose from 'mongoose';

const savedAddressSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxlength: 40 },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, default: null, trim: true },
  passwordHash: { type: String, required: true },
  city: { type: String, required: true, trim: true },
  role: { type: String, enum: ['RENTER', 'VENDOR_ADMIN', 'PLATFORM_ADMIN'], default: 'RENTER' },
  isActive: { type: Boolean, default: true, index: true },
  savedAddresses: { type: [savedAddressSchema], default: [] },
  tokenVersion: { type: Number, default: 0 },
  resetToken: { type: String, default: null },
  resetExpires: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.models.User || mongoose.model('User', userSchema);
