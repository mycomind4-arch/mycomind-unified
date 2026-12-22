export interface DownloadQueueSnapshot {
  concurrency: number;
  active: number;
  pending: number;
  pendingIds: string[];
}

export class DownloadQueue {
  private readonly pendingIds: string[] = [];
  private readonly activeIds = new Set<string>();

  constructor(
    private readonly concurrency: number,
    private readonly execute: (id: string) => Promise<void> | void,
    private readonly onError?: (id: string, error: unknown) => void,
  ) {
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new Error('Download queue concurrency must be a positive integer.');
    }
  }

  enqueue(id: string): boolean {
    if (!id || this.activeIds.has(id) || this.pendingIds.includes(id)) return false;
    this.pendingIds.push(id);
    this.pump();
    return true;
  }

  remove(id: string): boolean {
    const index = this.pendingIds.indexOf(id);
    if (index < 0) return false;
    this.pendingIds.splice(index, 1);
    return true;
  }

  has(id: string): boolean {
    return this.activeIds.has(id) || this.pendingIds.includes(id);
  }

  snapshot(): DownloadQueueSnapshot {
    return {
      concurrency: this.concurrency,
      active: this.activeIds.size,
      pending: this.pendingIds.length,
      pendingIds: [...this.pendingIds],
    };
  }

  private pump(): void {
    while (this.activeIds.size < this.concurrency && this.pendingIds.length > 0) {
      const id = this.pendingIds.shift();
      if (!id || this.activeIds.has(id)) continue;
      this.activeIds.add(id);

      void Promise.resolve()
        .then(() => this.execute(id))
        .catch(error => this.onError?.(id, error))
        .finally(() => {
          this.activeIds.delete(id);
          this.pump();
        });
    }
  }
}
