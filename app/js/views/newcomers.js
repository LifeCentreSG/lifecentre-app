// Newcomers: ushers register first-time visitors on their own phones, one after another. Nobody signs in.
// Each one is sent to the church's Apps Script project, which adds a row to the "Life Centre Newcomers" sheet.
// Opened from a link (https://app.lifecentre.sg/newcomers), not from the tab bar.
// The "New to Life Centre?" banner on Home opens it too (#/newcomers?from=home), for newcomers filling it in themselves:
// there is no usher's name box then, the sheet's Usher column says "Walked in", and the question about how they heard
// of the church is put to them directly.
import { h, fill, dateKey } from '../util.js';
import { ic } from '../ui.js';
import { api } from '../booking-api.js';
import { SERVICES, HEARD, CONSENT, LIMITS, NO_USHER, checkNewcomer, savedUsher, saveUsher } from '../newcomers.js';

const ORDER = ['name', 'mobile', 'email', 'service', 'firstVisit', 'heard', 'notes', 'consent', 'usher'];

export function render(root) {
  const self = new URLSearchParams(location.hash.split('?')[1] ?? '').get('from') === 'home';
  const head = h('header', { class: 'screen-head' }, h('h1', { id: 'page-title', tabindex: '-1' }, 'Newcomers'));
  const host = h('div', { class: 'stack' });
  fill(root, head, host);

  // What stays between one newcomer and the next.
  const kept = { usher: savedUsher(), firstVisit: dateKey() };

  function form() {
    let sending = false;
    const input = (name, attrs) => h('input', { name, id: `nc-${name}`, autocomplete: 'off', ...attrs });
    const field = (name, label, control) => h('div', { class: 'bk-field nc-field', 'data-field': name },
      h('label', { for: `nc-${name}` }, label), control,
      h('p', { class: 'nc-error', id: `nc-${name}-error`, hidden: '' }));

    const controls = {
      name: input('name', { type: 'text', required: '', maxlength: LIMITS.name, autocapitalize: 'words', enterkeyhint: 'next' }),
      mobile: input('mobile', { type: 'tel', inputmode: 'tel', required: '', maxlength: LIMITS.mobile, enterkeyhint: 'next' }),
      email: input('email', { type: 'email', inputmode: 'email', maxlength: LIMITS.email, autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'next' }),
      firstVisit: input('firstVisit', { type: 'date', required: '', value: kept.firstVisit }),
      heard: h('select', { name: 'heard', id: 'nc-heard' }, h('option', { value: '' }, ''), HEARD.map((o) => h('option', { value: o }, o))),
      notes: h('textarea', { name: 'notes', id: 'nc-notes', rows: '4', maxlength: LIMITS.notes, autocomplete: 'off' }),
      usher: input('usher', { type: 'text', required: '', maxlength: LIMITS.usher, autocapitalize: 'words', value: kept.usher }),
      consent: h('input', { type: 'checkbox', name: 'consent', id: 'nc-consent', required: '' }),
    };
    // Left empty by people. A filled one is thrown away by the Apps Script project.
    const trap = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });

    const service = h('fieldset', { class: 'nc-set nc-field', 'data-field': 'service' },
      h('legend', {}, 'Service attended'),
      h('div', { class: 'nc-choices' }, SERVICES.map((s) => h('label', { class: 'nc-choice' },
        h('input', { type: 'radio', name: 'service', value: s, required: '' }), h('span', {}, s)))),
      h('p', { class: 'nc-error', id: 'nc-service-error', hidden: '' }));

    const alert = h('p', { class: 'note bk-error', role: 'alert', hidden: '' });
    const submit = h('button', { type: 'submit', class: 'cr-submit' }, 'Register');

    const read = () => ({
      name: controls.name.value, mobile: controls.mobile.value, email: controls.email.value,
      service: el.querySelector('input[name="service"]:checked')?.value ?? '',
      firstVisit: controls.firstVisit.value, heard: controls.heard.value, notes: controls.notes.value,
      consent: controls.consent.checked, usher: self ? NO_USHER : controls.usher.value,
    });

    function showErrors(errors) {
      for (const box of el.querySelectorAll('.nc-field')) {
        const name = box.dataset.field;
        const message = errors[name];
        const line = box.querySelector('.nc-error');
        line.textContent = message ?? '';
        line.hidden = !message;
        for (const c of box.querySelectorAll('input, select, textarea')) {
          if (message) { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', line.id); }
          else { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
        }
      }
      const first = ORDER.find((name) => errors[name]);
      if (first) el.querySelector(`[data-field="${first}"]`).querySelector('input, select, textarea').focus();
    }

    async function send(e) {
      e.preventDefault();
      if (sending) return;
      alert.hidden = true;
      const checked = checkNewcomer(read());
      showErrors(checked.errors ?? {});
      if (checked.errors) return;
      kept.firstVisit = checked.fields.firstVisit;
      if (!self) { kept.usher = checked.fields.usher; saveUsher(kept.usher); } // an usher's saved name is never replaced by "Walked in"
      sending = true;
      submit.disabled = true;
      submit.textContent = 'Saving…';
      try {
        await api('newcomer', { ...checked.fields, website: trap.value }, { auth: false });
        done(checked.fields.name);
      } catch (error) {
        sending = false;
        submit.disabled = false;
        submit.textContent = 'Register';
        alert.textContent = error.code === 'network' ? 'Not saved. Check your connection and try again.' : (error.message || 'Not saved. Please try again.');
        alert.hidden = false;
      }
    }

    const el = h('form', { class: 'bk-form nc-form', novalidate: '', onsubmit: send },
      field('name', 'Full name', controls.name),
      field('mobile', 'Mobile', controls.mobile),
      field('email', 'Email (optional)', controls.email),
      service,
      field('firstVisit', 'First visit date', controls.firstVisit),
      field('heard', self ? 'How did you hear about Life Centre?' : 'How they heard about Life Centre', controls.heard),
      field('notes', 'Notes or prayer request (optional)', controls.notes),
      h('div', { class: 'nc-field', 'data-field': 'consent' },
        h('label', { class: 'nc-consent' }, controls.consent, h('span', {}, CONSENT)),
        h('p', { class: 'nc-error', id: 'nc-consent-error', hidden: '' })),
      self ? null : field('usher', "Usher's name", controls.usher),
      h('div', { class: 'nc-hp', 'aria-hidden': 'true' }, h('label', {}, 'Website', trap)),
      alert,
      submit);
    fill(host, h('section', { class: 'card bk-card', 'aria-labelledby': 'page-title' }, el));
  }

  function done(name) {
    const again = h('button', { type: 'button', class: 'cr-submit nc-again', onclick: () => { form(); root.scrollTop = 0; host.querySelector('#nc-name').focus(); } }, 'Register another');
    fill(host, h('section', { class: 'card done', role: 'status' },
      h('span', { class: 'done-ic', 'aria-hidden': 'true' }, ic('check', 28, 2.6)),
      h('h2', { class: 'nc-done-title' }, 'Registered'),
      h('p', { class: 'nc-done-name' }, name),
      again));
    root.scrollTop = 0;
    again.focus();
  }

  form();
}
