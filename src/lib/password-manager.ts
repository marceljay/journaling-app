/**
 * Tell the browser's password manager that a password was just used
 * successfully, so it offers to save or update it now.
 *
 * The journal unlocks without a page load or a network request, which are
 * the signals Chrome uses to decide that a login form succeeded. Without
 * this call it guesses later, at the next in-app navigation (e.g. opening
 * Stats), and asks to save the password there. The Credential Management
 * API is Chromium-only; elsewhere this does nothing and the browser's own
 * heuristics apply.
 */
interface PasswordCredentialCtor {
  new (data: { id: string; password: string; name?: string }): Credential;
}

export function offerToSavePassword(id: string, password: string): void {
  const Ctor = (window as unknown as { PasswordCredential?: PasswordCredentialCtor }).PasswordCredential;
  if (!Ctor || !navigator.credentials?.store) return;
  try {
    void navigator.credentials.store(new Ctor({ id, password, name: id })).catch(() => {});
  } catch {
    /* constructor rejected the data — nothing to offer */
  }
}
