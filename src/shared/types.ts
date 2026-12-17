export type PortalType = 'hub' | 'customer' | 'vendor' | 'delivery' | 'admin';

export const ADMIN_EMAIL = 'ganeshbhardwaj198@gmail.com';
export const ADMIN_UPI_ID = '7340292864@ybl';
export const DEFAULT_DELIVERY_FEE = 25;

export const BHINMAL_AREAS = [
  'Mahaveer Chowk',
  'Station Road',
  'Jaswantpura Road',
  'Bagoda Road',
  'Bus Stand',
  'Sundha Mata Road',
  'Kshatriya Nagar',
  'Sanchore Road',
  'Neelkanth Mahadev Colony',
  'Juna Bazar',
] as const;

export const GENERATED_IMAGES = {
  heroThali: '/src/assets/images/bfd_hero_thali_1797478911923.jpg',
  mewarDhaba: '/src/assets/images/vendor_mewar_dhaba_1797478911854.jpg',
  bhinmalCafe: '/src/assets/images/vendor_bhinmal_cafe_1797478913064.jpg',
  sweetsChaat: '/src/assets/images/vendor_sweets_chaat_1797478911547.jpg',
  paneerTikka: '/src/assets/images/dish_paneer_tikka_1797478910358.jpg',
  marwadiSnacks: '/src/assets/images/dish_marwadi_snacks_1797478908920.jpg',
} as const;

export interface CustomerProfile {
  uid: string;
  name: string;
  phone: string;
  locationArea: string;
  addressLine?: string;
  lat?: number;
  lng?: number;
  locationEnabled: boolean;
  otpVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VendorStore {
  id: string;
  name: string;
  area: string;
  cuisine: string;
  prepTimeMins: number;
  rating: number;
  imageUrl?: string;
  isActive: boolean;
  isOpen: boolean;
  ownerUid?: string;
  monthlyFee: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VendorAccount {
  vendorId: string;
  name: string;
  phone: string;
  username: string;
  passwordHash: string;
  monthlyFee: number;
  subscriptionStatus: 'paid' | 'due';
  ownerUid?: string;
  isActive: boolean;
  lastFeePaidAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MenuItem {
  id: string;
  vendorId: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryPartner {
  id: string;
  name: string;
  vehicleType: string;
  vehicleNumber?: string;
  perOrderFee: number;
  isActive: boolean;
  isOnline: boolean;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryAccount {
  riderId: string;
  name: string;
  phone: string;
  username: string;
  passwordHash: string;
  perOrderFee: number;
  ownerUid?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffProfile {
  uid: string;
  role: 'vendor' | 'delivery';
  refId: string;
  username: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
}

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'upi_qr' | 'cod';
export type PaymentStatus = 'pending' | 'upi_submitted' | 'verified' | 'cod_pending' | 'cod_collected';

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryArea: string;
  vendorId: string;
  vendorName: string;
  riderId: string;
  riderName: string;
  items: OrderItem[];
  itemsSubtotal: number;
  deliveryFee: number;
  commissionAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  upiRef?: string;
  status: OrderStatus;
  vendorSettled: boolean;
  riderSettled: boolean;
  vendorPayoutId?: string;
  riderPayoutId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PayoutRecord {
  id: string;
  recipientType: 'vendor' | 'delivery';
  recipientId: string;
  recipientName: string;
  periodLabel: string;
  orderCount: number;
  grossAmount: number;
  codCashDeducted: number;
  netPayoutAmount: number;
  upiOrNote?: string;
  status: 'paid';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionInvoice {
  id: string;
  vendorId: string;
  vendorName: string;
  monthLabel: string;
  amount: number;
  status: 'paid' | 'due';
  createdAt?: unknown;
  updatedAt?: unknown;
}
