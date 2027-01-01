import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['ORDER', 'DELIVERY', 'RENTAL', 'MAINTENANCE', 'DISPUTE', 'REMINDER'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  link: { type: String, default: '' },
  dedupeKey: { type: String, default: undefined },
  readAt: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index(
  { userId: 1, dedupeKey: 1 },
  {
    unique: true,
    name: 'notification_dedupe_per_user',
    partialFilterExpression: { dedupeKey: { $type: 'string' } },
  },
);

export default mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
