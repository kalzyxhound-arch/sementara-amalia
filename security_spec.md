# Firestore Security Specification — Semesta Amalia Music Sync

## Data Invariants
1. No PII (emails, phone numbers, addresses, passwords) is stored in `cloud_music_tracks`, `chunks`, or `cloud_playlist_config`.
2. Non-admin clients (including the Android APK offline-first reader) may only read validated public music catalog entries (`schemaVersion == 1`) and `test/connection`.
3. Only the verified Admin (`request.auth.token.email == 'kalzyxhound@gmail.com' && request.auth.token.email_verified == true` or an entry in `/admins/{uid}`) may create, update, or delete music tracks, chunks, or playlist config.
4. Every audio chunk document in `/cloud_music_tracks/{trackId}/chunks/{chunkId}` requires the parent `/cloud_music_tracks/{trackId}` document to exist (`exists(...)`), preventing orphaned chunks, and caps chunk size at `550000` chars (< 1 MiB Firestore document limit).
5. All writes must pass strict key allowlisting (`keys().hasAll(...)` + `keys().hasOnly(...)` + `affectedKeys().hasOnly(...)`), ID regex validation (`^[a-zA-Z0-9_\-]+$`, max 128 chars), bounded string/array lengths, immutable `ownerUid`/`createdAt`/`id`, and `request.time` server timestamp checks.

## Dirty Dozen Adversarial Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated track creation**: Anonymous user tries `create` on `/cloud_music_tracks/t1`.
2. **Email spoofing (`email_verified: false`)**: Attacker with `email: 'kalzyxhound@gmail.com'` and `email_verified: false` attempts `create` on `/cloud_music_tracks/t1`.
3. **Non-admin verified user write**: Another verified user tries `create` or `update` on `/cloud_playlist_config/main`.
4. **Shadow / Ghost field injection**: Admin sends extra undocumented field `{ shadowAdmin: true }` on `/cloud_music_tracks/t1`.
5. **Identity spoofing**: Admin attempts to set `ownerUid` different from `request.auth.uid`.
6. **ID poisoning**: Sender writes document with 300-character ID or invalid `/` / `$` characters in `{trackId}`.
7. **Chunk size overflow (Denial of Wallet)**: Write `/cloud_music_tracks/t1/chunks/0` with `data.size() > 550000`.
8. **Orphaned chunk write**: Write `/cloud_music_tracks/missing/chunks/0` when parent `/cloud_music_tracks/missing` does not exist.
9. **Array overflow / type poisoning on playlist**: Send `order` with > 100 items or `order[0]` as a number instead of string.
10. **Immutable field tampering**: Attempt `update` on `/cloud_music_tracks/t1` modifying `createdAt`, `id`, or `ownerUid`.
11. **Fake client timestamp**: Attempt `create` with `updatedAt` != `request.time`.
12. **Self-assigned admin escalation**: Non-admin user attempts `create` or `update` on `/admins/{request.auth.uid}`.
