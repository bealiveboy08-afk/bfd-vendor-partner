import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  ChevronLeft,
  Clock,
  ImagePlus,
  IndianRupee,
  Lock,
  LogOut,
  Plus,
  Power,
  QrCode,
  Store,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  db,
  formatDateTime,
  formatInr,
  OperationType,
  sanitizeId,
  sha256Hex,
  signInWithGooglePopup,
  sortByCreatedDesc,
  vendorSyntheticEmail,
} from '../../shared/firebase';
import {
  ADMIN_EMAIL,
  formatOrderPaymentLabel,
  GENERATED_IMAGES,
  getNetFoodAmount,
  getOrderFoodBucket,
  getOrderSettlementDate,
  isSameLocalDay,
  isSameLocalMonth,
  MenuItem,
  Order,
  OrderStatus,
  StaffProfile,
  VendorAccount,
  VendorStore,
} from '../../shared/types';
import { isValidImageSrc, uploadImageToCloudinary } from '../../shared/imageUpload';
import { LegalFooter } from '../../shared/components/LegalModal';

interface VendorAppProps {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  onBackToHub?: () => void;
}

type VendorTab = 'orders' | 'menu' | 'earnings';

export function VendorApp({ firebaseUser, authReady, onBackToHub }: VendorAppProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [providerHelp, setProviderHelp] = useState(false);

  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendor, setVendor] = useState<VendorStore | null>(null);
  const [vendorAccount, setVendorAccount] = useState<VendorAccount | null>(null);

  const [activeTab, setActiveTab] = useState<VendorTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  // Add new dish form
  const [showAddDish, setShowAddDish] = useState(false);
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState('Main Course');
  const [dishPrice, setDishPrice] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishPhotoUrl, setDishPhotoUrl] = useState('');
  const [dishPhotoBusy, setDishPhotoBusy] = useState(false);
  const [updatingPhotoId, setUpdatingPhotoId] = useState<string | null>(null);
  const [savingDish, setSavingDish] = useState(false);
  const [vendorError, setVendorError] = useState('');
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);

  const safeVendorErr = (err: unknown, op: OperationType, path: string, label: string) => {
    console.error(`Vendor Firestore ${op} error on ${path}:`, err);
    const code = (err as { code?: string })?.code ?? '';
    setVendorError(
      code === 'permission-denied'
        ? `${label} ki permission reject hui (permission-denied). Logout karke dubara login karein ya Admin Panel -> Hotels me "Sync Login" aur Active status check karwayein.`
        : `${label} error (${code || 'network issue'}). Dobara try karein.`
    );
  };

  // Auto-resolve vendor session if logged in as a vendor staff account
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (firebaseUser.email === ADMIN_EMAIL) return; // Admin uses explicit username/password gate below

    let cancelled = false;
    (async () => {
      try {
        const staffSnap = await getDoc(doc(db, 'staffProfiles', firebaseUser.uid));
        if (!cancelled && staffSnap.exists()) {
          const sp = staffSnap.data() as StaffProfile;
          if (sp.role === 'vendor' && sp.isActive) {
            setVendorId(sp.refId);
          }
        }
      } catch (err) {
        console.warn('Staff profile check:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Subscribe to vendor doc, menu, and orders once vendorId is active
  useEffect(() => {
    if (!vendorId || !authReady || !firebaseUser) return;

    const unsubVendor = onSnapshot(
      doc(db, 'vendors', vendorId),
      (snap) => {
        if (snap.exists()) setVendor(snap.data() as VendorStore);
      },
      (err) => safeVendorErr(err, OperationType.GET, `vendors/${vendorId}`, 'Hotel profile')
    );

    const unsubAcc = onSnapshot(
      doc(db, 'vendorAccounts', vendorId),
      (snap) => {
        if (snap.exists()) setVendorAccount(snap.data() as VendorAccount);
      },
      (err) => safeVendorErr(err, OperationType.GET, `vendorAccounts/${vendorId}`, 'Hotel account')
    );

    const unsubMenu = onSnapshot(
      query(collection(db, 'vendors', vendorId, 'menuItems'), limit(100)),
      (snap) => {
        setMenuItems(snap.docs.map((d) => d.data() as MenuItem));
      },
      (err) => safeVendorErr(err, OperationType.LIST, `vendors/${vendorId}/menuItems`, 'Menu items')
    );

    const unsubOrders = onSnapshot(
      query(
        collection(db, 'orders'),
        where('vendorId', '==', vendorId),
        limit(300)
      ),
      (snap) => {
        setOrders(sortByCreatedDesc(snap.docs.map((d) => d.data() as Order)));
      },
      (err) => safeVendorErr(err, OperationType.LIST, 'orders', 'Live orders')
    );

    return () => {
      unsubVendor();
      unsubAcc();
      unsubMenu();
      unsubOrders();
    };
  }, [vendorId, authReady, firebaseUser]);

  const handleVendorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      setLoginError('Enter the username and password provided by BFD Admin.');
      return;
    }

    setLoginBusy(true);
    setLoginError('');
    setProviderHelp(false);

    // 1. If currently signed in as Admin in preview, allow direct credential verification
    if (auth.currentUser?.email === ADMIN_EMAIL) {
      try {
        const hash = await sha256Hex(password);
        const snap = await getDocs(
          query(collection(db, 'vendorAccounts'), where('username', '==', cleanUser), limit(1))
        );
        if (snap.empty) {
          setLoginError(`No hotel found with username "${cleanUser}". Check Admin Panel -> Hotels & Cafes.`);
          setLoginBusy(false);
          return;
        }
        const acc = snap.docs[0].data() as VendorAccount;
        if (acc.passwordHash === hash) {
          setVendorId(acc.vendorId);
          setLoginBusy(false);
          return;
        }
        setLoginError('Incorrect password for this hotel username.');
        setLoginBusy(false);
        return;
      } catch (err) {
        console.warn('Admin vendor verify:', err);
      }
    }

    // 2. Standard standalone Firebase Email/Password login for Vendors
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        vendorSyntheticEmail(cleanUser),
        password
      );
      const staffSnap = await getDoc(doc(db, 'staffProfiles', cred.user.uid));
      if (!staffSnap.exists()) {
        setLoginError('No vendor store linked to this account. Contact BFD Admin.');
        await signOut(auth);
        setLoginBusy(false);
        return;
      }
      const sp = staffSnap.data() as StaffProfile;
      if (sp.role !== 'vendor') {
        setLoginError('This account is not a Hotel/Vendor login.');
        await signOut(auth);
        setLoginBusy(false);
        return;
      }
      if (!sp.isActive) {
        setLoginError('Aapka hotel account Admin ne deactivate kiya hua hai. Admin se sampark karein.');
        await signOut(auth);
        setLoginBusy(false);
        return;
      }
      setVendorError('');
      setVendorId(sp.refId);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setProviderHelp(true);
        setLoginError(
          'Email/Password login is not enabled yet in Firebase Console. Enable it under Authentication -> Sign-in method, or sign in as Admin in the Admin Panel to preview.'
        );
      } else {
        setLoginError(
          'Invalid username or password. Agar ye hotel Email/Password ON karne se pehle banaya tha, to Admin Panel -> Hotels & Cafes me "Sync Login" dabayein.'
        );
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleToggleOpen = async () => {
    if (!vendor) return;
    try {
      await updateDoc(doc(db, 'vendors', vendor.id), {
        isOpen: !vendor.isOpen,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      safeVendorErr(err, OperationType.UPDATE, `vendors/${vendor.id}`, 'Kitchen ON/OFF');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    if (orderBusyId) return;
    setOrderBusyId(orderId);
    setVendorError('');
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      safeVendorErr(err, OperationType.UPDATE, `orders/${orderId}`, 'Order status update');
    } finally {
      setOrderBusyId(null);
    }
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    if (!vendor) return;
    setVendorError('');
    try {
      await updateDoc(doc(db, 'vendors', vendor.id, 'menuItems', item.id), {
        isAvailable: !item.isAvailable,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      safeVendorErr(
        err,
        OperationType.UPDATE,
        `vendors/${vendor.id}/menuItems/${item.id}`,
        'Dish availability update'
      );
    }
  };

  const handleDishPhotoPick = async (file: File | null | undefined) => {
    if (!file) return;
    setDishPhotoBusy(true);
    setVendorError('');
    try {
      const uploadedUrl = await uploadImageToCloudinary(file, 'photo', 'bfd/dishes');
      setDishPhotoUrl(uploadedUrl);
    } catch (err) {
      setVendorError(err instanceof Error ? err.message : 'Photo upload fail hua. Dusri image try karein.');
    } finally {
      setDishPhotoBusy(false);
    }
  };

  const handleUpdateDishPhoto = async (item: MenuItem, file: File | null | undefined) => {
    if (!vendor || !file) return;
    setUpdatingPhotoId(item.id);
    setVendorError('');
    try {
      const uploadedUrl = await uploadImageToCloudinary(file, 'photo', 'bfd/dishes');
      await updateDoc(doc(db, 'vendors', vendor.id, 'menuItems', item.id), {
        imageUrl: uploadedUrl,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (err instanceof Error && !('code' in err)) {
        setVendorError(err.message);
      } else {
        safeVendorErr(
          err,
          OperationType.UPDATE,
          `vendors/${vendor.id}/menuItems/${item.id}`,
          'Dish photo update'
        );
      }
    } finally {
      setUpdatingPhotoId(null);
    }
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    const cleanName = dishName.trim().slice(0, 100);
    const cleanCat = (dishCategory.trim() || 'Specials').slice(0, 50);
    const cleanDesc = dishDesc.trim().slice(0, 240);
    const priceNum = Number(dishPrice);
    if (cleanName.length < 2) {
      setVendorError('Dish ka naam kam se kam 2 letters ka likhein.');
      return;
    }
    if (cleanCat.length < 2) {
      setVendorError('Category kam se kam 2 letters ki rakhein.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum <= 0 || priceNum > 25000) {
      setVendorError('Price ₹1 se ₹25,000 ke beech daalein.');
      return;
    }

    const safeImg = isValidImageSrc(dishPhotoUrl)
      ? dishPhotoUrl
      : isValidImageSrc(vendor.imageUrl)
      ? vendor.imageUrl!
      : GENERATED_IMAGES.paneerTikka;

    setSavingDish(true);
    setVendorError('');
    const itemId = `${sanitizeId(cleanName)}_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'vendors', vendor.id, 'menuItems', itemId), {
        id: itemId,
        vendorId: vendor.id,
        name: cleanName,
        description: cleanDesc,
        category: cleanCat,
        price: priceNum,
        isVeg: dishVeg,
        isAvailable: true,
        imageUrl: safeImg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDishName('');
      setDishPrice('');
      setDishDesc('');
      setDishPhotoUrl('');
      setShowAddDish(false);
    } catch (err) {
      safeVendorErr(err, OperationType.CREATE, `vendors/${vendor.id}/menuItems/${itemId}`, 'Add dish');
    } finally {
      setSavingDish(false);
    }
  };

  const handleDeleteDish = async (itemId: string) => {
    if (!vendor) return;
    setVendorError('');
    try {
      await deleteDoc(doc(db, 'vendors', vendor.id, 'menuItems', itemId));
    } catch (err) {
      safeVendorErr(
        err,
        OperationType.DELETE,
        `vendors/${vendor.id}/menuItems/${itemId}`,
        'Delete dish'
      );
    }
  };

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'delivered'),
    [orders]
  );

  const salesSummary = useMemo(() => {
    const now = new Date();
    const makeBucket = () => ({ total: 0, cash: 0, online: 0, count: 0 });
    const today = makeBucket();
    const month = makeBucket();
    const lifetime = makeBucket();

    for (const o of deliveredOrders) {
      const foodAmt = getNetFoodAmount(o);
      const bucket = getOrderFoodBucket(o);
      const dt = getOrderSettlementDate(o);

      const isOnlineBucket = bucket === 'online_checkout' || bucket === 'online_doorstep';

      lifetime.total += foodAmt;
      lifetime.count += 1;
      if (isOnlineBucket) lifetime.online += foodAmt;
      else lifetime.cash += foodAmt;

      if (dt && isSameLocalMonth(dt, now)) {
        month.total += foodAmt;
        month.count += 1;
        if (isOnlineBucket) month.online += foodAmt;
        else month.cash += foodAmt;
      }

      if (dt && isSameLocalDay(dt, now)) {
        today.total += foodAmt;
        today.count += 1;
        if (isOnlineBucket) today.online += foodAmt;
        else today.cash += foodAmt;
      }
    }

    return { today, month, lifetime };
  }, [deliveredOrders]);

  // --- LOGIN GATE ---
  if (!vendorId) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex flex-col">
        <header className="h-14 bg-white border-b border-stone-200 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBackToHub && (
              <button
                type="button"
                onClick={onBackToHub}
                className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-stone-600 hover:text-stone-900"
                aria-label="Back to App Hub"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <span className="font-display font-extrabold text-lg text-stone-900">
              BFD Vendor Partner
            </span>
          </div>
          <span className="text-xs font-medium text-stone-500">Hotel & Cafe App</span>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <form
            onSubmit={handleVendorLogin}
            className="w-full max-w-md bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#E85D04] flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-stone-900">Hotel / Cafe Login</h1>
              <p className="mt-1.5 text-sm text-stone-600">
                Sign in with the username and password issued by BFD Admin. Public signup is disabled.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Vendor Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g., mewar_dhaba"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E85D04]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Admin-assigned password"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E85D04]"
                />
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {loginError}
              </div>
            )}

            {providerHelp && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                <p className="font-bold">Standalone Phone Login Setup:</p>
                <p>
                  Firebase Console &rarr; Authentication &rarr; Sign-in method &rarr; <strong>Email/Password</strong> ON karein.
                </p>
                {auth.currentUser?.email !== ADMIN_EMAIL && (
                  <button
                    type="button"
                    onClick={() => void signInWithGooglePopup()}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-stone-900 text-white font-semibold text-xs"
                  >
                    Connect Admin Google Session for Testing
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full min-h-[48px] rounded-xl bg-[#E85D04] hover:bg-[#d15203] text-white font-bold text-sm transition-colors"
            >
              {loginBusy ? 'Verifying...' : 'Open Hotel Dashboard'}
            </button>
          </form>
        </main>
        <footer className="py-4 px-4 bg-white border-t border-stone-200">
          <LegalFooter />
        </footer>
      </div>
    );
  }

  // --- DEACTIVATED BY ADMIN ---
  if (vendor && !vendor.isActive) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-3xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-stone-900">{vendor.name} Deactivated</h1>
          <p className="text-sm text-stone-600">
            Your restaurant has been deactivated by BFD Admin. Please contact Admin to clear your monthly subscription ({formatInr(vendor.monthlyFee)}/month) and reactivate orders.
          </p>
          <button
            type="button"
            onClick={() => {
              setVendorId(null);
              setVendor(null);
              setVendorAccount(null);
              setOrders([]);
              setMenuItems([]);
              setVendorError('');
              if (auth.currentUser?.email !== ADMIN_EMAIL) void signOut(auth);
            }}
            className="min-h-[44px] px-5 rounded-xl bg-stone-900 text-white text-sm font-semibold"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-stone-200 px-4 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-stone-600 hover:text-stone-900"
              aria-label="Back to App Hub"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <p className="font-display font-bold text-sm sm:text-base text-stone-900 truncate">
              {vendor?.name || 'Hotel Kitchen'}
            </p>
            <p className="text-[11px] text-stone-500 truncate">{vendor?.area}, Bhinmal</p>
          </div>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`whitespace-nowrap ${activeTab === 'orders' ? 'text-[#E85D04] font-semibold' : 'text-stone-600'}`}
          >
            Live Orders ({orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`whitespace-nowrap ${activeTab === 'menu' ? 'text-[#E85D04] font-semibold' : 'text-stone-600'}`}
          >
            Menu ON/OFF ({menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('earnings')}
            className={`whitespace-nowrap ${activeTab === 'earnings' ? 'text-[#E85D04] font-semibold' : 'text-stone-600'}`}
          >
            Sales Dashboard
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {vendor && (
            <button
              type="button"
              onClick={handleToggleOpen}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                vendor.isOpen
                  ? 'bg-emerald-600 text-white'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {vendor.isOpen ? 'Kitchen ON' : 'Kitchen OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setVendorId(null);
              setVendor(null);
              setVendorAccount(null);
              setOrders([]);
              setMenuItems([]);
              setVendorError('');
              if (auth.currentUser?.email !== ADMIN_EMAIL) void signOut(auth);
            }}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-50"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 space-y-6">
        {vendorError && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start justify-between gap-3">
            <span className="font-medium break-words">{vendorError}</span>
            <button
              type="button"
              onClick={() => setVendorError('')}
              className="font-bold text-red-700 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* LIVE ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h1 className="text-xl font-extrabold text-stone-900">Incoming & Active Orders</h1>
              <span className="text-xs text-stone-500 tabular-nums">{orders.length} total</span>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center">
                <Store className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                <p className="font-semibold text-stone-900">No orders yet</p>
                <p className="text-sm text-stone-500 mt-1">
                  New orders placed by Bhinmal customers will appear here live.
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-base text-stone-900">{ord.customerName}</p>
                        <p className="text-xs text-stone-500 font-mono">
                          +91 {ord.customerPhone} · {ord.deliveryArea}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md tabular-nums">
                          <CalendarClock className="w-3 h-3 text-[#E85D04] shrink-0" />
                          Order: {formatDateTime(ord.createdAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-stone-900 tabular-nums">
                          {formatInr(getNetFoodAmount(ord))}
                        </span>
                        {(ord.discountAmount ?? 0) > 0 && (
                          <p className="text-[10px] font-medium text-emerald-700">
                            after -{formatInr(ord.discountAmount ?? 0)} promo
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="py-2 border-y border-stone-100 text-sm text-stone-800 space-y-1">
                      {ord.items.map((it) => (
                        <div key={it.itemId} className="flex justify-between">
                          <span>
                            {it.quantity} x {it.name}
                          </span>
                          <span className="tabular-nums text-stone-500">
                            {formatInr(it.price * it.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>
                        Status: <strong className="text-stone-900">{ord.status.replace(/_/g, ' ')}</strong>
                      </span>
                      <span>{formatOrderPaymentLabel(ord)}</span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {ord.status === 'placed' && (
                        <>
                          <button
                            type="button"
                            disabled={orderBusyId === ord.id}
                            onClick={() => void handleUpdateOrderStatus(ord.id, 'accepted')}
                            className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#E85D04] disabled:bg-stone-300 text-white text-xs font-bold"
                          >
                            {orderBusyId === ord.id ? 'Updating...' : 'Accept Order'}
                          </button>
                          <button
                            type="button"
                            disabled={orderBusyId === ord.id}
                            onClick={() => void handleUpdateOrderStatus(ord.id, 'cancelled')}
                            className="min-h-[42px] px-3 rounded-xl border border-red-200 disabled:opacity-50 text-red-600 text-xs font-bold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {ord.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={orderBusyId === ord.id}
                          onClick={() => void handleUpdateOrderStatus(ord.id, 'preparing')}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-amber-600 disabled:bg-stone-300 text-white text-xs font-bold"
                        >
                          {orderBusyId === ord.id ? 'Updating...' : 'Mark Preparing'}
                        </button>
                      )}
                      {ord.status === 'preparing' && (
                        <button
                          type="button"
                          disabled={orderBusyId === ord.id}
                          onClick={() => void handleUpdateOrderStatus(ord.id, 'ready_for_pickup')}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-emerald-600 disabled:bg-stone-300 text-white text-xs font-bold"
                        >
                          {orderBusyId === ord.id ? 'Updating...' : 'Ready for Pickup'}
                        </button>
                      )}
                      {ord.status === 'ready_for_pickup' && (
                        <p className="text-xs font-semibold text-emerald-700">
                          {ord.riderName
                            ? `Waiting for ${ord.riderName} to pick up`
                            : 'Waiting for Delivery Partner to claim'}
                        </p>
                      )}
                      {ord.status === 'cancelled' && (
                        <div className="w-full p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-0.5">
                          <p className="font-bold text-red-900">
                            Cancelled
                            {ord.cancelledBy
                              ? ` (by ${
                                  ord.cancelledBy === 'delivery'
                                    ? 'Delivery Partner'
                                    : ord.cancelledBy === 'vendor'
                                    ? 'Hotel / Vendor'
                                    : ord.cancelledBy === 'customer'
                                    ? 'Customer'
                                    : 'Admin'
                                })`
                              : ''}
                          </p>
                          {ord.cancelReason && (
                            <p className="font-medium">Reason: {ord.cancelReason}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MENU MANAGEMENT & ON/OFF TOGGLE TAB */}
        {activeTab === 'menu' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-stone-900">Your Menu Items</h1>
                <p className="text-xs text-stone-500">
                  Add dishes or switch unavailable dishes OFF immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddDish((v) => !v)}
                className="min-h-[44px] px-4 rounded-xl bg-[#E85D04] text-white text-xs font-bold flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {showAddDish ? 'Close Form' : 'Add New Dish'}
              </button>
            </div>

            {showAddDish && (
              <form
                onSubmit={handleAddDish}
                className="bg-white border border-stone-200 rounded-2xl p-5 grid sm:grid-cols-2 gap-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Dish Name
                  </label>
                  <input
                    type="text"
                    required
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="e.g., Dal Tadka & Jeera Rice"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    value={dishCategory}
                    onChange={(e) => setDishCategory(e.target.value)}
                    placeholder="e.g., Thali, Fast Food, Sweets"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Price (INR)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                    placeholder="180"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 text-sm tabular-nums"
                  />
                </div>
                <div className="flex items-end gap-3">
                  <button
                    type="button"
                    onClick={() => setDishVeg((v) => !v)}
                    className={`min-h-[42px] px-4 rounded-xl border text-xs font-bold ${
                      dishVeg
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border-red-600 bg-red-50 text-red-700'
                    }`}
                  >
                    {dishVeg ? 'Pure Veg' : 'Non-Veg'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingDish}
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-stone-900 text-white text-xs font-bold"
                  >
                    {savingDish ? 'Saving...' : 'Save Dish'}
                  </button>
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={dishDesc}
                    onChange={(e) => setDishDesc(e.target.value)}
                    placeholder="Short description (optional)"
                    maxLength={200}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3 p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300">
                  {isValidImageSrc(dishPhotoUrl) ? (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-stone-200 bg-white shrink-0">
                      <img
                        src={dishPhotoUrl}
                        alt="Dish preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setDishPhotoUrl('')}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                        aria-label="Remove dish photo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-stone-400 shrink-0">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1 min-w-[180px]">
                    <p className="text-xs font-bold text-stone-800">
                      Dish Photo (Optional)
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      JPG / PNG / WebP image upload karein (auto compress ho jayegi).
                    </p>
                  </div>
                  <label className="min-h-[40px] px-4 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
                    <ImagePlus className="w-4 h-4 text-[#E85D04]" />
                    <span>{dishPhotoBusy ? 'Uploading...' : dishPhotoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      className="hidden"
                      disabled={dishPhotoBusy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleDishPhotoPick(file);
                      }}
                    />
                  </label>
                </div>
              </form>
            )}

            <div className="bg-white border border-stone-200 rounded-2xl divide-y divide-stone-100">
              {menuItems.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  No menu items added yet. Click &ldquo;Add New Dish&rdquo; above.
                </div>
              ) : (
                menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1 w-full">
                      <img
                        src={
                          isValidImageSrc(item.imageUrl)
                            ? item.imageUrl
                            : isValidImageSrc(vendor?.imageUrl)
                            ? vendor?.imageUrl
                            : GENERATED_IMAGES.paneerTikka
                        }
                        alt={item.name}
                        className="w-16 h-16 sm:w-14 sm:h-14 rounded-xl object-cover border border-stone-200 bg-stone-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-1 w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                              item.isVeg ? 'border-emerald-600' : 'border-red-600'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                              }`}
                            />
                          </span>
                          <p className="font-bold text-sm sm:text-base text-stone-900 leading-snug break-words">
                            {item.name}
                          </p>
                        </div>
                        <p className="mt-1 text-xs font-medium text-stone-600 tabular-nums">
                          {item.category} · <span className="font-bold text-stone-900">{formatInr(item.price)}</span>
                        </p>
                        {item.description && (
                          <p className="mt-0.5 text-[11px] text-stone-500 line-clamp-1">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                      <label
                        className="min-h-[40px] px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        title="Change dish photo"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-[#E85D04]" />
                        <span>{updatingPhotoId === item.id ? 'Saving...' : 'Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/*"
                          className="hidden"
                          disabled={updatingPhotoId === item.id}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            void handleUpdateDishPhoto(item, file);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleToggleItemAvailability(item)}
                        className={`flex-1 sm:flex-initial min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                          item.isAvailable
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-red-100 text-red-700 border border-red-200 hover:bg-red-200'
                        }`}
                      >
                        {item.isAvailable ? 'ON (In Stock)' : 'OFF (Out)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDish(item.id)}
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 flex items-center justify-center text-stone-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 shrink-0"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SALES DASHBOARD & MONTHLY PLAN TAB */}
        {activeTab === 'earnings' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-stone-900">
                  Sales Dashboard (Direct Settlement)
                </h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  Sirf Food Bill track hota hai (delivery fee excluded). Omains order ka paisa hold nahi karta.
                </p>
              </div>
              {isValidImageSrc(vendor?.upiQrUrl) ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
                  <QrCode className="w-3.5 h-3.5" />
                  Hotel UPI QR Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Ask Admin to Upload UPI QR
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2">
                <p className="text-xs font-semibold text-stone-500">Today&apos;s Food Sales</p>
                <p className="text-2xl font-extrabold text-[#E85D04] tabular-nums">
                  {formatInr(salesSummary.today.total)}
                </p>
                <p className="text-[11px] text-stone-500 tabular-nums">
                  {salesSummary.today.count} delivered orders
                </p>
                <div className="pt-2 border-t border-stone-100 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
                    <p className="text-emerald-700 font-medium">Cash</p>
                    <p className="font-bold text-emerald-900 tabular-nums">
                      {formatInr(salesSummary.today.cash)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-sky-50 px-2.5 py-1.5">
                    <p className="text-sky-700 font-medium">Online QR</p>
                    <p className="font-bold text-sky-900 tabular-nums">
                      {formatInr(salesSummary.today.online)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2">
                <p className="text-xs font-semibold text-stone-500">This Month&apos;s Food Sales</p>
                <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
                  {formatInr(salesSummary.month.total)}
                </p>
                <p className="text-[11px] text-stone-500 tabular-nums">
                  {salesSummary.month.count} delivered orders
                </p>
                <div className="pt-2 border-t border-stone-100 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
                    <p className="text-emerald-700 font-medium">Cash</p>
                    <p className="font-bold text-emerald-900 tabular-nums">
                      {formatInr(salesSummary.month.cash)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-sky-50 px-2.5 py-1.5">
                    <p className="text-sky-700 font-medium">Online QR</p>
                    <p className="font-bold text-sky-900 tabular-nums">
                      {formatInr(salesSummary.month.online)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2">
                <p className="text-xs font-semibold text-stone-500">Total Lifetime Food Sales</p>
                <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
                  {formatInr(salesSummary.lifetime.total)}
                </p>
                <p className="text-[11px] text-stone-500 tabular-nums">
                  {salesSummary.lifetime.count} total delivered orders
                </p>
                <div className="pt-2 border-t border-stone-100 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
                    <p className="text-emerald-700 font-medium">Cash</p>
                    <p className="font-bold text-emerald-900 tabular-nums">
                      {formatInr(salesSummary.lifetime.cash)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-sky-50 px-2.5 py-1.5">
                    <p className="text-sky-700 font-medium">Online QR</p>
                    <p className="font-bold text-sky-900 tabular-nums">
                      {formatInr(salesSummary.lifetime.online)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-stone-500">Monthly Platform Rent</p>
                  <p className="mt-1 text-xl font-extrabold text-stone-900 tabular-nums">
                    {formatInr(vendorAccount?.monthlyFee ?? vendor?.monthlyFee ?? 0)}
                    <span className="text-xs font-medium text-stone-500"> / month</span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-700">
                    Status: {vendorAccount?.subscriptionStatus === 'paid' ? 'Paid' : 'Due'} · ₹0 order commission
                  </p>
                </div>
              </div>
              {isValidImageSrc(vendor?.upiQrUrl) && (
                <div className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center gap-4">
                  <img
                    src={vendor!.upiQrUrl}
                    alt="Hotel UPI QR"
                    className="w-16 h-16 rounded-xl object-contain border border-stone-200 bg-white shrink-0"
                  />
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-stone-900">Your Uploaded UPI QR</p>
                    <p className="text-stone-500">
                      Customers scan this directly at checkout or doorstep for food bills.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-bold text-stone-900">
                  Delivered Orders Food Bill Log
                </h2>
                <span className="text-xs text-stone-500 tabular-nums">
                  {deliveredOrders.length} orders
                </span>
              </div>
              {deliveredOrders.length === 0 ? (
                <p className="text-sm text-stone-500">
                  No delivered orders recorded yet. Food bill totals will update live here.
                </p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {deliveredOrders.map((ord) => {
                    const foodBucket = getOrderFoodBucket(ord);
                    const isOnlineFood = foodBucket === 'online_checkout' || foodBucket === 'online_doorstep';
                    return (
                      <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 truncate">
                            {ord.customerName}{' '}
                            <span className="font-mono text-[11px] font-normal text-stone-500">
                              ({ord.id.slice(-8)})
                            </span>
                          </p>
                          <p className="text-xs text-stone-500">
                            {formatDateTime(ord.createdAt)} · {formatOrderPaymentLabel(ord)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-stone-900 tabular-nums">
                            {formatInr(getNetFoodAmount(ord))}
                          </p>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              isOnlineFood
                                ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {isOnlineFood ? 'Online QR (Direct)' : 'Cash (via Rider)'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <footer className="pt-4 pb-2">
          <LegalFooter />
        </footer>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-3 h-16 pb-safe">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center justify-center ${
            activeTab === 'orders' ? 'text-[#E85D04]' : 'text-stone-500'
          }`}
        >
          <Clock className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Orders</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('menu')}
          className={`flex flex-col items-center justify-center ${
            activeTab === 'menu' ? 'text-[#E85D04]' : 'text-stone-500'
          }`}
        >
          <Utensils className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Menu ON/OFF</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('earnings')}
          className={`flex flex-col items-center justify-center ${
            activeTab === 'earnings' ? 'text-[#E85D04]' : 'text-stone-500'
          }`}
        >
          <IndianRupee className="w-5 h-5" />
          <span className="text-[11px] font-semibold mt-0.5">Sales</span>
        </button>
      </nav>
    </div>
  );
}
