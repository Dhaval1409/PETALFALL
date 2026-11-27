# Security Specification — Battle Royale Economy & Social Pipeline

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` (economy, diamonds, receipts) is strictly readable/writable only by `isOwner(userId)` or `isAdmin()`. Public player discovery uses PII-free `/publicProfiles/{userId}` and `/gameIdDirectory/{gameId}`.
2. **Unique Game ID Integrity**: Every `/gameIdDirectory/{gameId}` document maps strictly to `request.auth.uid` on creation and cannot be hijacked or reassigned to another UID.
3. **Friend Request State Machine**: Only verified senders can create a `pending` request to an existing target (`fromUid == auth.uid && toUid != auth.uid`). Only the recipient (`toUid == auth.uid`) can transition `pending -> accepted | declined`. Terminal states (`accepted`/`declined`) are locked against re-mutation.
4. **Atomic Profile Likes**: Incrementing `likes` on `/publicProfiles/{userId}` by `+1` requires a non-owner verified user AND atomic creation of `/publicProfiles/{userId}/likers/{auth.uid}` (`existsAfter`).
5. **Private 1-on-1 Chat Master Gate**: Only `userA` or `userB` of `/directChats/{chatId}` may read or post inside `/directChats/{chatId}/messages/{messageId}`, verified via parent `get()` on create/get and `resource.data.participants` on list.
6. **Global Chat Identity Integrity**: `senderUid` must equal `request.auth.uid`, `senderIsAdmin` can only be `true` when `isAdmin()`, and `text` is strictly bounded (`1..240`).
7. **Mail Inbox Claim Locking**: Only the inbox owner can read/claim/delete their `/users/{userId}/mails/{mailId}`. Once `isClaimed == true`, it cannot be reverted to `false`. Peer gifts are strictly capped (`rewardGold <= 500`, `rewardDiamonds == 0`).

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Privilege Escalation on Economy Profile**: Non-admin sets `role: "admin"` or `unlimitedCurrency: true` on `/users/{uid}`.
2. **Shadow Field Injection on Public Profile**: Attacker adds `{ ghostBadge: true }` to `/publicProfiles/{uid}`.
3. **Self-Like / Multi-Like Farming**: User increments own `likes` or increments peer `likes` by `+5` without creating `/likers/{uid}`.
4. **Game ID Hijack**: Attacker tries to overwrite `/gameIdDirectory/115615055` owned by another user.
5. **Spoofed Friend Request**: Attacker sends `/friendRequests/victim_target` with `fromUid: "victim"`.
6. **Self-Accepting Own Friend Request**: Sender updates their own sent request from `pending` to `accepted`.
7. **Terminal State Bypass on Friend Request**: Recipient mutates an already `declined` request back to `pending`.
8. **Direct Chat Eavesdropping / Injection**: Third party reads or posts a message into `/directChats/userA_userB/messages/{msgId}`.
9. **Global Chat Admin Spoofing**: Normal player posts a global message with `senderIsAdmin: true`.
10. **Global Chat Payload Bomb**: Attacker sends a 10KB `text` string to `/globalMessages/{id}`.
11. **Mail Double-Claim Exploit**: Owner updates `/users/{uid}/mails/{mailId}` setting `isClaimed: false` after claiming.
12. **Peer Mail Diamond Minting**: Normal user sends a mail to another user with `rewardDiamonds: 99999`.
