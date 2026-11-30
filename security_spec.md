# BAAYAN Firestore Security Specification

## 1. Data Invariants
1. **Verified Admin Gate**: All admin reads of drafts and all admin writes to `/articles`, `/settings/automation`, and `/settings/pages` require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped admin email (`ashfakinan60@gmail.com`) or a trusted `/admins/{uid}` record.
2. **Draft Privacy & Public Feed Enforcement**: Unauthenticated and non-admin readers may only `get` or `list` `/articles` documents where `resource.data.autoStatus == 'published'`.
3. **Strict Schema & No Shadow Fields**: Every write enforces `hasAll` and `hasOnly` key allowlists, enum checks (`category`, `verificationStatus`, `origin`, `autoStatus`), and strict `.size()` caps to prevent resource exhaustion.
4. **PII & Plan Protection**: `/users/{userId}` documents contain user email and plan. Reads are restricted to the document owner (`request.auth.uid == userId`) or a verified admin. Users cannot self-upgrade their `plan` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: `request.auth.token = { email: "ashfakinan60@gmail.com", email_verified: false }` writing to `/articles/art-1` -> `PERMISSION_DENIED`.
2. **Non-Admin Creating Article**: Authenticated reader creating `/articles/art-2` -> `PERMISSION_DENIED`.
3. **Non-Admin Reading Admin Gate**: Authenticated non-admin calling `get` on `/settings/admin_gate` -> `PERMISSION_DENIED`.
4. **Client Writing Admin Gate**: Any client attempting to write `/settings/admin_gate` -> `PERMISSION_DENIED`.
5. **Public Listing Drafts**: Unauthenticated query on `/articles` without `where('autoStatus', '==', 'published')` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Article**: Verified admin adding `{ isTopSecret: true }` to `/articles/art-3` -> `PERMISSION_DENIED`.
7. **Oversized Headline Poisoning**: Verified admin writing a 20,000-character `title` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Verified admin creating `/articles/invalid id with spaces!` -> `PERMISSION_DENIED`.
9. **Non-Admin Toggling Automation**: Authenticated non-admin updating `/settings/automation` `{ autoPublish: true }` -> `PERMISSION_DENIED`.
10. **PII Blanket Read**: User A calling `get` or `list` on `/users/userB` -> `PERMISSION_DENIED`.
11. **Self-Upgrade Plan**: User A updating `/users/userA` `{ plan: "Pro Reader" }` -> `PERMISSION_DENIED`.
12. **Client Timestamp Tampering**: Admin creating `/articles/art-4` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
