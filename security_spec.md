# Till & Ledger — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document under `/users/{userId}` and its subcollections (`entries`, `settings`) is exclusively readable and writable by the authenticated user whose `request.auth.uid == userId`. Cross-user reads, queries, and writes are strictly denied.
2. **No Directory Enumeration**: Listing `/users` is globally denied so account emails and business names cannot be scraped.
3. **Master Gate Referential Integrity**: Entries and settings under `/users/{userId}/entries/{entryId}` and `/users/{userId}/settings/general` can only be created or updated if the parent profile document `/users/{userId}` exists.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, and `createdAt` are immutable once written. Server timestamps (`request.time`) are enforced on `createdAt` (create) and `updatedAt` (create/update).
5. **Bounded Payload & Type Hygiene**: Every string field enforces strict `.size()` bounds matching `firebase-blueprint.json`. Document IDs match `^[a-zA-Z0-9_\-]+$`. Monetary `amount` must be a finite positive number `> 0` and `<= 1000000000`.
6. **Zero Shadow Fields**: All creates enforce exact `hasAll` and `hasOnly` key sets; all updates are action-based and enforce `affectedKeys().hasOnly(...)` combined with full `isValid*()` schema validation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get` on `/users/userA/entries/entry1` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List Scraping**: User B attempts `list` on `/users/userA/entries` -> `PERMISSION_DENIED`.
3. **User Directory Scraping**: Authenticated User A attempts `list` on `/users` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Entry Create**: User A writes to `/users/userA/entries/e1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User A creates an entry with an extra `isAdmin: true` or `verified: true` key -> `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes an entry with document ID `../../admin` or a 200-char string -> `PERMISSION_DENIED`.
7. **Negative or Zero Amount Manipulation**: User A creates a ledger entry with `amount: -5000` or `amount: 0` -> `PERMISSION_DENIED`.
8. **Invalid Enum Injection**: User A creates an entry with `type: "transfer"` or `paymentMode: "Crypto"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A creates an entry with a backdated client timestamp instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: User A updates an existing entry trying to alter `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: User A updates `particulars` to a 5,000-character string or a boolean -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Write**: Authenticated User A attempts to write to `/users/userA/entries/e1` before `/users/userA` profile exists -> `PERMISSION_DENIED`.
