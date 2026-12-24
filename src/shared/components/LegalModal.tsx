import { useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { ADMIN_EMAIL, BHINMAL_MAX_RADIUS_KM, DEFAULT_DELIVERY_FEE } from '../types';

export type LegalDocTab = 'privacy' | 'terms';

interface LegalModalProps {
  openTab: LegalDocTab | null;
  onClose: () => void;
  onSwitchTab: (tab: LegalDocTab) => void;
}

export function LegalModal({ openTab, onClose, onSwitchTab }: LegalModalProps) {
  if (!openTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={openTab === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
    >
      <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl border border-stone-200">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {openTab === 'privacy' ? (
              <ShieldCheck className="w-5 h-5 text-[#E85D04] shrink-0" />
            ) : (
              <FileText className="w-5 h-5 text-[#E85D04] shrink-0" />
            )}
            <h2 className="text-base sm:text-lg font-extrabold text-stone-900 truncate">
              {openTab === 'privacy'
                ? 'Privacy Policy — BFD (Omains)'
                : 'Terms & Conditions — BFD (Omains)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-100"
            aria-label="Close legal policy"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-stone-50 border-b border-stone-200 flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSwitchTab('privacy')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors ${
              openTab === 'privacy'
                ? 'bg-stone-900 text-white'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('terms')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors ${
              openTab === 'terms'
                ? 'bg-stone-900 text-white'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Terms &amp; Rent Agreement
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto text-xs sm:text-sm text-stone-700 space-y-4 leading-relaxed">
          <p className="text-[11px] font-medium text-stone-500">
            Last Updated: December 2026 · Operating Region: Bhinmal, Jalore, Rajasthan, India
          </p>

          {openTab === 'privacy' ? (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">1. Overview &amp; Indian Data Protection</h3>
                <p>
                  BFD (Bhinmal Food Delivery) respects your privacy and handles personal data in alignment with the Information Technology Act, 2000 and the Digital Personal Data Protection (DPDP) Act, 2023 of India. By using the BFD Customer, Vendor Partner, or Delivery Partner app, you consent to the collection and limited use of information described below.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">2. Information We Collect</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Account &amp; Contact Data:</strong> Full name, 10-digit Indian mobile number (verified via 6-digit OTP), and Bhinmal delivery locality/address landmark.</li>
                  <li><strong>Location (GPS) Data:</strong> Customer GPS coordinates are checked to confirm service availability within Bhinmal ({BHINMAL_MAX_RADIUS_KM} km radius) and assist delivery drop-off. Delivery partner live GPS is shared <strong>only while an assigned order is active</strong> and stops automatically when delivered or cancelled.</li>
                  <li><strong>Order &amp; Payment Metadata:</strong> Ordered items, bill total, promo code used, delivery fee, payment method (UPI QR or Cash on Delivery), and optional UPI reference/UTR number. <strong>We never collect or store your card numbers, bank passwords, or UPI MPIN.</strong></li>
                  <li><strong>Partner &amp; Staff Data:</strong> Hotel/cafe business details, shop photo, menu items, payment UPI QR code, vehicle info (for delivery partners), and direct order records.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">3. How We Use &amp; Protect Your Data</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>To authenticate your account safely and prevent unauthorized access or fake orders.</li>
                  <li>To process food orders, display hotel/rider UPI QR codes for direct payments, show live order status/tracking, and maintain accurate sales &amp; earnings records.</li>
                  <li>All database access is protected by encrypted HTTPS connections, Firebase Authentication, and strict role-based security rules so other customers cannot read your profile, phone number, or order history.</li>
                  <li><strong>No Data Selling:</strong> BFD (Omains) never sells, rents, or trades customer, hotel, or rider personal information to third-party advertisers.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">4. Limited Sharing</h3>
                <p>
                  Your data is shared strictly on a need-to-know basis to complete your delivery:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Partner Hotel / Cafe:</strong> Sees items ordered, area, and order status needed to prepare food.</li>
                  <li><strong>Assigned Delivery Partner:</strong> Sees customer name, mobile number, and delivery address/location pin while delivering that active order.</li>
                  <li><strong>Service Providers:</strong> Google Firebase (authentication &amp; secure database), Google Maps Platform (route/live tracking), and configured SMS OTP gateway (OTP delivery only).</li>
                  <li><strong>Legal Compliance:</strong> Only if required by applicable Indian law or lawful government/court order.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">5. Your Rights, Location Control &amp; Data Deletion</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>You can turn off or revoke GPS location permission anytime from your browser or phone settings.</li>
                  <li>You may request access, correction, or deletion of your account and personal records by emailing our Grievance &amp; Privacy Officer at <strong>{ADMIN_EMAIL}</strong> from your registered contact details (accounting/tax records required by law may be retained for the statutory period).</li>
                </ul>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">1. Service Area &amp; Customer Terms</h3>
                <p>
                  BFD operates strictly within <strong>Bhinmal, Rajasthan ({BHINMAL_MAX_RADIUS_KM} km radius)</strong>. Orders placed from outside the service area or using falsified location/OTP details may be blocked or cancelled.
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Customers pay the displayed hotel menu price plus the standard delivery fee (currently ₹{DEFAULT_DELIVERY_FEE}/order).</li>
                  <li>Hotel-specific promo codes grant discounts only when entered, active, and meeting the minimum order amount.</li>
                  <li>Orders can be cancelled by the customer while status is <em>placed</em> (before the hotel accepts the order).</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">2. Hotel / Vendor Partner Monthly Rent Model (0% Commission)</h3>
                <p>
                  BFD does <strong>not</strong> charge per-order commission on hotel food sales. Partner hotels &amp; cafes pay a <strong>fixed monthly platform rent of up to ₹2,500/month</strong> (as agreed in writing/onboarding with BFD Admin) for listing, order management, and digital access on the platform.
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Zero Order Commission &amp; Direct Settlement:</strong> Omains (BFD) does <strong>not</strong> hold or distribute order money. Customers pay 100% of the food bill directly to the Hotel/Vendor (via the hotel&apos;s UPI QR or Cash on Delivery) and pay the delivery charge directly to the Delivery Partner.</li>
                  <li><strong>Optional Top Promotions:</strong> Featured top-banner placements (e.g., ₹5,000/month for an agreed duration) are optional and billed separately from the monthly platform rent.</li>
                  <li><strong>Food Quality &amp; Pricing:</strong> Partner hotels are responsible for food safety, hygiene, FSSAI compliance, accurate menu pricing, and timely preparation.</li>
                  <li><strong>Rent Renewal &amp; Pause:</strong> Monthly rent is payable in advance for each billing month. If rent remains overdue after reminder, the listing may be temporarily paused until cleared.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">3. Delivery Partner Terms &amp; Direct Fee Collection</h3>
                <p>
                  Delivery partners operate using Admin-issued credentials and collect the agreed per-order delivery fee directly from the customer (via Cash or the rider&apos;s own UPI QR at the doorstep). On Cash-on-Delivery (COD) orders paid in cash, the delivery partner keeps the delivery fee and hands the food bill amount directly to the partner hotel. Riders must follow traffic safety rules and handle customer contact details strictly for order delivery.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">4. Account Security, Fair Use &amp; Misuse</h3>
                <p>
                  Users and partners must keep their login credentials and OTPs confidential. Any attempt to tamper with orders, fake payments/UPI UTRs, abuse promo codes, harass staff/customers, or bypass security controls may result in immediate account suspension.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-stone-900">5. Governing Law &amp; Contact</h3>
                <p>
                  These terms are governed by the laws of India, subject to the jurisdiction of courts in <strong>Bhinmal / Jalore District, Rajasthan</strong>. For partnership agreements, billing, or legal notices, contact: <strong>{ADMIN_EMAIL}</strong>.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function LegalFooter({ className = '' }: { className?: string }) {
  const [openTab, setOpenTab] = useState<LegalDocTab | null>(null);

  return (
    <>
      <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-stone-500 ${className}`}>
        <span>© {new Date().getFullYear()} BFD Bhinmal</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => setOpenTab('privacy')}
          className="underline hover:text-stone-900 font-medium"
        >
          Privacy Policy
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => setOpenTab('terms')}
          className="underline hover:text-stone-900 font-medium"
        >
          Terms &amp; Rent Policy
        </button>
      </div>
      <p className={`mt-2 text-xs font-extrabold tracking-[0.22em] uppercase text-[#E85D04] ${className.includes('justify-start') ? 'text-left' : 'text-center'}`}>
        OMAINS
      </p>
      <LegalModal
        openTab={openTab}
        onClose={() => setOpenTab(null)}
        onSwitchTab={(tab) => setOpenTab(tab)}
      />
    </>
  );
}
