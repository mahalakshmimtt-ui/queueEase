# QueueEase Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Isolation**: A visitor can never read or modify another visitor's `/users/{uid}`, `/tokens/{tokenId}`, `/appointments/{appointmentId}`, or `/notifications/{notificationId}`.
2. **PII Separation**: Public real-time queue tracking and waiting-room TV screens read exclusively from `/queueBoard/{tokenId}`, which contains zero personal identifiers (`visitorName`, `email`, `phone`, `visitorId` are forbidden).
3. **No Self-Assigned Privileges**: Users registering `/users/{uid}` must have `role == 'visitor'` unless they are verified in `/admins` or `/staff` (or match the bootstrapped verified admin email). Users can never modify `role`, `/admins/*`, or `/staff/*`.
4. **Atomic Monotonic Tokens**: Visitors creating a token must pass a valid `serviceId` that exists in `/services`, set `status == 'waiting'`, set `visitorId == request.auth.uid`, and increment `/counters/{serviceId}.lastNumber` strictly by `+1` in the same transaction while also creating the matching `/queueBoard/{tokenId}` document (`existsAfter` check).
5. **Immutable Core Fields**: `visitorId`, `tokenId`, `tokenNumber`, `seqNumber`, `serviceId`, `centreId`, and `createdAt` cannot be modified after creation.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields set during writes must equal `request.time`.
7. **Staff-Only Queue Controls**: Calling next, pausing, skipping, completing, recalling tokens, editing service centres, and resetting demo data require verified `isStaff()` or `isAdmin()`.
8. **Terminal State Locking**: Once a token or appointment reaches `completed` or `cancelled`, non-admin users cannot transition it back to `waiting` or `serving`.
9. **Path ID & Size Hardening**: Every single-doc path parameter passes `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_-]+$`), and every string/list field enforces strict length bounds.
10. **Strict Schema Enforcement**: Every `create` verifies `keys().hasAll(...)` and `keys().hasOnly(...)`, and every `update` verifies `affectedKeys().hasOnly(...)` inside an action-based update pattern wrapped by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Signup**: Visitor creates `/users/v1` with `{ role: "admin", ... }` -> DENIED.
2. **Role Self-Promotion on Update**: Visitor updates `/users/v1` with `{ role: "staff" }` -> DENIED.
3. **Unverified Email Spoof**: Caller with `email: "mahalakshmimtt@gmail.com"` and `email_verified: false` tries to write `/centres/citycare` -> DENIED.
4. **Cross-Visitor Token Read**: Visitor A calls `get` or `list` on `/tokens` owned by Visitor B -> DENIED.
5. **Visitor Forged Queue Call**: Visitor tries to update their own `/tokens/t1` to `{ status: "serving" }` -> DENIED.
6. **Shadow Field Injection**: Visitor creates `/tokens/t1` with extra ghost field `{ isPriorityVIP: true }` -> DENIED.
7. **Counter Tampering**: Visitor tries to jump `/counters/general-consultation` from `lastNumber: 15` to `lastNumber: 999` or decrement it -> DENIED.
8. **Orphan Token Without QueueBoard Sync**: Visitor creates `/tokens/t1` without atomically creating `/queueBoard/t1` -> DENIED.
9. **PII Leak in QueueBoard**: Client writes `{ visitorName: "Alice" }` into `/queueBoard/t1` -> DENIED.
10. **Resource Exhaustion / ID Poisoning**: Caller creates `/tokens/` with a 1500-char ID or `notes` of 10,000 chars -> DENIED.
11. **Terminal State Resurrection**: Visitor updates a `cancelled` token back to `waiting` -> DENIED.
12. **Client-Spoofed Timestamp**: Caller creates `/appointments/a1` with backdated `createdAt` instead of `serverTimestamp()` -> DENIED.
