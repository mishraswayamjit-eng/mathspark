import type { Page } from '@playwright/test';

const BASE = 'http://localhost:3000';

/** Get the auth cookie value from the page context. */
function getToken(cookies: { name: string; value: string }[]): string {
  const token = cookies.find((c) => c.name === 'mathspark_student_token')?.value;
  if (!token) throw new Error('No auth cookie found');
  return token;
}

/**
 * Start a mock test via the API (requires authenticated cookie on the page).
 * Returns the testId. With a test already open the API hands that one back
 * instead, unless `replace` is set, which ends it and starts a new one.
 * Starting is limited to 5 per child per 10 minutes, so share a test between
 * tests where you can.
 */
export async function createMockTest(
  page: Page,
  options: { type?: 'quick' | 'ipm'; replace?: boolean } = {},
): Promise<string> {
  const { type = 'quick', replace = false } = options;
  const cookies = await page.context().cookies();
  const token = getToken(cookies);

  const res = await page.request.post(`${BASE}/api/mock-tests`, {
    headers: { Cookie: `mathspark_student_token=${token}` },
    data: { type, replace },
  });

  if (!res.ok()) throw new Error(`createMockTest failed: ${res.status()} ${await res.text()}`);
  const body = await res.json();
  return body.testId ?? body.id;
}

/** GET a mock test (questions, responses, status; answers only once graded). */
export async function getMockTest(
  page: Page,
  testId: string,
): Promise<{ status: string; totalQuestions: number; responses: Array<{ questionNumber: number }> }> {
  const cookies = await page.context().cookies();
  const token = getToken(cookies);
  const res = await page.request.get(`${BASE}/api/mock-tests/${testId}`, {
    headers: { Cookie: `mathspark_student_token=${token}` },
  });
  if (!res.ok()) throw new Error(`getMockTest failed: ${res.status()}`);
  return res.json();
}

/**
 * Answer every question of an open mock test (A, B, C, D in turn, the last one
 * left blank so the results show a skipped question too) the way the test page
 * saves answers, then submit it. The submit route grades the saved answers.
 */
export async function answerAndSubmitTest(page: Page, testId: string): Promise<void> {
  const cookies = await page.context().cookies();
  const token = getToken(cookies);
  const headers = { Cookie: `mathspark_student_token=${token}` };

  const test = await getMockTest(page, testId);
  const numbers = test.responses.map((r) => r.questionNumber).sort((a, b) => a - b);
  const keys = ['A', 'B', 'C', 'D'];
  for (const n of numbers.slice(0, -1)) {
    const res = await page.request.patch(`${BASE}/api/mock-tests/${testId}/response`, {
      headers,
      data: { questionNumber: n, selectedAnswer: keys[(n - 1) % 4], additionalTimeMs: 4_000 + n * 1_000 },
    });
    if (!res.ok()) throw new Error(`saving answer ${n} failed: ${res.status()}`);
  }

  const res = await page.request.post(`${BASE}/api/mock-tests/${testId}/submit`, { headers, data: {} });
  if (!res.ok()) throw new Error(`submit failed: ${res.status()}`);
}

/**
 * The id of an open quick test with at least 10 minutes left: the one already
 * open if it qualifies, otherwise a new one (replacing whatever was open).
 */
export async function freshOpenQuickTestId(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const token = getToken(cookies);
  const res = await page.request.get(`${BASE}/api/mock-tests`, {
    headers: { Cookie: `mathspark_student_token=${token}` },
  });
  if (!res.ok()) throw new Error(`test hub data failed: ${res.status()}`);
  const body = (await res.json()) as {
    inProgress: null | { testId: string; type: string; startedAt: string; timeLimitMs: number };
  };
  const open = body.inProgress;
  if (open && open.type === 'quick') {
    const left = new Date(open.startedAt).getTime() + open.timeLimitMs - Date.now();
    if (left > 10 * 60_000) return open.testId;
  }
  return createMockTest(page, { type: 'quick', replace: true });
}

/**
 * The id of a graded (completed) quick test for this child: the latest one if
 * there is one, otherwise a new quick test answered and submitted through the
 * API. Reusing one keeps runs inside the limit of 5 test starts per 10 minutes.
 */
export async function gradedQuickTestId(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const token = getToken(cookies);
  const res = await page.request.get(`${BASE}/api/mock-tests/history?limit=20`, {
    headers: { Cookie: `mathspark_student_token=${token}` },
  });
  if (!res.ok()) throw new Error(`test history failed: ${res.status()}`);
  const tests = (await res.json()) as Array<{ id: string; type: string; status: string }>;
  const graded = tests.find((t) => t.type === 'quick' && t.status === 'completed');
  if (graded) return graded.id;

  const testId = await createMockTest(page, { type: 'quick', replace: true });
  await answerAndSubmitTest(page, testId);
  return testId;
}

/**
 * Fetch a flashcard deck for verification purposes.
 */
export async function fetchFlashcardDeck(
  page: Page,
  deckId: string,
): Promise<Record<string, unknown>> {
  const cookies = await page.context().cookies();
  const token = getToken(cookies);

  const res = await page.request.get(`${BASE}/api/flashcards/deck/${deckId}`, {
    headers: { Cookie: `mathspark_student_token=${token}` },
  });

  if (!res.ok()) throw new Error(`fetchFlashcardDeck failed: ${res.status()}`);
  return (await res.json()) as Record<string, unknown>;
}
