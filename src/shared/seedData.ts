import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  riderSyntheticEmail,
  sha256Hex,
  tryProvisionStaffAuth,
  vendorSyntheticEmail,
} from './firebase';
import { GENERATED_IMAGES } from './types';

export interface SeededCredential {
  role: 'Vendor' | 'Delivery Partner';
  name: string;
  username: string;
  password: string;
}

export async function seedBhinmalStarterData(): Promise<{
  credentials: SeededCredential[];
  providerNotice: boolean;
}> {
  const credentials: SeededCredential[] = [];
  let providerNotice = false;

  const starterVendors = [
    {
      id: 'mewar_royal_dhaba',
      name: 'Mewar Royal Dhaba',
      area: 'Station Road',
      cuisine: 'Rajasthani Thali, North Indian, Tandoor',
      prepTimeMins: 25,
      rating: 4.6,
      imageUrl: GENERATED_IMAGES.mewarDhaba,
      monthlyFee: 1499,
      phone: '9829011223',
      username: 'mewar_dhaba',
      pass: 'mewar123',
      items: [
        {
          id: 'dal_baati_churma',
          name: 'Special Dal Baati Churma Thali',
          description: '3 ghee-dipped baatis, panchmel dal, sweet choorma, lahsun chutney',
          category: 'Rajasthani Special',
          price: 220,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.heroThali,
        },
        {
          id: 'paneer_butter_masala',
          name: 'Paneer Butter Masala + 2 Garlic Naan',
          description: 'Rich tomato cashew gravy with soft malai paneer and tandoori naan',
          category: 'Main Course',
          price: 240,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.paneerTikka,
        },
        {
          id: 'ker_sangri_combo',
          name: 'Ker Sangri & 4 Bajra Roti',
          description: 'Traditional Marwadi desert delicacy served with desi ghee',
          category: 'Rajasthani Special',
          price: 190,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.mewarDhaba,
        },
      ],
    },
    {
      id: 'chauraha_bistro_cafe',
      name: 'Chauraha Bistro & Cafe',
      area: 'Mahaveer Chowk',
      cuisine: 'Pizza, Burgers, Cold Coffee, Fast Food',
      prepTimeMins: 20,
      rating: 4.5,
      imageUrl: GENERATED_IMAGES.bhinmalCafe,
      monthlyFee: 1199,
      phone: '9784022334',
      username: 'chauraha_cafe',
      pass: 'cafe123',
      items: [
        {
          id: 'margherita_woodfire',
          name: 'Farmhouse Cheese Margherita Pizza',
          description: 'Fresh mozzarella, basil, and crisp stone-baked crust (8 inch)',
          category: 'Pizzas',
          price: 199,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.bhinmalCafe,
        },
        {
          id: 'peri_peri_fries_coffee',
          name: 'Peri-Peri Fries & Cold Coffee Combo',
          description: 'Crispy spiced fries paired with thick hazelnut cold coffee',
          category: 'Combos',
          price: 165,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.bhinmalCafe,
        },
      ],
    },
    {
      id: 'ganesh_mishthan_chaat',
      name: 'Shree Ganesh Mishthan & Chaat',
      area: 'Bus Stand',
      cuisine: 'Kachori, Samosa, Jalebi, Sweets',
      prepTimeMins: 15,
      rating: 4.8,
      imageUrl: GENERATED_IMAGES.sweetsChaat,
      monthlyFee: 999,
      phone: '9414033445',
      username: 'ganesh_sweets',
      pass: 'sweets123',
      items: [
        {
          id: 'pyaaz_kachori_pair',
          name: 'Jodhpuri Pyaaz Kachori & Mirchi Vada (2 pcs)',
          description: 'Hot crisp kachori and stuffed mirchi vada with tamarind & mint chutney',
          category: 'Namkeen & Chaat',
          price: 70,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.marwadiSnacks,
        },
        {
          id: 'kesar_jalebi_box',
          name: 'Desi Ghee Kesar Jalebi (250g)',
          description: 'Crisp saffron-infused jalebi prepared fresh in pure ghee',
          category: 'Sweets',
          price: 130,
          isVeg: true,
          isAvailable: true,
          imageUrl: GENERATED_IMAGES.sweetsChaat,
        },
      ],
    },
  ];

  const starterRiders = [
    {
      id: 'rider_ramesh_bhinmal',
      name: 'Ramesh Bishnoi',
      phone: '9828112233',
      vehicleType: 'Bike (Hero Splendor)',
      vehicleNumber: 'RJ-16-BS-4412',
      perOrderFee: 25,
      username: 'ramesh_rider',
      pass: 'rider123',
    },
    {
      id: 'rider_vikram_bhinmal',
      name: 'Vikram Singh',
      phone: '9929445566',
      vehicleType: 'Scooter (Activa 6G)',
      vehicleNumber: 'RJ-16-SC-8821',
      perOrderFee: 25,
      username: 'vikram_rider',
      pass: 'rider123',
    },
  ];

  try {
    const batch = writeBatch(db);

    for (const v of starterVendors) {
      const authRes = await tryProvisionStaffAuth(vendorSyntheticEmail(v.username), v.pass);
      if (authRes.providerDisabled) providerNotice = true;
      const passwordHash = await sha256Hex(v.pass);

      batch.set(doc(db, 'vendors', v.id), {
        id: v.id,
        name: v.name,
        area: v.area,
        cuisine: v.cuisine,
        prepTimeMins: v.prepTimeMins,
        rating: v.rating,
        imageUrl: v.imageUrl,
        isActive: true,
        isOpen: true,
        ownerUid: authRes.uid ?? '',
        monthlyFee: v.monthlyFee,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'vendorAccounts', v.id), {
        vendorId: v.id,
        name: v.name,
        phone: v.phone,
        username: v.username,
        passwordHash,
        monthlyFee: v.monthlyFee,
        subscriptionStatus: 'paid',
        ownerUid: authRes.uid ?? '',
        isActive: true,
        lastFeePaidAt: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (authRes.uid) {
        batch.set(doc(db, 'staffProfiles', authRes.uid), {
          uid: authRes.uid,
          role: 'vendor',
          refId: v.id,
          username: v.username,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const item of v.items) {
        batch.set(doc(db, 'vendors', v.id, 'menuItems', item.id), {
          id: item.id,
          vendorId: v.id,
          name: item.name,
          description: item.description,
          category: item.category,
          price: item.price,
          isVeg: item.isVeg,
          isAvailable: item.isAvailable,
          imageUrl: item.imageUrl,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      credentials.push({
        role: 'Vendor',
        name: v.name,
        username: v.username,
        password: v.pass,
      });
    }

    for (const r of starterRiders) {
      const authRes = await tryProvisionStaffAuth(riderSyntheticEmail(r.username), r.pass);
      if (authRes.providerDisabled) providerNotice = true;
      const passwordHash = await sha256Hex(r.pass);

      batch.set(doc(db, 'deliveryPartners', r.id), {
        id: r.id,
        name: r.name,
        vehicleType: r.vehicleType,
        vehicleNumber: r.vehicleNumber,
        perOrderFee: r.perOrderFee,
        isActive: true,
        isOnline: true,
        ownerUid: authRes.uid ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'deliveryAccounts', r.id), {
        riderId: r.id,
        name: r.name,
        phone: r.phone,
        username: r.username,
        passwordHash,
        perOrderFee: r.perOrderFee,
        ownerUid: authRes.uid ?? '',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (authRes.uid) {
        batch.set(doc(db, 'staffProfiles', authRes.uid), {
          uid: authRes.uid,
          role: 'delivery',
          refId: r.id,
          username: r.username,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      credentials.push({
        role: 'Delivery Partner',
        name: r.name,
        username: r.username,
        password: r.pass,
      });
    }

    await batch.commit();
    return { credentials, providerNotice };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vendors/deliveryPartners');
  }
}
