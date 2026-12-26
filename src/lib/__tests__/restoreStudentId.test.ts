import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resolveStudentId } from '@/components/shell/restoreStudentId';

// A tiny in-memory localStorage for the node test environment.
function makeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k: string) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k: string, v: string) => { data[k] = String(v); },
    removeItem: (k: string) => { delete data[k]; },
  };
}

const CHILD = { id: 'stu_1', name: 'Asha', grade: 5, avatarColor: '#3B82F6', totalXP: 0, leagueTier: 1 };

function jsonResponse(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('resolveStudentId', () => {
  it('uses the stored id without asking the server', async () => {
    vi.stubGlobal('localStorage', makeStorage({ mathspark_student_id: 'stu_9' }));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await resolveStudentId(null)).toEqual({ status: 'signed-in', id: 'stu_9' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('restores a cleared id from the shell child and writes it back', async () => {
    const storage = makeStorage();
    vi.stubGlobal('localStorage', storage);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await resolveStudentId(CHILD)).toEqual({ status: 'signed-in', id: 'stu_1' });
    expect(storage.data.mathspark_student_id).toBe('stu_1');
    expect(storage.data.mathspark_student_grade).toBe('5');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the session when there is no id and no shell child', async () => {
    const storage = makeStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(200, { student: CHILD })));
    expect(await resolveStudentId(null)).toEqual({ status: 'signed-in', id: 'stu_1' });
    expect(storage.data.mathspark_student_name).toBe('Asha');
  });

  it('is signed out only on 401 or 404', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(401, { error: 'Unauthorized' })));
    expect(await resolveStudentId(null)).toEqual({ status: 'signed-out' });
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(404, { error: 'Student not found' })));
    expect(await resolveStudentId(null)).toEqual({ status: 'signed-out' });
  });

  it('is unknown (no redirect) when the server cannot answer', async () => {
    vi.stubGlobal('localStorage', makeStorage());
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(500, { error: 'Internal server error' })));
    expect(await resolveStudentId(null)).toEqual({ status: 'unknown' });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await resolveStudentId(null)).toEqual({ status: 'unknown' });
  });
});
