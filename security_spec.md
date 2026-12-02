# Security Specification — Instant Pest Control Management System

## 1. Data Invariants
1. **Super Admin Authority**: Only verified Super Admins (`ffalcondigitaltech@gmail.com` or UIDs in `/admins/{uid}`) may create, edit, or delete chemicals, pricing, technicians, or company settings, or delete usage logs.
2. **Price & Supplier Isolation**: Chemical unit prices and supplier names reside exclusively in `/chemicalPricing/{chemicalId}` and are readable/writable ONLY by Super Admins. Technicians receive `PERMISSION_DENIED` on any read or list attempt.
3. **Technician PII Isolation**: Phone numbers, email addresses, and password hashes reside in `/technicians/{technicianId}/private/credentials`, isolated from the operational `/technicians/{technicianId}` roster, readable only by Super Admins or the linked technician UID.
4. **Immutable Usage Logs**: Once a field technician submits a `/usageLogs/{logId}` document, neither the technician nor any other non-admin user may edit or delete it. `technicianAuthUid` must equal `request.auth.uid`, `chemicalId` must reference an existing `/chemicals/{chemicalId}` document, and `createdAt` must equal `request.time`.
5. **Restricted Stock Deduction**: Non-admin technicians may ONLY update `currentRemaining` and `updatedAt` on `/chemicals/{chemicalId}`, strictly decreasing `currentRemaining` (`incoming().currentRemaining < existing().currentRemaining && incoming().currentRemaining >= 0`) with `updatedAt == request.time`. They can never increase stock, edit names, units, or expiry dates, or delete chemicals.
6. **Strict List Scoping**: All `allow list` rules evaluate `resource.data` or `isAdmin()` with zero blanket `isSignedIn()` reads and zero `get()`/`exists()` inside list rules.

## 2. The Dirty Dozen Adversarial Payloads
1. **Price Exfiltration (Technician reads `/chemicalPricing/chem-1`)**: Non-admin attempts `get` or `list` on `/chemicalPricing`. Expected: `PERMISSION_DENIED`.
2. **PII Exfiltration (Technician B reads Technician A credentials)**: Non-owner non-admin attempts `get` on `/technicians/tech-a/private/credentials`. Expected: `PERMISSION_DENIED`.
3. **Admin Privilege Escalation (Self-Write to `/admins/{uid}`)**: Non-admin attempts to create their own document in `/admins`. Expected: `PERMISSION_DENIED`.
4. **Email Spoofing (`email_verified == false`)**: Attacker spoofs admin email without `email_verified == true`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection on Chemical Create/Update**: Payload contains extra ghost field `isApproved: true` or `price: 0`. Expected: `PERMISSION_DENIED`.
6. **Technician Arbitrary Stock Inflation**: Technician attempts to update `/chemicals/chem-1` increasing `currentRemaining` from `40` to `999`. Expected: `PERMISSION_DENIED`.
7. **Technician Editing Chemical Metadata**: Technician attempts to update `name` or `expiryDate` on `/chemicals/chem-1`. Expected: `PERMISSION_DENIED`.
8. **Technician Deleting Stock or Usage Log**: Technician calls `delete` on `/chemicals/chem-1` or `/usageLogs/log-1`. Expected: `PERMISSION_DENIED`.
9. **Usage Log Identity Spoofing**: Technician A creates `/usageLogs/log-x` with `technicianAuthUid: "other-uid"`. Expected: `PERMISSION_DENIED`.
10. **Orphaned Usage Log (Non-existent Chemical)**: Technician creates `/usageLogs/log-x` pointing to `chemicalId: "non-existent-chem"`. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Client creates `/usageLogs/log-x` with backdated `createdAt` not matching `request.time`. Expected: `PERMISSION_DENIED`.
12. **Resource Poisoning (Oversized ID / String)**: Payload uses 2KB document ID or invalid characters (`../admin`) or 500-char chemical name. Expected: `PERMISSION_DENIED`.
