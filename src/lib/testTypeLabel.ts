/**
 * The kind of a practice test (`MockTest.type`), in the words the Tests screen
 * uses. Pure: safe for server and client code.
 */
export function testTypeLabel(type: string): string {
  if (type === 'quick') return 'Quick test';
  if (type === 'half') return 'Half paper';
  if (type === 'ipm') return 'Full mock';
  if (type === 'pyq') return 'Past paper';
  if (type === 'mega') return 'Mega final';
  return 'Full paper';
}
