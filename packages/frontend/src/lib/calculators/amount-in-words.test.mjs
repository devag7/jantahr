import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rupeesInWords } from './amount-in-words.ts';

test('rupeesInWords uses lakh and crore', () => {
  assert.equal(rupeesInWords(0), 'Rupees Zero Only');
  assert.equal(rupeesInWords(15), 'Rupees Fifteen Only');
  assert.equal(rupeesInWords(42350), 'Rupees Forty Two Thousand Three Hundred Fifty Only');
  assert.equal(rupeesInWords(105000), 'Rupees One Lakh Five Thousand Only');
  assert.equal(rupeesInWords(12345678), 'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only');
  assert.equal(rupeesInWords(100), 'Rupees One Hundred Only');
});
