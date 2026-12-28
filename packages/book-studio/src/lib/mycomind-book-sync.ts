import type { Book } from '../types';
import { useBookStore } from '../store/bookStore';

type SyncResponse = { books?: Book[]; error?: string };

function mergeBooks(localBooks: Book[], remoteBooks: Book[]): Book[] {
  const merged = new Map(localBooks.map(book => [book.id, book]));
  for (const remote of remoteBooks) {
    const local = merged.get(remote.id);
    if (!local || Date.parse(remote.updatedAt) > Date.parse(local.updatedAt)) merged.set(remote.id, remote);
  }
  return [...merged.values()].sort((a, b) => a.title.localeCompare(b.title));
}

async function waitForHydration(): Promise<void> {
  if (useBookStore.persist.hasHydrated()) return;
  await new Promise<void>(resolve => useBookStore.persist.onFinishHydration(() => resolve()));
}

async function sendChanges(books: Book[], deletedIds: string[]): Promise<boolean> {
  try {
    const response = await fetch('/api/book-studio/books/sync', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ books, deletedIds }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Mirrors Book Studio IndexedDB to MyCoMind's localhost API; agents receive read-only access. */
export function startMyCoMindBookSync(): () => void {
  let stopped = false;
  let initialSynced = false;
  let debounceTimer: number | undefined;
  let retryTimer: number | undefined;
  let unsubscribe: (() => void) | undefined;
  const pendingBooks = new Map<string, Book>();
  const pendingDeletes = new Set<string>();
  let flushing = false;

  const initialSync = async () => {
    if (stopped || initialSynced) return;
    try {
      const response = await fetch('/api/book-studio/books');
      if (!response.ok) throw new Error('Book Studio sync API unavailable.');
      const data = await response.json() as SyncResponse;
      const state = useBookStore.getState();
      const merged = mergeBooks(state.allBooks, Array.isArray(data.books) ? data.books : []);
      const current = merged.find(book => book.id === state.currentBookId) || state.book;
      useBookStore.setState({ allBooks: merged, book: current });
      if (!await sendChanges(merged, [])) throw new Error('Book Studio initial sync failed.');
      initialSynced = true;
    } catch {
      if (!stopped) retryTimer = window.setTimeout(() => { void initialSync(); }, 15000);
    }
  };

  const flush = async () => {
    if (stopped || !initialSynced || flushing || (!pendingBooks.size && !pendingDeletes.size)) return;
    flushing = true;
    const books = [...pendingBooks.values()];
    const deletedIds = [...pendingDeletes];
    pendingBooks.clear();
    pendingDeletes.clear();
    const ok = await sendChanges(books, deletedIds);
    if (!ok) {
      for (const book of books) pendingBooks.set(book.id, book);
      for (const id of deletedIds) pendingDeletes.add(id);
    }
    flushing = false;
    if (!stopped && (pendingBooks.size || pendingDeletes.size)) {
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => { void flush(); }, ok ? 400 : 5000);
    }
  };

  const boot = async () => {
    await waitForHydration();
    if (stopped) return;
    await initialSync();
    if (stopped) return;
    unsubscribe = useBookStore.subscribe((state, previous) => {
      const previousById = new Map(previous.allBooks.map(book => [book.id, book]));
      const currentIds = new Set(state.allBooks.map(book => book.id));
      for (const book of state.allBooks) {
        const old = previousById.get(book.id);
        if (!old || old.updatedAt !== book.updatedAt) {
          pendingBooks.set(book.id, book);
          pendingDeletes.delete(book.id);
        }
      }
      for (const old of previous.allBooks) {
        if (!currentIds.has(old.id)) {
          pendingBooks.delete(old.id);
          pendingDeletes.add(old.id);
        }
      }
      if (initialSynced && (pendingBooks.size || pendingDeletes.size)) {
        if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => { void flush(); }, 1200);
      }
    });
  };
  void boot();

  return () => {
    stopped = true;
    unsubscribe?.();
    if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
    if (retryTimer !== undefined) window.clearTimeout(retryTimer);
  };
}
