import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item identifier');
const tenure = z.number().int().refine(value => [3, 6, 12].includes(value), 'Choose a 3, 6, or 12 month plan');
const maxProductImageLength = 2 * 1024 * 1024;
const productImage = z.union([
  z.string().url().max(maxProductImageLength).refine(value => /^https?:\/\//i.test(value), 'Use an HTTP or HTTPS image URL'),
  z.string()
    .max(maxProductImageLength)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z\d+/]+={0,2}$/, 'Upload a valid JPG, PNG, or WebP image'),
]);

export const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(['Furniture', 'Appliances']),
  type: z.string().trim().min(2).max(80),
  price: z.number().positive().max(1000000),
  deposit: z.number().nonnegative().max(1000000),
  image: productImage,
  rating: z.number().min(0).max(5).optional().default(0),
  stock: z.number().int().nonnegative().max(10000),
  color: z.string().trim().max(80).optional().default(''),
  serviceCities: z.array(z.string().trim().min(2).max(80)).min(1).max(20).optional().default(['Bengaluru']),
});

export const updateProductSchema = productSchema.partial().refine(
  value => Object.keys(value).length > 0,
  'Provide at least one product field to update',
);

export const checkoutSchema = z.object({
  items: z.array(z.object({
    productId: objectId,
    quantity: z.number().int().positive().max(20),
    tenureMonths: tenure,
  })).min(1).max(20),
  delivery: z.object({
    address: z.string().trim().min(8).max(300),
    city: z.string().trim().min(2).max(80),
    phone: z.string().trim().max(30).optional(),
    scheduledAt: z.string().datetime({ offset: true }),
  }),
});

export const maintenanceSchema = z.object({
  rentalId: objectId,
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(2000),
});

export const maintenanceStatusSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'RESOLVED']),
});

export const extendRentalSchema = z.object({
  additionalMonths: z.number().int().refine(value => [1, 3, 6, 12].includes(value), 'Choose a supported extension period'),
});

const savedAddress = z.object({
  label: z.string().trim().min(2).max(40),
  address: z.string().trim().min(8).max(300),
  city: z.string().trim().min(2).max(80),
  isDefault: z.boolean().optional().default(false),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default(''),
  city: z.string().trim().min(2).max(80),
  savedAddresses: z.array(savedAddress).max(10),
});

export const deliveryUpdateSchema = z.object({
  scheduledAt: z.string().datetime({ offset: true }).optional(),
  status: z.enum(['IN_TRANSIT', 'DELIVERED', 'CANCELLED']).optional(),
}).refine(value => Object.keys(value).length > 0, 'Provide a schedule or status update');

export const adminUserUpdateSchema = z.object({
  role: z.enum(['RENTER', 'VENDOR_ADMIN', 'PLATFORM_ADMIN']).optional(),
  isActive: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0, 'Provide a role or account status');

export const serviceAreaSchema = z.object({
  city: z.string().trim().min(2).max(80),
  isActive: z.boolean(),
  deliveryStartHour: z.number().int().min(6).max(20),
  deliveryEndHour: z.number().int().min(7).max(22),
}).refine(value => value.deliveryEndHour > value.deliveryStartHour, {
  message: 'Delivery end time must be later than the start time',
  path: ['deliveryEndHour'],
});

export const disputeSchema = z.object({
  rentalId: objectId,
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(2000),
});

export const disputeUpdateSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'REJECTED']),
  resolution: z.string().trim().max(1000).optional().default(''),
});
