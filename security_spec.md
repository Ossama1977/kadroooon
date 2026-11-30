# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. Every document in `branches`, `employees`, `attendance`, `reports`, `qr_codes`, `notifications`, `backups`, and `app_links` MUST be owned by a verified authenticated user (`ownerId == request.auth.uid`) or accessed by the verified bootstrap administrator (`osamaelsamad23@gmail.com`).
2. All document IDs (`{branchId}`, `{employeeId}`, `{recordId}`, `{reportId}`, `{qrId}`, `{notificationId}`, `{backupId}`, `{linkId}`) MUST pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
3. All strings have explicit `.size()` bounds to prevent resource-exhaustion / Denial-of-Wallet writes; photo payloads are capped strictly (`<= 120000` chars compressed JPEG).
4. Document creation MUST enforce exact `keys().hasAll(...)` and `keys().hasOnly(...)` schema validation and `createdAt == request.time`.
5. Updates MUST preserve immutable `ownerId` and `createdAt`, validate `updatedAt == request.time` (where applicable), and restrict mutable keys using `affectedKeys().hasOnly(...)`.
6. List queries MUST enforce `resource.data.ownerId == request.auth.uid || isAdmin()` at rule evaluation time (never blanket `isSignedIn()` reads).

## 2. The "Dirty Dozen" Payloads (Security Assertions)
1. **Unauthenticated Write**: Writing to `/branches/B1` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Writing to `/employees/E1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: Creating `/attendance/R1` with `ownerId: "victim-uid"` when `request.auth.uid == "attacker-uid"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: Creating `/branches/B1` with extra field `isSuperAdmin: true` -> `PERMISSION_DENIED` (blocked by `hasOnly()`).
5. **Giant String Poisoning (DoW)**: Setting `notes` > 500 chars or `photoDataUrl` > 120KB -> `PERMISSION_DENIED`.
6. **Bad Document ID Poisoning**: Creating `/branches/bad$id/..` with invalid chars or >128 chars -> `PERMISSION_DENIED`.
7. **Immutable Owner Tampering**: Updating `ownerId` on `/employees/E1` -> `PERMISSION_DENIED`.
8. **Immutable CreatedAt Tampering**: Updating `createdAt` on `/branches/B1` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Setting `createdAt` to past/future client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Unauthorized Blanket List**: Non-admin running unrestricted `list` across another user's records -> `PERMISSION_DENIED`.
11. **Terminal State Bypass on Attendance Approval**: Regular non-admin changing an already `approved` or `rejected` record without admin privilege -> `PERMISSION_DENIED`.
12. **Privilege Escalation via Admins Collection**: Non-admin creating `/admins/{uid}` -> `PERMISSION_DENIED`.
