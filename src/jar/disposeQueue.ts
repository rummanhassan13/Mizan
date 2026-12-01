/**
 * Deferred release of native Skia objects (pictures, images).
 *
 * The UI thread can still be drawing a picture for a frame or two after the
 * JS thread has replaced it, so disposing it straight away risks a
 * use-after-free. Retired objects are kept for `delayMs` and then disposed,
 * which frees GPU textures and bitmaps without waiting for the JS GC.
 *
 * Pure TypeScript (no Skia import) so it can be unit-tested.
 */

export interface DisposableLike {
  dispose(): void;
}

type TimerHandle = ReturnType<typeof setTimeout>;

export class DeferredDisposer {
  private readonly queue: { item: DisposableLike; at: number }[] = [];
  private readonly held = new Set<DisposableLike>();
  private timer: TimerHandle | null = null;

  constructor(
    private readonly delayMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Number of objects waiting to be disposed. */
  get size(): number {
    return this.queue.length;
  }

  /** Queues an object for disposal after the delay. Nullish values and repeats are ignored. */
  retire(item: DisposableLike | null | undefined): void {
    if (!item || this.held.has(item)) return;
    this.held.add(item);
    this.queue.push({ item, at: this.now() });
    this.schedule();
  }

  /** Disposes every object retired at least `delayMs` ago. */
  flush(): void {
    const t = this.now();
    while (this.queue.length && t - this.queue[0].at >= this.delayMs) {
      this.release(this.queue.shift()!.item);
    }
    if (!this.queue.length) this.clearTimer();
  }

  /** Disposes everything now, regardless of age. */
  disposeAll(): void {
    this.clearTimer();
    while (this.queue.length) this.release(this.queue.shift()!.item);
  }

  private release(item: DisposableLike) {
    this.held.delete(item);
    try {
      item.dispose();
    } catch {
      // Already released.
    }
  }

  private schedule() {
    if (this.timer !== null || !this.queue.length) return;
    const wait = Math.max(0, this.queue[0].at + this.delayMs - this.now());
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
      this.schedule();
    }, wait);
  }

  private clearTimer() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
