import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseUnknownArray } from '@/lib/jsonFields';

describe('parseUnknownArray (stored steps, audit S9)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the list for a stored JSON list, and [] for nothing stored, without logging', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(parseUnknownArray('[{"step":1,"text":"6 x 7 = 42"}]', 'Q1')).toEqual([{ step: 1, text: '6 x 7 = 42' }]);
    expect(parseUnknownArray('', 'Q1')).toEqual([]);
    expect(parseUnknownArray(null)).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('gives [] for malformed JSON and logs the question id only', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(parseUnknownArray('[{"step":1', 'Q_CH11_001')).toEqual([]);
    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0][0]);
    expect(line).toContain('Q_CH11_001');
    expect(line).not.toContain('"step":1');
  });

  it('gives [] for a stored value that is not a list, and logs it', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(parseUnknownArray('{"step":1}', 'Q2')).toEqual([]);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(String(spy.mock.calls[0][0])).toContain('Q2');
  });
});
