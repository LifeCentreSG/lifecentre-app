// Newcomer registration: the checks the form runs before a newcomer is sent to the sheet.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkNewcomer, sgMobile, SERVICES, HEARD, LIMITS, SELF_REGISTERED } from '../js/newcomers.js';

const good = { name: ' Tan Mei Ling ', mobile: '9123 4567', email: '', service: 'English', firstVisit: '2026-12-27', heard: '', notes: '', consent: true, usher: 'Somchai' };

describe('a Singapore mobile number', () => {
  it('is eight digits starting with 8 or 9, with or without +65, spaces or dashes', () => {
    for (const ok of ['91234567', '9123 4567', '8123-4567', '+6591234567', '+65 9123 4567', '65 9123 4567']) assert.equal(sgMobile(ok)?.slice(0, 4), '+65 ', ok);
    assert.equal(sgMobile('+65 9123 4567'), '+65 9123 4567');
    for (const bad of ['', '1234567', '61234567', '912345678', '+60 12 345 6789', 'nine one two three']) assert.equal(sgMobile(bad), null, bad);
  });
});

describe('the newcomer form', () => {
  it('accepts the required fields alone, trimmed, with the mobile number written one way', () => {
    const { fields, errors } = checkNewcomer(good);
    assert.equal(errors, undefined);
    assert.deepEqual(fields, { name: 'Tan Mei Ling', mobile: '+65 9123 4567', email: '', service: 'English', firstVisit: '2026-12-27', heard: '', notes: '', consent: true, usher: 'Somchai' });
  });
  it('accepts every service and every way of hearing about the church', () => {
    for (const service of SERVICES) for (const heard of HEARD) assert.ok(checkNewcomer({ ...good, service, heard }).fields);
  });
  it('takes "Self-registered" in place of an usher for someone who came from Home', () => {
    assert.equal(checkNewcomer({ ...good, usher: SELF_REGISTERED }).fields.usher, 'Self-registered');
  });
  it('names each required field that is missing', () => {
    const { errors } = checkNewcomer({});
    assert.deepEqual(Object.keys(errors).sort(), ['consent', 'firstVisit', 'mobile', 'name', 'service', 'usher']);
  });
  it('refuses a mobile number from elsewhere, a broken email, a made-up choice and an unticked consent box', () => {
    assert.ok(checkNewcomer({ ...good, mobile: '+60 12 345 6789' }).errors.mobile);
    assert.ok(checkNewcomer({ ...good, email: 'mei@' }).errors.email);
    assert.ok(checkNewcomer({ ...good, service: 'Mandarin' }).errors.service);
    assert.ok(checkNewcomer({ ...good, heard: 'A billboard' }).errors.heard);
    assert.ok(checkNewcomer({ ...good, firstVisit: '27/12/2026' }).errors.firstVisit);
    assert.ok(checkNewcomer({ ...good, consent: 'yes' }).errors.consent);
  });
  it('caps the length of everything that is typed', () => {
    for (const key of ['name', 'notes', 'usher']) assert.ok(checkNewcomer({ ...good, [key]: 'x'.repeat(LIMITS[key] + 1) }).errors[key], key);
    assert.ok(checkNewcomer({ ...good, email: `${'x'.repeat(LIMITS.email)}@a.sg` }).errors.email);
  });
});
