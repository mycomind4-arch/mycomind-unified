import { describe, expect, it } from 'vitest';
import { DownloadQueue } from './download-queue';

const tick = () => new Promise(resolve => setTimeout(resolve, 15));

describe('DownloadQueue', () => {
  it('runs jobs in FIFO order within the concurrency limit', async () => {
    const started: string[] = [];
    let active = 0;
    let peak = 0;
    const queue = new DownloadQueue(2, async id => {
      started.push(id);
      active++;
      peak = Math.max(peak, active);
      await tick();
      active--;
    });
    queue.enqueue('a');
    queue.enqueue('b');
    queue.enqueue('c');
    queue.enqueue('d');
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(started).toEqual(['a', 'b', 'c', 'd']);
    expect(peak).toBe(2);
    expect(queue.snapshot()).toMatchObject({ active: 0, pending: 0 });
  });

  it('does not enqueue duplicate active or pending IDs and can remove pending jobs', async () => {
    let release: (() => void) | undefined;
    const queue = new DownloadQueue(1, async () => new Promise<void>(resolve => { release = resolve; }));
    expect(queue.enqueue('one')).toBe(true);
    expect(queue.enqueue('one')).toBe(false);
    queue.enqueue('two');
    expect(queue.remove('two')).toBe(true);
    await Promise.resolve();
    release?.();
    await tick();
    expect(queue.snapshot()).toMatchObject({ active: 0, pending: 0 });
  });
});
