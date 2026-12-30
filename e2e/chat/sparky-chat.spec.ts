import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';

// The full chat page (/chat). Nothing here depends on what Sparky actually
// says: without ANTHROPIC_API_KEY the server answers with a fixed line, and a
// live model's words change. The tests check the conversation's shape: the
// child's bubble appears, a Sparky note follows, New chat starts again.

/**
 * Open /chat and wait until the conversation has loaded (the message box is ready).
 * It does not wait for a Sparky note: a child with saved history sees that history, not the
 * welcome note, and the history can be a lone message of the child's whose reply never came.
 */
async function openChat(page: Page): Promise<void> {
  await page.goto('/chat', { waitUntil: 'domcontentloaded' });
  await expect(conversation(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Getting ready…')).toBeHidden({ timeout: 30_000 });
  await expect(messageBox(page)).toBeVisible({ timeout: 30_000 });
}

function conversation(page: Page) {
  return page.getByRole('region', { name: 'Conversation with Sparky' });
}

/** Sparky's lines: each is a sticky note (the design system's `note` class). */
function sparkyNotes(page: Page) {
  return conversation(page).locator('.note');
}

function messageBox(page: Page) {
  return page.getByLabel('Message to Sparky');
}

function sendButton(page: Page) {
  return page.getByRole('button', { name: 'Send', exact: true });
}

/** A message that cannot already be in the history from an earlier run. */
function uniqueMessage(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}`;
}

/** Wait until the reply in progress has finished (typing dots gone, chips back). */
async function waitForReply(page: Page, notesBefore: number): Promise<void> {
  await expect(async () => {
    expect(await sparkyNotes(page).count()).toBeGreaterThan(notesBefore);
  }).toPass({ timeout: 60_000 });
  await expect(page.getByText('Sparky is typing')).toBeHidden({ timeout: 60_000 });
  // The chips are put away while a reply arrives and come back when it is done
  await expect(page.getByRole('group', { name: 'Ideas to ask Sparky' })).toBeVisible({ timeout: 60_000 });
}

test.describe('Sparky Chat — page load', () => {
  test('chat page shows the Sparky heading', async ({ authenticatedPage: page }) => {
    await openChat(page);
    await expect(page.getByRole('heading', { name: 'Sparky' })).toBeVisible();
    await expect(page.getByText('Maths tutor · Online')).toBeVisible();
  });

  test('message box with its placeholder is visible', async ({ authenticatedPage: page }) => {
    await openChat(page);
    await expect(messageBox(page)).toBeVisible();
    await expect(messageBox(page)).toHaveAttribute('placeholder', /ask sparky/i);
  });

  test('send button visible', async ({ authenticatedPage: page }) => {
    await openChat(page);
    await expect(sendButton(page)).toBeVisible();
    // Nothing typed and no photo attached: there is nothing to send yet
    await expect(sendButton(page)).toBeDisabled();
  });

  test('photo button is offered next to the input', async ({ authenticatedPage: page }) => {
    await openChat(page);
    await expect(page.getByRole('button', { name: /add a photo of your working/i })).toBeVisible();
  });

  test('typing a message enables the send button', async ({ authenticatedPage: page }) => {
    await openChat(page);
    await messageBox(page).fill('What is 3/4 as a percentage?');
    await expect(sendButton(page)).toBeEnabled();
  });

  test('suggestion chips are offered', async ({ authenticatedPage: page }) => {
    await openChat(page);
    const chips = page.getByRole('group', { name: 'Ideas to ask Sparky' });
    await expect(chips).toBeVisible();
    for (const label of ['Quiz me!', 'Help with homework', 'What should I practise?']) {
      await expect(chips.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
  });
});

test.describe('Sparky Chat — interaction', () => {
  test('tapping a suggestion chip sends its message', async ({ authenticatedPage: page }) => {
    await openChat(page);
    const notesBefore = await sparkyNotes(page).count();

    await page
      .getByRole('group', { name: 'Ideas to ask Sparky' })
      .getByRole('button', { name: 'Quiz me!', exact: true })
      .click();

    // The chip sends its longer message, shown as the child's bubble
    await expect(
      conversation(page).getByText('Quiz me on something from my recent topics!').last(),
    ).toBeVisible({ timeout: 15_000 });
    await waitForReply(page, notesBefore);
  });

  test('typing a message and sending shows the child\'s bubble and clears the box', async ({
    authenticatedPage: page,
  }) => {
    await openChat(page);
    const text = uniqueMessage('What is 2 + 2?');
    const notesBefore = await sparkyNotes(page).count();

    await messageBox(page).fill(text);
    await messageBox(page).press('Enter');

    await expect(conversation(page).getByText(text, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(messageBox(page)).toHaveValue('');
    await waitForReply(page, notesBefore);
  });

  test('a Sparky note follows the child\'s message', async ({ authenticatedPage: page }) => {
    await openChat(page);
    const text = uniqueMessage('Hello Sparky');
    const notesBefore = await sparkyNotes(page).count();

    await messageBox(page).fill(text);
    await sendButton(page).click();
    await expect(conversation(page).getByText(text, { exact: true })).toBeVisible({ timeout: 15_000 });

    await waitForReply(page, notesBefore);
    // The newest note has words in it (whatever they are)
    await expect(sparkyNotes(page).last()).toHaveText(/\S/);
  });

  test('New chat starts a fresh conversation', async ({ authenticatedPage: page }) => {
    await openChat(page);
    const text = uniqueMessage('Test message');
    const notesBefore = await sparkyNotes(page).count();

    await messageBox(page).fill(text);
    await messageBox(page).press('Enter');
    await expect(conversation(page).getByText(text, { exact: true })).toBeVisible({ timeout: 15_000 });
    await waitForReply(page, notesBefore);

    const newChat = page.getByRole('button', { name: 'New chat', exact: true });
    await expect(newChat).toBeEnabled();
    await newChat.click();

    // Only Sparky's fresh-start note is left, and the chips are back
    await expect(conversation(page).getByText(text, { exact: true })).toHaveCount(0);
    await expect(sparkyNotes(page)).toHaveCount(1);
    await expect(sparkyNotes(page).first()).toContainText('Starting fresh!');
    await expect(page.getByRole('group', { name: 'Ideas to ask Sparky' })).toBeVisible();
  });
});
