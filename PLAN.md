# Scribelith technical plan

Scribelith is a local-first, end-to-end encrypted note app. It combines Markdown with S Pen handwriting, similar to Samsung Notes. The owner and up to five invited users use it as an installed PWA.

This file records locked decisions. To change a locked decision, add a dated entry to section 15 with the reason and the affected sections. Do not edit a decision in place.

## 1. Locked decisions (11 December 2026)

| Area            | Decision                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Users           | The owner and up to 5 invited users. Each user owns one vault. Vaults are never shared.                                                       |
| Platforms       | Installed PWA only: Windows, macOS, Android phone, Samsung tablet. No native shells.                                                          |
| Note model      | A note is Markdown. Handwriting is a drawing block between paragraphs. Text and ink never overlap.                                            |
| Ink area        | Fixed logical width. Grows downward as the user writes.                                                                                       |
| Pen tools       | Pressure pen, color palette, widths, whole-stroke eraser, undo, redo.                                                                         |
| PDF             | Not in the first release. The drawing format reserves a background reference for later.                                                       |
| Source of truth | IndexedDB on each device. The server orders changes and stores an encrypted copy.                                                             |
| Conflicts       | Revision checks. A stale note edit becomes an editable conflict copy. Strokes merge as a set.                                                 |
| Privacy         | End-to-end encryption. The server never receives note content, titles, folder names or file bytes in plaintext.                               |
| Key unlock      | A random vault key, wrapped by a passphrase (Argon2id) and a printed recovery key.                                                            |
| Local data      | Plaintext in IndexedDB. Sign-out offers to wipe the device.                                                                                   |
| Backend         | Vercel Hobby (static app and API functions), Neon Postgres Free, Cloudflare R2 Standard.                                                      |
| Sign-in         | Google through Better Auth. Postgres sessions. Invite allowlist.                                                                              |
| Freshness       | Pull on startup, focus, page shown and reconnect. No polling. No server push.                                                                 |
| Search          | Local full-text index in IndexedDB.                                                                                                           |
| Organization    | Nested folders, drag-and-drop, touch move command, 30-day trash.                                                                              |
| History         | No version history. Conflict copies, trash and Drive backups prevent loss.                                                                    |
| Backup          | An open device writes to the user's Google Drive. Encrypted by default. Readable mode is an opt-in.                                           |
| Import          | None in the first release. Export and restore of a full vault are required.                                                                   |
| Markdown        | GitHub Flavored Markdown: headings, lists, tables, checklists, highlighted code, images.                                                      |
| Editor          | CodeMirror 6 live preview. Syntax hides away from the cursor. Drawing blocks render as widgets.                                               |
| UI              | Light and dark themes, phone layout, tablet ink focus mode, desktop keyboard shortcuts.                                                       |
| Stack           | React, Vite, TypeScript (strict), npm.                                                                                                        |
| Cost            | $0 per month, hard stop. Quotas block writes before free-tier limits.                                                                         |
| Testing         | Vitest unit tests, Playwright critical flows, physical tablet check as a release gate.                                                        |
| Workflow        | AGENTS.md workflow: recon, plan gate, implement, verify, self-review, report. The owner commits.                                              |
| Conventions     | Enforced by config and linters. Only rules no tool can check go in `docs/ai/conventions/`. React Compiler. Steiger for Feature-Sliced Design. |

## 2. Scope

**First release.** Markdown notes with drawing blocks, nested folders, trash, local search, offline use, encrypted sync, image attachments, encrypted and readable Drive backup, vault export and restore, themes and responsive layouts.

**Excluded from the first release.** LaTeX, wiki links, backlinks, tags, frontmatter, highlighter, partial eraser, lasso, PDF annotation, importers, version history, sharing, real-time collaboration, AI, handwriting recognition, graph views, plugins, native shells.

**Designed for later without format changes.**

- PDF backgrounds: the drawing header has an optional `background` field.
- More pen tools: each stroke stores `tool` and `brushVersion`.
- Partial eraser: a stroke can later carry `rings` instead of samples.
- Wiki links: notes have stable IDs, and the link syntax is reserved (section 4).

## 3. Architecture

```mermaid
flowchart LR
  UI[React shell + CodeMirror + ink engine] --> L[(IndexedDB plaintext vault)]
  L --> K[Crypto module]
  K <-->|Encrypted push and pull| API[Vercel API functions]
  API <--> DB[(Neon Postgres)]
  K <-->|Presigned encrypted files| R2[(Cloudflare R2)]
  L --> DR[Drive backup on device]
  DR --> GD[(User's Google Drive)]
```

- The service worker precaches the versioned shell. A new version activates after pending writes finish.
- Call `navigator.storage.persist()` after the first sign-in. Show the result and the storage use in settings.
- Every API request sends `X-Scribelith-Protocol: <n>`. The server rejects an unsupported version with `426`. The client keeps its pending writes and asks the user to reload.
- Keep all SQL in one server module. Change the schema only through numbered migration files.
- Vercel preview deployments use a separate Neon branch with test data.

### Frontend layout (Feature-Sliced Design, pages first)

```text
src/
  app/                    startup, routing, service worker, providers
  pages/notes/            explorer, editor, settings, backup controls
  features/edit-drawing/  ink engine and React wrapper
  entities/vault/         records, IndexedDB transactions, search index
  shared/crypto/          key handling, encrypt and decrypt, keyed hashes
  shared/api/             typed sync and file clients, Zod schemas
  shared/ui/              reusable controls and tokens
api/                      Vercel functions
server/                   SQL module, auth setup, validation
migrations/               numbered SQL files
tests/                    Playwright specs and fixtures
docs/ai/conventions/      topic rules that no tool can check (section 12)
```

Move code down a layer only when a second caller needs it. Import across slices only through public APIs.

## 4. Data model

IDs are UUIDv7, generated on the device. A revision (`rev`) is a random token that the device sets on each write. The server-assigned `seq` decides sync order. Timestamps are for display and retention only.

| Record      | Local fields (plaintext on device)                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| Folder      | `id`, `parentId` or root, `name`, `deletedAt`                                                                |
| Note        | `id`, `folderId`, `title`, `body`, `rev`, `baseRev`, `dirty`, `deletedAt`, `updatedAt`                       |
| Drawing     | `id`, `noteId`, `width`, `height`, `formatVersion`, `background` (reserved, null)                            |
| Stroke      | `id`, `drawingId`, `order` with ID tie-break, `tool`, `color`, `width`, `brushVersion`, samples, `deletedAt` |
| Attachment  | `hash` (keyed), `mime`, `width`, `height`, `size`, local bytes or evicted flag                               |
| Conflict    | `id`, `noteId`, `incomingRev`, body of the editable copy                                                     |
| Preferences | Synced portable settings. Device input settings stay local.                                                  |
| Sync state  | Cursor, pending writes with their idempotency keys, protocol version                                         |

**Markdown references.**

- Image: `![alt](att:<hash>)`
- Drawing block: `![](drawing:<id>)` on its own line
- Reserved for later: `[[note:<id>|label]]`

**Stroke samples.** Quantize x and y to 1/100 logical unit. Store the first point, then integer deltas for x, y and time, with pressure as 0–1023 per sample. Pick the final precision during the tablet gate.

**Export.** Map `att:` and `drawing:` to relative files in the ZIP. Every drawing exports as stroke JSON and an SVG preview.

## 5. Encryption

| Item              | Rule                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Vault key (VK)    | Random 256-bit key, created on the first device.                                                                                             |
| Recovery key      | The VK itself, shown once as Base32 groups for printing. It is never stored or uploaded by the app.                                          |
| Passphrase wrap   | Argon2id (64 MiB, 3 passes) derives a key-encryption key. AES-256-GCM wraps the VK. The server stores the wrapped VK and the KDF parameters. |
| Subkeys           | HKDF-SHA-256 from the VK: `content`, `fileName`, `backup`.                                                                                   |
| Records           | AES-256-GCM with a random 96-bit nonce. Associated data: `vaultId`, `kind`, `id`, `formatVersion`.                                           |
| Files             | Compress, then encrypt. Name each file `HMAC-SHA-256(fileName key, plaintext)`.                                                              |
| Change detection  | `bodyHash = HMAC(content key, body)`, sent with each note write.                                                                             |
| Passphrase change | Rewrap the VK only.                                                                                                                          |
| Key rotation      | Not supported in the first release. Recorded as a known limit.                                                                               |

Use WebCrypto for AES-GCM, HKDF and HMAC. Use `hash-wasm` for Argon2id (new dependency, justified: WebCrypto has no memory-hard KDF).

**The server can see:** record IDs and kinds, `parentId` of folders, revisions, sequence numbers, sizes, timestamps, deletion flags, keyed file hashes, and reference lists. **It cannot see:** titles, folder names, note bodies, strokes or file bytes.

**Accepted limit.** If a user loses both the passphrase and the recovery key, the vault is lost. Show this during setup and require the user to confirm the recovery key before the vault is created.

## 6. Local save and sync

### Save

- Commit the draft and its `dirty` flag in one transaction after an 800 ms typing pause.
- Flush on note switch, `pagehide` and when `visibilitychange` hides the page.
- Show "Saved" only after the commit. On a storage failure, keep the draft and offer retry or export.
- Commit each stroke on pen release. Undo and redo write inverse changes to the same stroke ID.
- Use `navigator.locks` to choose one sync leader per vault. Use `BroadcastChannel` to tell other tabs about changes.

### Push

- Push 5 seconds after the last local commit. Push at once on note switch, `pagehide` and reconnect.
- Encrypt at push time. Each write sends `id`, `kind`, `baseRev`, `newRev`, ciphertext, `bodyHash`, `refs`, deletion flag and `idempotencyKey`.
- Upload referenced files first. Push a note only after its files are confirmed.
- Keep the payload and key unchanged until the server acknowledges the write. An older acknowledgment leaves a newer local edit pending.
- Retry transient failures with exponential backoff and jitter.

### Pull

- Pull on startup, window focus, `visibilitychange` to visible, `online`, after a push, and from a manual Sync button.
- `GET /api/sync/changes?since=<seq>&limit=200` returns encrypted records in `seq` order.
- Decrypt and apply each page and its cursor in one IndexedDB transaction.
- Status labels: **Synced**, **Syncing**, **Offline**, **Action required**.

### Conflict rules

| Case                            | Result                                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Note `baseRev` matches the head | The write becomes the head.                                                                                                |
| Note `baseRev` is stale         | The server stores the ciphertext as a conflict record. The client names it `<title> (conflict copy)`.                      |
| Edit after delete               | The note stays deleted. The edit becomes a conflict copy.                                                                  |
| Stale delete                    | The newer edit stays.                                                                                                      |
| Folder rename or move conflict  | The head wins. The client creates an empty folder copy with the losing name.                                               |
| Folder move creates a cycle     | The server rejects it. The client moves the folder to the root.                                                            |
| Strokes                         | Added strokes merge as a set. A delete is a tombstone. Restoring a stroke sends a newer `rev`. No conflict copies for ink. |
| Same idempotency key            | The server returns the recorded result.                                                                                    |

The open editor keeps the text under the cursor when a conflict returns. A notice links to the conflict copy.

### Retention

One 90-day window covers tombstones, idempotency receipts and cursor validity. A device outside the window runs a snapshot catch-up first. After the catch-up, it drops a pending write whose `bodyHash` and other fields match the head. It retries other writes with their original `baseRev`.

## 7. Server

### Tables (all vault tables keyed by `user_id`, `vault_id`)

| Table                  | Contents                                                                        |
| ---------------------- | ------------------------------------------------------------------------------- |
| `allowlist`            | Invited Google emails                                                           |
| Better Auth tables     | Users, accounts, sessions                                                       |
| `vaults`               | `seq` counter, minimum valid cursor, wrapped VK, KDF parameters, format version |
| `folders`              | `parent_id`, ciphertext, `rev`, `seq`, `deleted_at`                             |
| `notes`                | `folder_id`, ciphertext, `body_hash`, `rev`, `seq`, `deleted_at`                |
| `drawings`             | `note_id`, ciphertext header, `rev`, `seq`, `deleted_at`                        |
| `strokes`              | `drawing_id`, ciphertext, `rev`, `seq`, `deleted_at`                            |
| `conflicts`            | `note_id`, `incoming_rev`, ciphertext of the copy, `seq`                        |
| `idempotency_receipts` | Key, request fingerprint, result, expiry                                        |
| `files`                | Keyed hash, size, state (reserved, ready), last-reference removal time          |
| `refs`                 | Owner kind, owner ID, file hash                                                 |

- Lock the `vaults` row and assign `seq` in each write transaction.
- Set `app.user_id` and `app.vault_id` with `SET LOCAL` in each transaction. Enable row-level security. The runtime role does not own the tables and has no `BYPASSRLS`.
- Validate every request body with Zod.

**Storage escape hatch.** If stroke rows pass 50% of the Neon storage limit, pack old strokes per drawing into encrypted R2 segments. The record format stays the same. This change does not alter the protocol.

### Authentication

- Google sign-in through Better Auth. No application passwords.
- Reject emails that are not on the allowlist.
- Use 30-day rolling sessions in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie on the same origin.
- On session expiry, pause sync, keep editing and show "Sign in to sync".
- Keep a separate IndexedDB database per account ID. Signing in as another account never opens the first account's vault.
- **Before inviting users,** publish the Google OAuth app to production. Sign-in needs only the basic scopes.

### Files on R2

- `POST /api/files/presign` checks the quota, reserves the bytes and returns a 10-minute PUT URL for `{user_id}/{hash}` with a fixed length.
- Confirm the upload with `HEAD`. Mark the file `ready` only when the stored size matches.
- Before enabling uploads, use a real browser PUT to verify that R2 rejects a wrong byte length.
- Download through a short-lived GET URL after an ownership check.
- Delete a file 30 days after its last reference disappears.

### Quotas (5 users, $0)

| Limit                    | Value                                        |
| ------------------------ | -------------------------------------------- |
| R2 files per user        | 1.5 GB (total 7.5 GB of the 10 GB free tier) |
| One image after resize   | 5 MB                                         |
| One note body            | 1 MB                                         |
| Strokes per user in Neon | 60 MB                                        |
| Neon storage alert       | 50% of the plan limit                        |

Enforce each limit on push and presign. Return a clear error code. Recheck the provider limits at setup and record them in section 15.

### Security

- Content-Security-Policy: `default-src 'self'`, no inline scripts, `img-src 'self' blob: data:`, `connect-src` limited to the API, R2 and Google.
- markdown-it with `html: false`. Allow only `att:`, `drawing:`, `https:` and `mailto:` link schemes.
- Rate-limit sign-in and presign per user in Postgres.
- Removing a user: delete their allowlist entry, sessions, vault rows and R2 prefix through one admin script.

## 8. Handwriting

- Capture one pen pointer per drawing block. Set `touch-action: none` on the block while the pen is active.
- Pen-only mode is the default on the tablet. Fingers scroll the note.
- Use pointer capture and `getCoalescedEvents()`. Fall back to single move events.
- Paint the active stroke on a top canvas once per animation frame. Cache finished ink on a lower canvas.
- Allocate canvas pixels only for the visible part of a tall drawing.
- Use `perfect-freehand` with measured pressure. Disable simulated pressure for pen input.
- Handle `pointercancel` and `lostpointercapture`. Show an interrupted stroke as a draft that the user can keep or discard.
- Undo history is per session.
- Wrap the imperative engine in a React component. Keep pointer handling and frame state out of React state.

## 9. Images

- Resize to 2048 px on the long edge. Encode as WebP.
- Compute the keyed hash. Skip the upload if the server already has the hash.
- Keep images of notes opened in the last 30 days. Above a 500 MB device cap, evict the least recently used images.
- Show a placeholder with a download button for a missing image.
- Download evicted images before an export or a readable backup.

## 10. Google Drive backup

**Runner.** The open device runs the backup. Use the Google Identity Services token client with the `drive.file` scope. Keep the access token in memory only. Connect Drive in a separate consent step in settings.

**Schedule.** Run when the app is open, idle and online, at most once a day. Add a **Back up now** button. Show the last completed backup and its mode.

**Modes.**

| Rule       | Encrypted (default)                                                                                        | Readable (opt-in)                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Folder     | `Scribelith/encrypted`                                                                                     | `Scribelith/readable`                                                                                |
| Contents   | Encrypted, compressed files named by keyed hash. An encrypted manifest holds titles, paths and references. | Nested Markdown with relative image links, stroke JSON, optional SVG or PNG drawing previews         |
| Extra file | Offline decrypt page (`decrypt.html`)                                                                      | None                                                                                                 |
| Warning    | None                                                                                                       | "Google, and anyone with access to this Drive account, can read these files." The user must confirm. |

**Rules.**

- Never mix modes in one folder.
- Switching modes uploads everything to the other folder. Ask before deleting the old folder. Never delete it automatically.
- The manifest header records the mode, format version and backup time.
- Never write the vault key, the recovery key or the passphrase to either folder.
- The encrypted manifest header stores the passphrase-wrapped VK and the KDF parameters. The wrapped VK is encrypted, not a key. With it, a restore works without the server, using the passphrase or the recovery key.
- Before uploading, read `about.storageQuota`. If space is short, stop, show a clear message and leave the previous backup unchanged.
- Upload only files whose hash changed. Publish the new manifest after all its files are uploaded. Keep the last 5 manifests and their files.
- On failure, keep the previous complete backup. Retry with backoff on the next run.
- Restore into a fresh vault. Validate hashes, references and formats before switching vaults. Keep the old vault.

## 11. Interface

- **Desktop:** collapsible explorer, editor, settings panel. Keyboard shortcuts for new note, search, switch note, new drawing block.
- **Tablet:** ink focus mode hides side panels while the pen writes in a drawing block.
- **Phone:** one pane with a navigation drawer.
- **Themes:** light and dark. Follow the system setting by default, with a manual override. Use semantic tokens only.
- **Accessibility:** WCAG 2.1 AA contrast, visible `focus-visible` styles, `prefers-reduced-motion` support, labeled controls.
- **Styling:** Tailwind CSS v4 with `@theme` tokens. Stylelint blocks hex colors outside the token file.

## 12. Conventions and tooling

**Rule.** If a tool can check a convention, the convention is a tool setting, not prose. The committed config files are the source of truth. Do not copy `react-spa-conventions.md` into the repository. Do not paste config snippets into documents.

Three layers carry the conventions:

1. **Config files** from Phase 0: `tsconfig.json`, `eslint.config.ts`, `stylelint.config.mjs`, `.prettierrc`, `steiger.config.ts`, `knip.json`, `.jscpd.json`, `vitest.config.ts`, `playwright.config.ts`, `.nvmrc`, CI workflow.
2. **Short topic rules** in `docs/ai/conventions/`, only for rules that no tool can check.
3. **Automatic checks:** an agent post-edit hook runs ESLint and Prettier on the edited file. Husky and lint-staged run them on commit. CI runs `npm run check`.

### Conventions mapped to tools

| Convention                                                                                        | Enforced by                                                                                                              |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Strict types, no unchecked index, exact optional properties, no unused code                       | `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `noUnused*` |
| No `any`, no `@ts-ignore`, no floating promises                                                   | `typescript-eslint` `strictTypeChecked`                                                                                  |
| Hook rules, effect dependencies, code the compiler cannot optimize                                | `eslint-plugin-react-hooks` recommended preset (includes React Compiler rules)                                           |
| Components at module scope, no `forwardRef`, no index keys, no `&&` leaks, safe `target="_blank"` | `@eslint-react/eslint-plugin`                                                                                            |
| No `dangerouslySetInnerHTML`                                                                      | `@eslint-react` rule, allowed only in the Markdown render module through a config override                               |
| Accessible controls, labels, alt text, no `onClick` on `div`                                      | `eslint-plugin-jsx-a11y` strict preset                                                                                   |
| No `const enum`, no mutating `.sort()`                                                            | `no-restricted-syntax` selectors                                                                                         |
| Complexity limit 15                                                                               | ESLint `complexity` and `sonarjs/cognitive-complexity`                                                                   |
| No hex colors outside tokens, no `!important`                                                     | Stylelint `color-no-hex` with a token-file override                                                                      |
| Formatting and class order                                                                        | Prettier with `prettier-plugin-tailwindcss`                                                                              |
| Layers, slice public APIs, cross-imports                                                          | Steiger (official Feature-Sliced Design linter)                                                                          |
| Dead files and exports, duplicate code                                                            | Knip, jscpd                                                                                                              |
| Role queries, `userEvent`, no `networkidle`, no `force: true`                                     | `eslint-plugin-testing-library`, `eslint-plugin-playwright`                                                              |
| CSP and security headers                                                                          | `vercel.json` headers, checked by one Playwright test                                                                    |
| Manual memoization                                                                                | Not needed. The React Compiler (Babel plugin in Vite) memoizes components.                                               |

### Changes from `react-spa-conventions.md`

| Source rule                                                       | Scribelith rule                                              | Reason                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| `features/components/hooks` folder layout                         | Feature-Sliced Design (section 3)                            | Locked architecture                                               |
| No `index.ts` barrels                                             | One `index.ts` public API per slice root only                | Steiger requires slice public APIs                                |
| Router, TanStack Query, React Hook Form, Radix, Motion by default | Add only for a concrete caller                               | The vault is local-first. No remote server state exists to cache. |
| Sanitize HTML with `rehype-sanitize` or `DOMPurify`               | `markdown-it` with `html: false` and a link-scheme allowlist | No raw HTML reaches the preview                                   |
| `{ passive: true }` on touch listeners                            | Pointer Events with `touch-action: none` on the ink surface  | Ink needs full pointer control                                    |
| `useMemo` and `useCallback` for context values                    | React Compiler                                               | Fewer manual rules                                                |
| `date-fns`                                                        | `Intl.DateTimeFormat`                                        | No extra dependency                                               |
| Coverage thresholds                                               | Coverage report only                                         | Owner chose unit and critical end-to-end tests                    |

### Topic rules (`docs/ai/conventions/`)

`INDEX.md` lists each file with a one-line scope. Each file holds at most 15 rules. Add a rule only after a repeated mistake.

| File         | Seed rules                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `react.md`   | Compose with `children` and variants, not boolean layout flags. Derive values during render. Clean up every effect. Throw from a `use*` hook when its context is null. Use an error boundary per page. |
| `ink.md`     | No React state or `await` in the pointer path. Paint at most once per frame. Commit a stroke only on pen release. Keep samples unmodified.                                                             |
| `vault.md`   | Write a record and its `dirty` flag in one transaction. Delete only through tombstones. Generate UUIDv7 IDs on the device. Change the IndexedDB schema only through versioned upgrades.                |
| `crypto.md`  | Only `shared/crypto` touches keys. Never log plaintext, keys or passphrases. Always pass associated data. Use a new random nonce per encryption. Never put secrets in `VITE_*` variables.              |
| `api.md`     | Check `response.ok` before parsing. Validate with Zod on both sides. Pass an `AbortSignal`. Send the protocol header and one idempotency key per write.                                                |
| `testing.md` | Register `waitForResponse` before the click. Keep test credentials in `.env.test.local`. Record the physical tablet gate by hand.                                                                      |

Add each library only for a concrete caller. Planned libraries: `react`, `codemirror`, `markdown-it`, `highlight.js`, `perfect-freehand`, `fflate`, `hash-wasm`, `zod`, `better-auth`, `pg`, `@aws-sdk/s3-request-presigner`. Planned development tools: `babel-plugin-react-compiler`, `steiger`, `@eslint-react/eslint-plugin`, `eslint-plugin-jsx-a11y`, `eslint-plugin-sonarjs`, `stylelint`, `knip`, `jscpd`, `vitest`, `@playwright/test`.

## 13. Roadmap

Each phase gets one commit by the owner. Verify, report and stop after each phase.

| #   | Phase              | Deliverable                                                                                                       | Exit criterion                                                                                                               |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 0   | Foundation         | Repo, section 12 config files and topic rules, post-edit hook, CI, PWA shell, service worker, `storage.persist()` | `npm run check` passes. A deliberate violation of each tool in section 12 fails the check. The installed app starts offline. |
| 1   | Ink gate           | Drawing block engine: pen, colors, widths, whole-stroke eraser, undo, redo, local persistence                     | The tablet gate in section 14 passes. The owner records a verdict.                                                           |
| 2   | Local notes        | CodeMirror live preview, GFM, images, drawing blocks, autosave, folders, trash, search                            | Each fixture edits offline and survives a forced close.                                                                      |
| 3   | Interface          | Themes, phone layout, ink focus mode, shortcuts, accessibility                                                    | Checks pass on desktop, phone and tablet viewports.                                                                          |
| 4   | Export and restore | Readable ZIP export, validated restore into a fresh vault                                                         | IDs, bytes and strokes match after a restore into a clean profile.                                                           |
| 5   | Encryption         | Key setup, recovery key, unlock, wrap and unwrap, record and file formats                                         | Unit tests pass, including wrong-key, tamper and swapped-ID cases.                                                           |
| 6   | Server             | Migrations, RLS, Better Auth, allowlist, sync API, protocol version                                               | Protocol tests pass. User A sees zero rows of user B.                                                                        |
| 7   | Sync               | Push, pull, conflicts, stroke merge, catch-up, sync status                                                        | Two profiles converge after mixed offline edits in both orders.                                                              |
| 8   | Files              | R2 presign, quotas, confirm, cleanup, device cache                                                                | Wrong-length upload is rejected. Another user cannot read a file.                                                            |
| 9   | Drive backup       | Both modes, quota check, manifests, decrypt page, restore                                                         | Restore from Drive with the server offline, by passphrase and by recovery key.                                               |
| 10  | Release            | Hosted check on all devices, cost check                                                                           | Section 14 release checks pass. Usage stays within the free tiers.                                                           |

## 14. Verification

**Tablet gate (phases 1 and 10).** Record the tablet model, S Pen, OS, browser, refresh rate and power mode. Write the same five-minute sample in Samsung Notes and in Scribelith.

- Draw slow diagonals, fast loops, dots, and light-to-heavy lines. Confirm visible width changes.
- Rest the palm before and after pen contact, 20 times. Require zero unintended strokes or scrolls.
- Erase, undo, redo, rotate, force-close and reopen offline. Every acknowledged stroke must remain.
- Film the tip and the screen. Target a p95 delay within one frame of Samsung Notes.
- Repeat with a dense drawing and a long stroke. Reject the build if writing is uncomfortable.

**Automated protocol tests.**

- Fast-forward push. Stale push creates exactly one conflict copy.
- Delete and edit in either order keep the edit.
- The same idempotency key returns the recorded result.
- Changes return in `seq` order. A catch-up outside the window drops matching writes and retries the others.
- Strokes added on two devices merge. An erased stroke stays erased.
- RLS isolation under the runtime role.
- An unsupported protocol version returns `426`, and pending writes remain.

**Fault tests.** Interrupt uploads, pushes, pulls, backups and restores. Repeat after an expired session, a full quota, a full Drive, duplicate delivery and cleared site data.

**Release checks.** Complete offline and online workflows on Windows, macOS, an Android phone and the Samsung tablet. Record median and p95 startup time, push acknowledgment time and large-note editing time. Record Vercel invocations, Neon compute hours and storage, and R2 storage and operations.

## 15. Decision log

| Date        | Change                   | Reason          | Sections affected |
| ----------- | ------------------------ | --------------- | ----------------- |
| 11 Dec 2026 | Initial locked decisions | Owner interview | All               |
