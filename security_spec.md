# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied (`allow read, write: if false;`).
2. **Owner-Only Profile & PII Isolation**: `users/{userId}` holds only non-PII role/workspace metadata and is readable/writable strictly by `request.auth.uid == userId`. Sensitive PII (`email`, `phone`, `birthdate`, `gender`) is isolated in `users/{userId}/private/info` and strictly restricted to the authenticated owner.
3. **Immutable Identity & Role**: `uid`, `role`, and `createdAt` cannot be modified after creation. `request.auth.token.email` is never used for authorization decisions.
4. **Master Gate Workspace Access**: `workspaces/{workspaceId}` and its subcollections (`access`, `boards`) validate caller identity against `workspaces/{workspaceId}.trainerUid == request.auth.uid` or `exists(/workspaces/{workspaceId}/access/{request.auth.uid})`.
5. **Tiered Board Mutations**: Trainers (`trainerUid == request.auth.uid`) can update `schedule`, `members`, and `payments` boards. Linked members can only update `schedule` (`scheduleMap`, `approvalRequests`) and `members` (`members`) boards, never `payments`.
6. **Server Timestamp Integrity & Bounded Arrays/Strings**: `createdAt`, `joinedAt`, and `updatedAt` must equal `request.time`; `allow list: if false;` on all collections; arrays have explicit `.size() <= 500` bounds and element type guards.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `get` on `/users/u1` -> `PERMISSION_DENIED`.
2. Authenticated non-owner (`u2`) `get` on `/users/u1` -> `PERMISSION_DENIED`.
3. Any user `list` query on `/users` or `/workspaces` -> `PERMISSION_DENIED`.
4. Identity spoofing (`uid: "u2"` inside `/users/u1`) -> `PERMISSION_DENIED`.
5. Shadow field injection (`isAdmin: true` in `/users/u1` or `/workspaces/TR-892A`) -> `PERMISSION_DENIED`.
6. Invalid role escalation (`role: "admin"` instead of `trainer`/`member`) -> `PERMISSION_DENIED`.
7. Oversized string denial-of-wallet (`name` > 60 chars) -> `PERMISSION_DENIED`.
8. Client-forged `createdAt` or `updatedAt` timestamp (`!= request.time`) -> `PERMISSION_DENIED`.
9. Role mutation on `update` (`role: "member"` -> `"trainer"`) -> `PERMISSION_DENIED`.
10. Non-owner `get`/`write` on `/users/u1/private/info` -> `PERMISSION_DENIED`.
11. Unlinked user (`u3`, not trainer and no `/access/u3`) `get`/`update` on `/workspaces/TR-892A/boards/schedule` -> `PERMISSION_DENIED`.
12. Linked member (`u2`) attempting to update `/workspaces/TR-892A/boards/payments` -> `PERMISSION_DENIED`.
