# Security & privacy model

What the encryption in this app actually defends against — and, just as
importantly, what it cannot. The mechanics (algorithms, key derivation) are in
[ARCHITECTURE.md](./ARCHITECTURE.md#encryption); this document is the threat
model.

## Summary

Your journal is encrypted **at rest**. It is **not** protected from code that
runs inside the browser tab while the vault is unlocked — which includes any
browser extension you have installed. This is inherent to every
browser-delivered "end-to-end encrypted" app (the web clients of password
managers share the same limit); it cannot be fixed from inside the page, only
stated honestly.

## What the design defends against (in scope)

| Attacker | Defense |
| --- | --- |
| Someone who copies the browser profile / disk (theft, forensics, backups, profile sync) | Vault is a single AES-256-GCM blob in IndexedDB; the key is derived from your password (Argon2id, 64 MiB memory-hard — GPU rigs gain little over a laptop) and never stored durably. |
| Other **websites** | Same-origin policy: no other origin can read this origin's IndexedDB or sessionStorage. |
| Other OS users on a shared machine | Same as disk access: they get ciphertext. |
| Device stolen or inspected **while locked** | Cold start always requires the full password. The idle/visibility soft-lock drops the decrypted vault from the UI. |
| Someone who obtains an exported `.journal` file | Exports are the same encrypted envelope, gated by your password. |

## What it does NOT defend against (out of scope)

### Browser extensions

Any extension whose host permissions cover this app's origin — which includes
every "read and change data on all sites" extension (ad blockers, grammar
checkers, coupon finders, …) — can inject content scripts into the page. Such
an extension can:

1. **Read your entries in plaintext while the vault is unlocked.** The
   decrypted vault lives in JS memory and everything you view is rendered into
   the DOM, which content scripts share. Encryption at rest is irrelevant at
   that point.
2. **Capture your password.** A content script can keylog the real unlock
   form or overlay a pixel-perfect fake one. There is no in-page defense
   against this.
3. **Steal the session-PIN wrap and brute-force it offline.** The optional
   quick-unlock PIN stores the master key in `sessionStorage`, wrapped by a
   PIN-derived key (see `src/crypto/pin.ts`). Content scripts can read
   `sessionStorage`, and the 5-attempt lockout is enforced only client-side —
   an exfiltrated wrap containing a short numeric PIN falls to offline brute
   force regardless of the KDF work factor. Enabling the PIN trades some
   security for convenience; skip it if extensions are part of your threat
   model.
4. **Use the passkey-unlock wrap.** Optional passkey unlock
   (`src/crypto/biometric.ts`) keeps the master key in `localStorage`, wrapped
   by a key derived (HKDF) from a WebAuthn passkey's PRF output. The wrap
   survives restarts but cannot be brute-forced: the PRF secret stays with
   the passkey and is released only after user verification (Face ID, a
   device PIN, or unlocking the password manager). A passkey in a syncing
   password manager reaches every device signed in to that account, so
   whoever can open that account (and read this browser's storage) can
   unlock the journal; pick a provider you already trust with secrets. A content script can read the wrap, and can trigger the
   passkey prompt itself, so a malicious extension that gets you to approve
   one passkey prompt on this origin recovers the key. Changing the password
   or turning encryption off deletes the wrap; the passkey stays in the
   keychain or password manager until you delete it.

**Mitigation is on you, not the app:** run the journal in a browser profile
with no extensions installed (or only ones you trust with your journal), and
prefer a full relaunch (password) over the session PIN on machines with a
rich extension load-out.

### Other out-of-scope attackers

- **Compromised device** — malware, another OS user with your login, or anyone
  who can read process memory owns everything, including the password as you
  type it.
- **Compromised build or serving chain** — the app is client-side code; if the
  code you load is malicious, encryption is decorative. Self-host a build you
  trust. (There is no server component and no runtime network fetch, which
  shrinks but does not eliminate this surface.)
- **XSS** — any script injection into the page has the same power as a
  malicious extension. The app renders user Markdown, keeps no third-party
  runtime dependencies on the page, and fetches nothing at runtime, but there
  is currently no Content-Security-Policy header/meta as a backstop.
- **Someone watching you type** — shoulder surfing, cameras, hardware
  keyloggers.
- **Plaintext mode** — encryption can be disabled in settings; the envelope is
  then stored as plaintext and *all* bets above are off, including the
  at-rest ones.
- **The journal name** — the optional name (Settings → Journal) is stored and
  exported in plaintext *by design*, even on encrypted envelopes, so the lock
  screen and import prompts can identify the journal before decryption. Don't
  put anything sensitive in it.

## Practical guidance

- Use a strong, unique password — it is the only thing between your ciphertext
  and an offline attacker; Argon2id makes guessing expensive (even on GPUs)
  but does not rescue a weak password. The strength meter on password fields
  is advisory; believe it when it says "Very weak".
- Keep the extension count near zero in the profile you journal in.
- Treat the session PIN as a convenience feature for low-risk environments.
- Verify what you deploy: `npm run build` from a source tree you've reviewed.

## Reporting

This is a personal project. If you find a vulnerability, please open an issue
(or contact the author privately if it's sensitive).
