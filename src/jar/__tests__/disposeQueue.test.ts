import { DeferredDisposer } from '../disposeQueue';

function item() {
  return { dispose: jest.fn() };
}

describe('DeferredDisposer', () => {
  let t = 0;
  const clock = () => t;

  beforeEach(() => {
    t = 0;
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps retired objects alive until the delay has passed', () => {
    const d = new DeferredDisposer(200, clock);
    const a = item();
    d.retire(a);
    t = 199;
    d.flush();
    expect(a.dispose).not.toHaveBeenCalled();
    t = 200;
    d.flush();
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(d.size).toBe(0);
  });

  it('disposes on its own timer without an explicit flush', () => {
    const d = new DeferredDisposer(200, clock);
    const a = item();
    const b = item();
    d.retire(a);
    t = 100;
    d.retire(b);
    t = 200;
    jest.advanceTimersByTime(200);
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(b.dispose).not.toHaveBeenCalled();
    t = 300;
    jest.advanceTimersByTime(100);
    expect(b.dispose).toHaveBeenCalledTimes(1);
    expect(d.size).toBe(0);
  });

  it('ignores nullish values and the same object retired twice', () => {
    const d = new DeferredDisposer(10, clock);
    const a = item();
    d.retire(null);
    d.retire(undefined);
    d.retire(a);
    d.retire(a);
    expect(d.size).toBe(1);
    d.disposeAll();
    expect(a.dispose).toHaveBeenCalledTimes(1);
  });

  it('survives an object that throws on dispose', () => {
    const d = new DeferredDisposer(0, clock);
    const bad = {
      dispose: jest.fn(() => {
        throw new Error('gone');
      }),
    };
    const good = item();
    d.retire(bad);
    d.retire(good);
    expect(() => d.flush()).not.toThrow();
    expect(good.dispose).toHaveBeenCalledTimes(1);
  });

  it('disposeAll releases everything and cancels the timer', () => {
    const d = new DeferredDisposer(1000, clock);
    const a = item();
    d.retire(a);
    d.disposeAll();
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});
