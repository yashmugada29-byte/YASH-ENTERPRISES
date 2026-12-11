# Security Specification — Yash Enterprises Firestore Rules

## 1. Data Invariants
1. **Strict Owner-Only Analytics & PII Isolation**: All `Customer`, `Order`, and `UserSettings` records—as well as listing and managing `WholesaleInquiry` leads—are strictly restricted to the verified Yash Enterprises owner: either a verified Firebase Phone Auth OTP session for `+919505244584` (`sign_in_provider == 'phone'`) OR a verified owner Google account (`yashmugada29@gmail.com`, `pivotglobal29@gmail.com`). Non-owner authenticated users cannot read, list, create, update, or delete any customer analytics data; verified storefront buyers may only submit (`create`) new wholesale inquiries.
2. **Relational Integrity**: An `Order` document cannot be created unless its referenced `/customers/{customerId}` exists.
3. **Immutable Audit Fields**: `ownerId`, `customerId` (on orders), and `createdAt` can never be mutated after document creation.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
5. **Terminal State Locking**: Once an `Order` reaches `deliveryStatus == 'Cancelled'`, or a `WholesaleInquiry` reaches `status == 'Closed'`, non-admin updates are blocked. Once `deliveryStatus == 'Delivered'`, non-admin updates may only update `paymentStatus` and `updatedAt`.
6. **Privilege Escalation Prevention**: Client writes to `/admins/{adminUid}` are unconditionally denied.

## 2. The Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Customer Create**: Creating `/customers/cust_1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection on Customer Create**: Adding undocumented field `isVipAdmin: true` to a valid Customer create payload.
3. **ID Poisoning**: Attempting to create `/customers/../../../etc/passwd` or a 200-character invalid ID failing `isValidId()`.
4. **Orphan Order Creation**: Creating `/orders/ord_1` referencing a non-existent `customerId: "ghost_customer"`.
5. **Cross-Tenant Order Hijack**: Creating `/orders/ord_2` referencing another user's existing `customerId`.
6. **Client Timestamp Forgery**: Creating a customer with a backdated `createdAt` (`2020-01-01T00:00:00Z`) instead of `request.time`.
7. **Immutable Field Mutation**: Updating an order's `ownerId` or `customerId` or `createdAt`.
8. **Value Poisoning on Update**: Updating `Order.paymentStatus` to `"HACKED"` or a 2MB string.
9. **Terminal State Bypass**: Updating `Order.deliveryStatus` from `'Cancelled'` back to `'Dispatched'` as a non-admin.
10. **PII Blanket Read**: Attempting `get` or `list` on `/customers` as an authenticated user without owning the documents.
11. **Unverified Email Write**: Attempting to create a customer when `request.auth.token.email_verified == false`.
12. **Admin Escalation**: Attempting to write `/admins/{attackerUid}` with `{ enabled: true }`.
