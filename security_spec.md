# Security Specification — Rajthanee Nong Khae Hospital ICWN/ICN System

## 1. Data Invariants
1. **Strict RBAC Hierarchy**:
   - Level 1 (`public`): Can read `visibility == 'dashboard'` aggregate/anonymized operational data (`kpiRecords`, `infectionCases`, `handHygieneAssessments`, `trainingVideos`). Cannot write any clinical or KPI data, and cannot read other users' `/users/{uid}` PII.
   - Level 2 (`icwn`): Can create & update `kpiRecords`, `handHygieneAssessments`, `trainingVideos`, and create `infectionCases` (strictly initialized as `ipcStatus == 'pending'`). Cannot verify/confirm `infectionCases` (`confirmed` / `ruled_out`), cannot delete records (except own videos), and cannot elevate user roles.
   - Level 3 (`icn`): Full IPC nurse privileges—can do all ICWN operations plus verify/confirm `infectionCases` according to IPC criteria, delete records, and manage staff roles in `/users/{uid}`.
   - Bootstrapped ICN: `Pawinee.saraporn@gmail.com` with `request.auth.token.email_verified == true`.
2. **Mandatory Infection Fields**: Every `infectionCases` record MUST include non-empty `pathogen`, `detectedDate` (`YYYY-MM-DD`), and `treatmentDate` (`YYYY-MM-DD`).
3. **Immutable Audit & Ownership**: `createdBy`, `createdAt`, and `users.uid` are immutable after creation; timestamps MUST equal `request.time`.
4. **PII Isolation**: Only `/users/{userId}` holds `email`, readable strictly by owner or ICN (`isOwner(userId) || isICN()`).

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Role Escalation on Registration**: User creates `/users/u1` with `{ role: 'icn' }` when not bootstrapped ICN.
2. **Self-Role Escalation on Update**: ICWN updates own `/users/u1` setting `{ role: 'icn' }`.
3. **PII Leak Attempt**: Unauthenticated or ICWN user reads `/users/otherUid` or lists `/users`.
4. **Email Spoofing**: Token has `email: 'Pawinee.saraporn@gmail.com'` with `email_verified: false` attempting ICN verification.
5. **Public Write Attempt**: Level 1 (`public`) user attempts to create a `kpiRecords` document.
6. **ICWN Self-Confirming Infection**: ICWN creates `infectionCases` with `ipcStatus: 'confirmed'` directly.
7. **ICWN Confirming Pending Infection**: ICWN updates `infectionCases` changing `ipcStatus` from `'pending'` to `'confirmed'`.
8. **Shadow Ghost Field Injection**: ICWN creates `kpiRecords` with extra field `{ isApproved: true }`.
9. **Missing Required Pathogen/Dates**: ICWN creates `infectionCases` with empty `pathogen: ""` or invalid `detectedDate: "today"`.
10. **ID Poisoning**: Creating document with 200-char or invalid-char document ID (`../bad!id`).
11. **Timestamp Forgery**: Creating `handHygieneAssessments` with backdated `createdAt` not equal to `request.time`.
12. **Terminal State Tampering**: ICWN attempts to modify an `infectionCases` document after `ipcStatus == 'confirmed'`.
