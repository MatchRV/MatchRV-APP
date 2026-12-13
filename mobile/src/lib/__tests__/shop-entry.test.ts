import { entryFilter, receiptTitle } from '../shop-entry';
import { parseInquiryPreview, parseInquiryReceipt } from '../mcp/parse';

test('homepage submits an actual scoped first search and preserves leading zeroes', () => {
  expect(entryFilter('?from=home&type=class_a&zip=02108&max=75000')).toMatchObject({
    rvTypes: ['class_a'], location: '02108', radiusMiles: 250, priceMaxUsd: 75000,
  });
});

test('ignore unrelated and malformed links', () => {
  for (const query of ['?zip=98444', '?from=home&zip=123&type=unknown&max=1e9']) {
    expect(entryFilter(query)).toMatchObject({ rvTypes: [], location: '', radiusMiles: null, priceMaxUsd: null });
  }
});

test('preview shows the actual forwarding explanation', () => {
  const preview = parseInquiryPreview({ confirmation_token: 'preview', preview: {
    delivery: { explanation: 'Manual forwarding required' },
  } }, '', { name: 'Tester', message: 'Availability?' });
  expect(preview.deliveryMethod).toBe('Manual forwarding required');
});

test('MCP status detail survives parsing and distinguishes queue, failure and delivery', () => {
  const receipt = parseInquiryReceipt({ inquiry_id: 'i', status: 'queued_for_matchrv', statusDetail: 'Waiting for ops' }, '', false);
  expect(receipt.statusMessage).toBe('Waiting for ops');
  expect(receiptTitle(receipt)).toMatch(/Queued/);
  expect(receiptTitle({ status: 'failed', dryRun: false })).toMatch(/failed/);
  expect(receiptTitle({ status: 'delivered', dryRun: false })).toMatch(/Sent/);
  expect(receiptTitle({ status: 'delivered', dryRun: true })).toMatch(/nothing sent/);
});
