export type PortalType = 'hub' | 'customer' | 'vendor' | 'delivery' | 'admin';

export const ADMIN_EMAIL = 'ganeshbhardwaj198@gmail.com';
export const ADMIN_UPI_ID = '7340292864@ybl';
export const DEFAULT_DELIVERY_FEE = 25;

// Strict Bhinmal, Rajasthan geofence (12 km radius from city center)
export const BHINMAL_CENTER_LAT = 25.004;
export const BHINMAL_CENTER_LNG = 72.264;
export const BHINMAL_MAX_RADIUS_KM = 12;

export function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function buildGoogleMapsDirUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  const dest = `${destLat.toFixed(6)},${destLng.toFixed(6)}`;
  const originPart =
    isValidCoord(originLat, originLng)
      ? `&origin=${originLat!.toFixed(6)},${originLng!.toFixed(6)}`
      : '';
  return `https://www.google.com/maps/dir/?api=1${originPart}&destination=${dest}&travelmode=driving`;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isSafeBannerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addMonthsToIsoDate(startIso: string, months: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return todayIsoDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const BHINMAL_AREAS = [
  'Mahaveer Chowk',
  'Station Road',
  'Khari Road',
  'Varah Shyam Mandir',
  'Magh Chowk',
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
  lat?: number;
  lng?: number;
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
export type PaymentStatus =
  | 'pending'
  | 'upi_submitted'
  | 'verified'
  | 'cod_pending'
  | 'cod_collected'
  | 'cod_online_collected';
export type CollectedMode = 'cash' | 'online_admin' | 'online_rider';

export type CancelledBy = 'customer' | 'vendor' | 'delivery' | 'admin';

export const RIDER_CANCEL_REASONS = [
  'Customer khana nahi lena chahta',
  'Customer phone nahi utha raha / unavailable',
  'Accident / bike problem ho gaya',
  'Khana kharab / gir gaya',
] as const;

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryArea: string;
  customerLat?: number;
  customerLng?: number;
  customerLocationUpdatedAt?: number;
  vendorId: string;
  vendorName: string;
  riderId: string;
  riderName: string;
  riderLat?: number;
  riderLng?: number;
  riderLocationUpdatedAt?: number;
  items: OrderItem[];
  itemsSubtotal: number;
  deliveryFee: number;
  discountAmount?: number;
  promoCode?: string;
  commissionAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  collectedMode?: CollectedMode;
  collectedAt?: number;
  upiRef?: string;
  status: OrderStatus;
  cancelReason?: string;
  cancelledBy?: CancelledBy;
  cancelledAt?: number;
  vendorSettled: boolean;
  riderSettled: boolean;
  vendorPayoutId?: string;
  riderPayoutId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getCodCollectionBucket(
  ord: Pick<Order, 'paymentMethod' | 'paymentStatus' | 'collectedMode'>
): 'none' | 'pending' | 'cash' | 'online_admin' | 'online_rider' {
  if (ord.paymentMethod !== 'cod') return 'none';
  if (ord.collectedMode === 'online_admin') return 'online_admin';
  if (ord.collectedMode === 'online_rider') return 'online_rider';
  if (ord.collectedMode === 'cash' || ord.paymentStatus === 'cod_collected') return 'cash';
  return 'pending';
}

export function isAmountHeldByRider(
  ord: Pick<Order, 'paymentMethod' | 'paymentStatus' | 'collectedMode'>
): boolean {
  const bucket = getCodCollectionBucket(ord);
  return bucket === 'cash' || bucket === 'online_rider';
}

export function formatOrderPaymentLabel(
  ord: Pick<Order, 'paymentMethod' | 'paymentStatus' | 'collectedMode'>
): string {
  if (ord.paymentMethod === 'upi_qr') {
    return ord.paymentStatus === 'verified' ? 'UPI QR (Verified)' : 'UPI QR (Pending Verify)';
  }
  const bucket = getCodCollectionBucket(ord);
  if (bucket === 'cash') return 'COD → Cash Liya';
  if (bucket === 'online_admin') return 'COD → Online (Admin QR)';
  if (bucket === 'online_rider') return 'COD → Online (Rider UPI)';
  return 'COD (Pending)';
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

export interface VendorPromotion {
  id: string;
  vendorId: string;
  vendorName: string;
  bannerUrl: string;
  tagline?: string;
  monthlyFee: number;
  durationMonths: number;
  totalFee: number;
  startDate: string;
  endDate: string;
  priority: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DiscountType = 'flat' | 'percent';

export interface PromoCode {
  id: string;
  code: string;
  vendorId: string;
  vendorName: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  description?: string;
  expiryDate?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function computePromoDiscount(promo: PromoCode, subtotal: number): number {
  if (!promo.isActive) return 0;
  if (promo.expiryDate && promo.expiryDate < todayIsoDate()) return 0;
  if (subtotal <= 0 || subtotal < (promo.minOrderAmount || 0)) return 0;
  let raw = 0;
  if (promo.discountType === 'flat') {
    raw = promo.discountValue;
  } else {
    raw = Math.floor((subtotal * promo.discountValue) / 100);
    if (promo.maxDiscount && promo.maxDiscount > 0) {
      raw = Math.min(raw, promo.maxDiscount);
    }
  }
  return Math.max(0, Math.min(Math.round(raw), subtotal));
}

export type NotificationCategory = 'new_hotel' | 'offer' | 'news';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
