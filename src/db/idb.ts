import { get, set, del } from "idb-keyval";
import type { Envelope } from "../models/types";

const VAULT_KEY = "vault";

export async function loadEnvelope(): Promise<Envelope | undefined> {
  return get<Envelope>(VAULT_KEY);
}

export async function saveEnvelope(envelope: Envelope): Promise<void> {
  await set(VAULT_KEY, envelope);
}

export async function clearEnvelope(): Promise<void> {
  await del(VAULT_KEY);
}
