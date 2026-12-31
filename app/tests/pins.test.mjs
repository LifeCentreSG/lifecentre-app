// The Pinboard: what counts as a pin.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makePin, PIN_LIMITS } from '../js/pins.js';

const jpeg = 'data:image/jpeg;base64,AAAA';
describe('a pin', () => {
  it('is a verse, a note or a picture, trimmed and cut to length', () => {
    const verse = makePin({ type: 'verse', text: ' Be still ', ref: ' Psalm 46:10 ' }, { now: 5, id: 'a' }).pin;
    assert.deepEqual(verse, { id: 'a', type: 'verse', at: 5, text: 'Be still', ref: 'Psalm 46:10' });
    assert.equal(makePin({ type: 'note', text: 'x'.repeat(5000) }).pin.text.length, PIN_LIMITS.text);
    assert.deepEqual(makePin({ type: 'photo', img: jpeg, caption: '' }, { now: 5, id: 'b' }).pin, { id: 'b', type: 'photo', at: 5, img: jpeg, caption: '' });
  });
  it('keeps its place and id when it is changed', () => {
    const { pin } = makePin({ id: 'a', at: 5, type: 'note', text: 'new' }, { now: 99 });
    assert.equal(pin.id, 'a'); assert.equal(pin.at, 5);
  });
  it('is refused when it is empty, or its picture is not a JPEG', () => {
    assert.ok(makePin({ type: 'note', text: '  ' }).error); assert.ok(makePin({ type: 'verse', ref: 'John 3:16' }).error);
    for (const img of ['', 'https://example.com/a.jpg', 'data:image/svg+xml;base64,AAAA']) assert.ok(makePin({ type: 'photo', img }).error, img);
    assert.ok(makePin({ type: 'video' }).error);
  });
});
