/**
 * Security Rules Verification Specification for Yash Enterprises
 * Documents the Dirty Dozen adversarial payloads and expected PERMISSION_DENIED assertions.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  mitigatedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Customer Create',
    operation: 'create',
    path: '/customers/cust_spoof',
    auth: { uid: 'attacker_uid', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'victim_uid', name: 'Spoof' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'isValidCustomer(incoming()) checks incoming().ownerId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Customer Create',
    operation: 'create',
    path: '/customers/cust_shadow',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'user_1', name: 'Test', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'data.keys().hasOnly([...]) rejects undocumented fields',
  },
  {
    id: 3,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/customers/invalid$id!with*bad#chars',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'user_1' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'isValidId(customerId) enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars',
  },
  {
    id: 4,
    name: 'Orphan Order Creation',
    operation: 'create',
    path: '/orders/ord_orphan',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'user_1', customerId: 'nonexistent_cust' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'exists(/databases/$(database)/documents/customers/$(incoming().customerId))',
  },
  {
    id: 5,
    name: 'Cross-Tenant Order Hijack',
    operation: 'create',
    path: '/orders/ord_hijack',
    auth: { uid: 'attacker_uid', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'attacker_uid', customerId: 'victim_cust_id' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'get(/customers/$(customerId)).data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/customers/cust_time',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'user_1', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 7,
    name: 'Immutable Owner Mutation on Order Update',
    operation: 'update',
    path: '/orders/ord_1',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { ownerId: 'other_uid' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'incoming().ownerId == existing().ownerId and affectedKeys().hasOnly(...)',
  },
  {
    id: 8,
    name: 'Value Poisoning on Order Payment Update',
    operation: 'update',
    path: '/orders/ord_1',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { paymentStatus: 'INVALID_ENUM_VALUE' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'isValidOrder(incoming()) validates paymentStatus in enum allowlist',
  },
  {
    id: 9,
    name: 'Terminal State Bypass on Cancelled Order',
    operation: 'update',
    path: '/orders/ord_cancelled',
    auth: { uid: 'user_1', email: 'u@example.com', email_verified: true },
    payload: { deliveryStatus: 'Dispatched' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'existing().deliveryStatus != "Cancelled" gate on non-admin updates',
  },
  {
    id: 10,
    name: 'PII Blanket Read on Customers Collection',
    operation: 'list',
    path: '/customers',
    auth: { uid: 'other_user', email: 'o@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'allow list: if isVerifiedUser() && (resource.data.ownerId == request.auth.uid || isAdmin())',
  },
  {
    id: 11,
    name: 'Unverified Email Write & Admin Spoofing',
    operation: 'create',
    path: '/customers/cust_unverified',
    auth: { uid: 'spoof_uid', email: 'yashmugada29@gmail.com', email_verified: false },
    payload: { ownerId: 'spoof_uid' },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: 'isVerifiedUser() and isAdmin() both require request.auth.token.email_verified == true',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Role Escalation',
    operation: 'create',
    path: '/admins/attacker_uid',
    auth: { uid: 'attacker_uid', email: 'a@example.com', email_verified: true },
    payload: { enabled: true },
    expectedResult: 'PERMISSION_DENIED',
    mitigatedBy: '/admins/{adminUid} denies all client writes',
  },
];
