import type { Timestamp } from 'firebase/firestore';

export type EntryType = 'cash_in' | 'cash_out';
export type PaymentMode = 'Cash Drawer' | 'Bank / UPI';
export type PaymentStatus = 'settled' | 'pending_receive' | 'pending_pay';

export const ENTRY_CATEGORIES = [
  'Sales & Revenue',
  'Capital Added',
  'Stock & Material',
  'Vendor Payment',
  'Staff & Wages',
  'Rent & Utilities',
  'Transport & Fuel',
  'Office & Petty Cash',
] as const;

export type EntryCategory = (typeof ENTRY_CATEGORIES)[number];

/**
 * Synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  NAME_MAX: 120,
  CLIENT_ID_MIN: 3,
  CLIENT_ID_MAX: 32,
  CLIENT_ID_PATTERN: /^[a-z0-9_-]{3,32}$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^\d{2}:\d{2}$/,
  PARTICULARS_MAX: 160,
  PARTY_NAME_MAX: 100,
  NOTE_MAX: 400,
  AMOUNT_MAX: 1_000_000_000,
} as const;

export interface UserProfile {
  uid: string;
  name: string;
  clientId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type: EntryType;
  amount: number;
  paymentMode: PaymentMode;
  particulars: string;
  category: EntryCategory;
  partyName: string;
  paymentStatus: PaymentStatus;
  hasGstBill: boolean;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LedgerEntryInput {
  date: string;
  time: string;
  type: EntryType;
  amount: number;
  paymentMode: PaymentMode;
  particulars: string;
  category: EntryCategory;
  partyName: string;
  paymentStatus: PaymentStatus;
  hasGstBill: boolean;
  note: string;
}

export interface LedgerEntryWithBalance extends LedgerEntry {
  runningBalance: number;
}

export interface GeneralSettings {
  ownerId: string;
  openingBalanceSet: boolean;
  lastEodCount: number;
  lastEodDate: string;
  updatedAt?: Timestamp;
}

export type DateFilterPreset = 'today' | 'month' | 'all' | 'custom';
export type ModeFilter = 'all' | 'Cash Drawer' | 'Bank / UPI' | 'gst';
