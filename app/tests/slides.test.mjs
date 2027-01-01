// The announcement slides: the next date of each, when they drop out, and nothing private in them.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { slideEvents, SLIDE_IDS, bannerSlide, kindsIn } from '../js/slides.js';

const sg = (s) => Date.parse(`${s}:00+08:00`);
const ids = (now) => slideEvents(sg(now)).map((e) => e.id.replace('slide-', ''));
const start = (id, now) => slideEvents(sg(now)).find((e) => e.id === `slide-${id}`)?.start;
describe('announcement slides', () => {
  it('are in date order, with "starting soon" last', () => {
    assert.deepEqual(ids('2027-01-01T18:00'), ['praise-and-prayer', 'online-prayer', 'igen-exercise', 'secret-agent-carnival', 'malayalam-fellowship', 'river-zin', 'home-prayer', 'ladies-dance']);
  });
  it('drop out when they are over, across midnight too; weekly ones move on', () => {
    assert.ok(ids('2027-01-02T04:00').includes('praise-and-prayer'));
    assert.ok(!ids('2027-01-02T05:01').includes('praise-and-prayer'));
    assert.equal(start('igen-exercise', '2027-01-06T12:30'), sg('2027-01-13T11:00'));
    assert.deepEqual(ids('2027-02-01T12:00'), ['online-prayer', 'igen-exercise', 'ladies-dance']);
  });
  it('puts the carnival on Home until it is over', () => {
    assert.equal(bannerSlide(sg('2027-01-09T15:59'))?.registerLabel, 'Volunteer');
    assert.equal(bannerSlide(sg('2027-01-09T16:01')), null);
  });
  it('has no prayer meeting on Saturday evening or Sunday', () => {
    assert.equal(start('online-prayer', '2027-01-02T06:30'), sg('2027-01-04T05:00'));
  });
  it('each has its picture, and no private details', () => {
    for (const id of SLIDE_IDS) assert.ok(statSync(new URL(`../images/events/${id}.jpg`, import.meta.url)).size > 20000);
    assert.doesNotMatch(readFileSync(new URL('../js/slides.js', import.meta.url), 'utf8'), /zoom\.us|chat\.whatsapp|passcode|marsiling|#\d\d-\d/i);
  });
  it('are grouped for the pill, leaving out empty groups', () => {
    assert.deepEqual(kindsIn(slideEvents(sg('2027-01-01T18:00'))).map((k) => [k.label, k.count]), [['Prayer', 2], ['Fellowship', 3], ['Exercise', 2], ['Kids', 1]]);
  });
});
