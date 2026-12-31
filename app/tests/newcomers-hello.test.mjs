// "Say hello": the checks the visitors' form runs, and that every language has the same words.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkHello, helloMobile, TEXT, LANGUAGES, VISITS, FOLLOW_UPS } from '../js/newcomers-hello.js';

const good = { name: ' Mei ', contactBy: 'mobile', mobile: '9123 4567', email: '', visit: '', followUp: FOLLOW_UPS[0], notes: '' };
const today = '2026-12-31';

describe('saying hello', () => {
  it('needs only a name, one contact and a follow-up choice', () => {
    const { fields } = checkHello(good, today);
    assert.equal(fields.name, 'Mei'); assert.equal(fields.mobile, '+65 9123 4567'); assert.equal(fields.consent, true); assert.equal(fields.firstVisit, '');
    assert.deepEqual(checkHello({}, today).errors, { name: 'name', mobile: 'mobile', followUp: 'followUp' });
  });
  it('takes an email instead of a mobile, and never sends the one that is not on show', () => {
    const { fields } = checkHello({ ...good, contactBy: 'email', email: 'mei@example.com' }, today);
    assert.equal(fields.mobile, ''); assert.equal(fields.email, 'mei@example.com');
    assert.equal(checkHello({ ...good, email: 'half@' }, today).fields.email, '');
    assert.ok(checkHello({ ...good, contactBy: 'email', email: 'half@' }, today).errors.email);
  });
  it('dates the first visit only for a first-timer', () => {
    assert.equal(checkHello({ ...good, visit: VISITS[0] }, today).fields.firstVisit, today);
    assert.equal(checkHello({ ...good, visit: VISITS[1] }, today).fields.firstVisit, '');
  });
  it('accepts numbers from abroad with their country code', () => {
    assert.equal(helloMobile('+66 81 234 5678'), '+66812345678');
    for (const bad of ['', '61234567', '+65 1234', '0812345678']) assert.equal(helloMobile(bad), null, bad);
  });
  it('has every phrase in every language, and tells the sheet which one was read', () => {
    const shape = (o) => Object.entries(o).map(([k, v]) => (Array.isArray(v) ? `${k}:${v.length}` : typeof v === 'object' ? [k, shape(v)] : k));
    assert.deepEqual(Object.keys(TEXT).sort(), LANGUAGES.map((l) => l.code).sort());
    for (const { code, sheet } of LANGUAGES) {
      assert.deepEqual(shape(TEXT[code]), shape(TEXT.en), code);
      assert.equal(checkHello({ ...good, language: code }, today).fields.language, sheet);
    }
    assert.equal(checkHello(good, today).fields.language, 'English');
    assert.equal(TEXT.en.visits.length, VISITS.length); assert.equal(TEXT.en.followUps.length, FOLLOW_UPS.length);
  });
});
