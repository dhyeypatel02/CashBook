import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  ENTRY_CATEGORIES,
  type EntryCategory,
  type GeneralSettings,
  type LedgerEntry,
  type LedgerEntryInput,
  type UserProfile,
} from '../types/ledger';
import { getCurrentTimeHHmm, getTodayISO } from './parser';

function generateSafeEntryId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `ent_${Date.now().toString(36)}_${randomPart}`;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function sanitizeCategory(cat: string): EntryCategory {
  if ((ENTRY_CATEGORIES as readonly string[]).includes(cat)) {
    return cat as EntryCategory;
  }
  return 'Office & Petty Cash';
}

function sanitizeAmount(amount: number): number {
  const rounded = Math.round(amount * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) {
    throw new Error('Amount must be greater than ₹0.');
  }
  if (rounded > BLUEPRINT_LIMITS.AMOUNT_MAX) {
    throw new Error('Amount exceeds maximum single entry limit.');
  }
  return rounded;
}

const CLIENT_AUTH_DOMAIN = 'clients.tillandledger.app';

export function normalizeClientId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function clientIdToAuthEmail(clientId: string): string {
  return `${normalizeClientId(clientId)}@${CLIENT_AUTH_DOMAIN}`;
}

export async function createUserProfileAndSettings(
  uid: string,
  profile: { name: string; clientId: string }
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const settingsPath = `users/${uid}/settings/general`;

  const sanitizedName = clampString(profile.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Client Account';
  const sanitizedClientId = normalizeClientId(profile.clientId).slice(0, BLUEPRINT_LIMITS.CLIENT_ID_MAX);

  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      name: sanitizedName,
      clientId: sanitizedClientId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'settings', 'general'), {
      ownerId: uid,
      openingBalanceSet: false,
      lastEodCount: 0,
      lastEodDate: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, settingsPath);
  }

  return {
    uid,
    name: sanitizedName,
    clientId: sanitizedClientId,
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const resolvedName =
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name
        : typeof raw.businessName === 'string' && raw.businessName.trim()
          ? raw.businessName
          : 'Client Account';
    const resolvedClientId =
      typeof raw.clientId === 'string' && raw.clientId.trim()
        ? raw.clientId
        : typeof raw.email === 'string'
          ? raw.email.split('@')[0] || ''
          : '';
    return {
      uid: typeof raw.uid === 'string' ? raw.uid : uid,
      name: resolvedName,
      clientId: resolvedClientId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const existing = await getUserProfile(user.uid);
  if (existing) return existing;

  const emailPrefix = (user.email || '').split('@')[0] || '';
  const sanitizedFallbackId =
    emailPrefix.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, BLUEPRINT_LIMITS.CLIENT_ID_MAX) ||
    `client_${user.uid.slice(0, 8).toLowerCase()}`;
  const validClientId =
    sanitizedFallbackId.length >= BLUEPRINT_LIMITS.CLIENT_ID_MIN
      ? sanitizedFallbackId
      : `cl_${sanitizedFallbackId}`;
  const fallbackName = user.displayName || validClientId;

  return createUserProfileAndSettings(user.uid, {
    name: fallbackName,
    clientId: validClientId,
  });
}

export async function getGeneralSettings(uid: string): Promise<GeneralSettings> {
  const path = `users/${uid}/settings/general`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', 'general'));
    if (snap.exists()) {
      return snap.data() as GeneralSettings;
    }
    const defaultSettings: GeneralSettings = {
      ownerId: uid,
      openingBalanceSet: false,
      lastEodCount: 0,
      lastEodDate: '',
    };
    await setDoc(doc(db, 'users', uid, 'settings', 'general'), {
      ...defaultSettings,
      updatedAt: serverTimestamp(),
    });
    return defaultSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGeneralSettings(
  uid: string,
  patch: Partial<Pick<GeneralSettings, 'openingBalanceSet' | 'lastEodCount' | 'lastEodDate'>>
): Promise<void> {
  const path = `users/${uid}/settings/general`;
  const ref = doc(db, 'users', uid, 'settings', 'general');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        openingBalanceSet: patch.openingBalanceSet ?? false,
        lastEodCount: Math.max(0, Math.min(patch.lastEodCount ?? 0, BLUEPRINT_LIMITS.AMOUNT_MAX)),
        lastEodDate: patch.lastEodDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(patch.lastEodDate) ? patch.lastEodDate : '',
        updatedAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (typeof patch.openingBalanceSet === 'boolean') {
        updatePayload.openingBalanceSet = patch.openingBalanceSet;
      }
      if (typeof patch.lastEodCount === 'number' && Number.isFinite(patch.lastEodCount)) {
        updatePayload.lastEodCount = Math.max(
          0,
          Math.min(Math.round(patch.lastEodCount * 100) / 100, BLUEPRINT_LIMITS.AMOUNT_MAX)
        );
      }
      if (typeof patch.lastEodDate === 'string') {
        updatePayload.lastEodDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(patch.lastEodDate)
          ? patch.lastEodDate
          : '';
      }
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToEntries(
  uid: string,
  onData: (entries: LedgerEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/entries`;
  const entriesQuery = query(
    collection(db, 'users', uid, 'entries'),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    entriesQuery,
    (snapshot) => {
      const rows: LedgerEntry[] = snapshot.docs.map((docSnap) => docSnap.data() as LedgerEntry);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createLedgerEntry(uid: string, input: LedgerEntryInput): Promise<string> {
  const entryId = generateSafeEntryId();
  const path = `users/${uid}/entries/${entryId}`;

  const date = BLUEPRINT_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO();
  const time = BLUEPRINT_LIMITS.TIME_PATTERN.test(input.time) ? input.time : getCurrentTimeHHmm();
  const amount = sanitizeAmount(input.amount);
  const particulars = clampString(input.particulars, BLUEPRINT_LIMITS.PARTICULARS_MAX);
  if (!particulars) {
    throw new Error('Particulars description is required.');
  }

  const payload = {
    id: entryId,
    ownerId: uid,
    date,
    time,
    type: input.type === 'cash_in' ? 'cash_in' : 'cash_out',
    amount,
    paymentMode: input.paymentMode === 'Bank / UPI' ? 'Bank / UPI' : 'Cash Drawer',
    particulars,
    category: sanitizeCategory(input.category),
    partyName: clampString(input.partyName || '', BLUEPRINT_LIMITS.PARTY_NAME_MAX),
    paymentStatus:
      input.paymentStatus === 'pending_receive' || input.paymentStatus === 'pending_pay'
        ? input.paymentStatus
        : 'settled',
    hasGstBill: Boolean(input.hasGstBill),
    note: clampString(input.note || '', BLUEPRINT_LIMITS.NOTE_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'entries', entryId), payload);
    return entryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLedgerEntry(
  uid: string,
  entryId: string,
  input: LedgerEntryInput
): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  const date = BLUEPRINT_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO();
  const time = BLUEPRINT_LIMITS.TIME_PATTERN.test(input.time) ? input.time : getCurrentTimeHHmm();
  const amount = sanitizeAmount(input.amount);
  const particulars = clampString(input.particulars, BLUEPRINT_LIMITS.PARTICULARS_MAX);
  if (!particulars) {
    throw new Error('Particulars description is required.');
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
      date,
      time,
      type: input.type === 'cash_in' ? 'cash_in' : 'cash_out',
      amount,
      paymentMode: input.paymentMode === 'Bank / UPI' ? 'Bank / UPI' : 'Cash Drawer',
      particulars,
      category: sanitizeCategory(input.category),
      partyName: clampString(input.partyName || '', BLUEPRINT_LIMITS.PARTY_NAME_MAX),
      paymentStatus:
        input.paymentStatus === 'pending_receive' || input.paymentStatus === 'pending_pay'
          ? input.paymentStatus
          : 'settled',
      hasGstBill: Boolean(input.hasGstBill),
      note: clampString(input.note || '', BLUEPRINT_LIMITS.NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markEntrySettled(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
      paymentStatus: 'settled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLedgerEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordOpeningBalances(
  uid: string,
  cashAmount: number,
  bankAmount: number
): Promise<void> {
  const today = getTodayISO();
  const nowTime = getCurrentTimeHHmm();

  if (cashAmount > 0) {
    await createLedgerEntry(uid, {
      date: today,
      time: nowTime,
      type: 'cash_in',
      amount: cashAmount,
      paymentMode: 'Cash Drawer',
      particulars: 'Opening Cash Drawer Balance',
      category: 'Capital Added',
      partyName: '',
      paymentStatus: 'settled',
      hasGstBill: false,
      note: 'Initial physical cash in drawer',
    });
  }

  if (bankAmount > 0) {
    await createLedgerEntry(uid, {
      date: today,
      time: nowTime,
      type: 'cash_in',
      amount: bankAmount,
      paymentMode: 'Bank / UPI',
      particulars: 'Opening Bank & UPI Balance',
      category: 'Capital Added',
      partyName: '',
      paymentStatus: 'settled',
      hasGstBill: false,
      note: 'Initial bank and UPI balance',
    });
  }

  await saveGeneralSettings(uid, { openingBalanceSet: true });
}
