import { createStore, del, get, update } from "idb-keyval";

const mcdfArchiveStore = createStore("mycomind-mcdf", "archives");

function archiveKey(sourceSha256: string): string {
  if (!/^[a-f0-9]{64}$/i.test(sourceSha256)) throw new Error("Invalid MCDF source hash.");
  return sourceSha256.toLowerCase();
}

function sameBytes(left: unknown, right: Uint8Array): boolean {
  if (!(left instanceof Uint8Array) || left.byteLength !== right.byteLength) return false;
  return left.every((byte, index) => byte === right[index]);
}

/**
 * Persist an MCDF archive without silently overwriting a prior import or a
 * concurrent edit. Initial imports are insert-only; edits must provide the
 * exact archive snapshot they loaded, checked atomically in IndexedDB.
 */
export async function saveMcdfArchive(
  sourceSha256: string,
  archiveBytes: Uint8Array,
  expectedCurrentArchive?: Uint8Array,
): Promise<void> {
  if (!(archiveBytes instanceof Uint8Array) || archiveBytes.byteLength === 0) throw new Error("MCDF archive is empty.");
  const key = archiveKey(sourceSha256);
  const replacement = new Uint8Array(archiveBytes);
  await update(key, (current: unknown) => {
    if (expectedCurrentArchive === undefined) {
      return current ?? replacement;
    }
    if (!sameBytes(current, expectedCurrentArchive)) {
      throw new Error("MCDF edit conflict: the stored archive changed after it was loaded. Reload before saving.");
    }
    return replacement;
  }, mcdfArchiveStore);
}

/** Retrieve the preserved source archive for a Book Studio manuscript. */
export async function loadMcdfArchive(sourceSha256: string): Promise<Uint8Array | null> {
  const bytes = await get<Uint8Array>(archiveKey(sourceSha256), mcdfArchiveStore);
  return bytes ? new Uint8Array(bytes) : null;
}

/** Remove an archive only when its owning source document is intentionally retired. */
export async function deleteMcdfArchive(sourceSha256: string): Promise<void> {
  await del(archiveKey(sourceSha256), mcdfArchiveStore);
}
