import type {
  EntryCategory,
  EntryType,
  PaymentMode,
  PaymentStatus,
} from '../types/ledger';

export interface ParsedQuickEntry {
  amount: number | null;
  type: EntryType;
  paymentMode: PaymentMode;
  category: EntryCategory;
  particulars: string;
  partyName: string;
  paymentStatus: PaymentStatus;
  hasGstBill: boolean;
  detectedTokens: {
    hasExplicitType: boolean;
    hasExplicitMode: boolean;
    hasExplicitCategory: boolean;
    hasExplicitStatus: boolean;
    hasExplicitGst: boolean;
  };
}

const IN_KEYWORDS = new Set([
  'in',
  'credit',
  'cr',
  'received',
  'rcvd',
  'rec',
  'sale',
  'sales',
  'collection',
  'collections',
  'capital',
  'deposit',
  'income',
  'revenue',
  'added',
  'opening',
]);

const OUT_KEYWORDS = new Set([
  'out',
  'debit',
  'dr',
  'paid',
  'pay',
  'expense',
  'exp',
  'spent',
  'purchase',
  'bought',
  'advance',
  'salary',
  'wages',
  'rent',
  'bill',
  'fuel',
  'diesel',
  'petrol',
]);

const BANK_UPI_KEYWORDS = new Set([
  'upi',
  'bank',
  'gpay',
  'phonepe',
  'paytm',
  'neft',
  'imps',
  'rtgs',
  'online',
  'card',
  'cheque',
  'chq',
  'transfer',
  'qr',
]);

const CASH_KEYWORDS = new Set(['cash', 'drawer', 'galla', 'till', 'hand', 'notes']);

const GST_KEYWORDS = new Set(['gst', 'taxbill', 'gstbill', 'igst', 'cgst']);

const PENDING_KEYWORDS = new Set([
  'udhaar',
  'udhar',
  'pending',
  'due',
  'baaki',
  'baki',
  'unpaid',
]);

const STRIP_ONLY_KEYWORDS = new Set([
  'in',
  'out',
  'cr',
  'dr',
  'upi',
  'bank',
  'cash',
  'gpay',
  'phonepe',
  'paytm',
  'neft',
  'imps',
  'online',
  'gst',
  'udhaar',
  'udhar',
  'pending',
  'rs',
  'inr',
]);

function inferCategory(lower: string, type: EntryType): { category: EntryCategory; matched: boolean } {
  if (/\b(capital|opening\s+balance|owner\s+fund|invest|introduced)\b/.test(lower)) {
    return { category: 'Capital Added', matched: true };
  }
  if (/\b(sale|sales|counter|billing|customer\s+pay|collection|revenue|retail|wholesale\s+sale)\b/.test(lower)) {
    return { category: 'Sales & Revenue', matched: true };
  }
  if (/\b(staff|salary|wages|advance|bonus|labour|labor|helper|worker|boy|employee)\b/.test(lower)) {
    return { category: 'Staff & Wages', matched: true };
  }
  if (/\b(rent|electricity|power|water|internet|wifi|broadband|phone\s+bill|maintenance|utility|eb\s+bill)\b/.test(lower)) {
    return { category: 'Rent & Utilities', matched: true };
  }
  if (/\b(transport|fuel|diesel|petrol|tempo|auto|freight|courier|delivery|shipping|toll|loading|unloading|hamali)\b/.test(lower)) {
    return { category: 'Transport & Fuel', matched: true };
  }
  if (/\b(stock|material|inventory|goods|raw\s+material|purchase|packing|carton|boxes|wholesale)\b/.test(lower)) {
    return { category: 'Stock & Material', matched: true };
  }
  if (/\b(tea|chai|snacks|coffee|stationery|paper|printing|cleaning|office|petty|misc|water\s+can|broom)\b/.test(lower)) {
    return { category: 'Office & Petty Cash', matched: true };
  }
  if (/\b(trader|traders|supplier|vendor|distributor|enterprises|agency|agencies|corp|mills|hardware|distributors|mart|store|associates|sons|brothers|bros)\b/.test(lower)) {
    return { category: type === 'cash_in' ? 'Sales & Revenue' : 'Vendor Payment', matched: true };
  }

  return {
    category: type === 'cash_in' ? 'Sales & Revenue' : 'Office & Petty Cash',
    matched: false,
  };
}

function inferPartyName(cleanedParticulars: string): string {
  // Pattern 1: "Staff Ravi advance" or "Vendor Sharma"
  const rolePrefixMatch = cleanedParticulars.match(
    /\b(?:staff|vendor|supplier|customer|client|party|from|to)\s+([A-Z]?[a-z]+(?:\s+[A-Z][a-z]+)?)/i
  );
  if (rolePrefixMatch && rolePrefixMatch[1]) {
    const candidate = rolePrefixMatch[1].trim();
    if (!OUT_KEYWORDS.has(candidate.toLowerCase()) && !IN_KEYWORDS.has(candidate.toLowerCase())) {
      return toTitleCase(candidate);
    }
  }

  // Pattern 2: Business suffix like "Sharma Traders", "Patel Hardware", "Kiran Enterprises"
  const businessNameMatch = cleanedParticulars.match(
    /\b([A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:Traders|Enterprises|Suppliers|Agencies|Agency|Distributors|Hardware|Mills|Industries|Brothers|Bros|Sons|Associates|Mart|Store|Logistics|Travels))\b/i
  );
  if (businessNameMatch && businessNameMatch[1]) {
    return toTitleCase(businessNameMatch[1].trim());
  }

  return '';
}

function toTitleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function parseQuickEntry(raw: string): ParsedQuickEntry {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  // Extract first monetary amount (supports commas and optional ₹/Rs prefix, e.g., 12,500 or 12500.50 or 3.5k)
  let amount: number | null = null;
  let amountSpan = '';

  const kAmountMatch = trimmed.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*k\b/i);
  const stdAmountMatch = trimmed.match(/(?:₹|rs\.?\s*)?(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i);

  if (kAmountMatch && kAmountMatch[1]) {
    const parsed = parseFloat(kAmountMatch[1]) * 1000;
    if (Number.isFinite(parsed) && parsed > 0) {
      amount = Math.round(parsed * 100) / 100;
      amountSpan = kAmountMatch[0];
    }
  } else if (stdAmountMatch && stdAmountMatch[1]) {
    const parsed = parseFloat(stdAmountMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      amount = Math.round(parsed * 100) / 100;
      amountSpan = stdAmountMatch[0];
    }
  }

  const words = lower
    .replace(/[^\w\s₹.+-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  // Detect Type (Cash In vs Cash Out)
  let type: EntryType = 'cash_out';
  let hasExplicitType = false;

  if (words.includes('in') || words.includes('+in') || /^\+/.test(trimmed)) {
    type = 'cash_in';
    hasExplicitType = true;
  } else if (words.includes('out') || words.includes('-out') || /^-/.test(trimmed)) {
    type = 'cash_out';
    hasExplicitType = true;
  } else {
    const hasInSignal = words.some((w) => IN_KEYWORDS.has(w));
    const hasOutSignal = words.some((w) => OUT_KEYWORDS.has(w));
    if (hasInSignal && !hasOutSignal) {
      type = 'cash_in';
      hasExplicitType = true;
    } else if (hasOutSignal) {
      type = 'cash_out';
      hasExplicitType = true;
    }
  }

  // Detect Mode (Cash Drawer vs Bank / UPI)
  let paymentMode: PaymentMode = 'Cash Drawer';
  let hasExplicitMode = false;

  if (words.some((w) => BANK_UPI_KEYWORDS.has(w))) {
    paymentMode = 'Bank / UPI';
    hasExplicitMode = true;
  } else if (words.some((w) => CASH_KEYWORDS.has(w))) {
    paymentMode = 'Cash Drawer';
    hasExplicitMode = true;
  }

  // Detect GST Bill
  const hasGstBill = words.some((w) => GST_KEYWORDS.has(w));

  // Detect Udhaar / Pending status
  let paymentStatus: PaymentStatus = 'settled';
  const hasExplicitStatus = words.some((w) => PENDING_KEYWORDS.has(w));
  if (hasExplicitStatus) {
    paymentStatus = type === 'cash_in' ? 'pending_receive' : 'pending_pay';
  }

  // Build clean particulars by stripping detected amount and pure modifier tokens
  let remainder = trimmed;
  if (amountSpan) {
    remainder = remainder.replace(amountSpan, ' ');
  }
  const cleanWords = remainder
    .replace(/^[+-]\s*/, '')
    .split(/\s+/)
    .filter((token) => {
      const normalized = token.toLowerCase().replace(/[^a-z0-9]/g, '');
      return normalized.length > 0 && !STRIP_ONLY_KEYWORDS.has(normalized);
    });

  let particulars = cleanWords.join(' ').trim();
  if (!particulars && amount !== null) {
    particulars = type === 'cash_in' ? 'Counter Cash Receipt' : 'Business Expense';
  } else if (particulars) {
    // Capitalize first letter while preserving intentional capitals
    particulars = particulars.charAt(0).toUpperCase() + particulars.slice(1);
  }

  const { category, matched: hasExplicitCategory } = inferCategory(lower, type);
  const partyName = inferPartyName(particulars);

  return {
    amount,
    type,
    paymentMode,
    category,
    particulars,
    partyName,
    paymentStatus,
    hasGstBill,
    detectedTokens: {
      hasExplicitType,
      hasExplicitMode,
      hasExplicitCategory,
      hasExplicitStatus,
      hasExplicitGst: hasGstBill,
    },
  };
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatINR(amount: number, opts?: { showSign?: boolean; forceDecimals?: boolean }): string {
  const abs = Math.abs(amount);
  const formatted = opts?.forceDecimals
    ? new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(abs)
    : inrFormatter.format(abs);
  if (opts?.showSign) {
    if (amount > 0) return `+₹${formatted}`;
    if (amount < 0) return `-₹${formatted}`;
    return `₹${formatted}`;
  }
  return amount < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthPrefix(): string {
  return getTodayISO().slice(0, 7);
}

export function getCurrentTimeHHmm(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dateObj = new Date(year, month, day);
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
