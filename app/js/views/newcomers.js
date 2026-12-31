// "Say hello": the short welcome form visitors fill in themselves, from the poster's QR code (app.lifecentre.sg/newcomers)
// or the "New to Life Centre?" banner on Home. Nobody signs in. English or Thai.
// Ushers registering other people keep their own form at app.lifecentre.sg/newcomers?usher (js/views/newcomers-usher.js).
// Both are sent to the church's Apps Script project, which adds a row to the "Life Centre Newcomers" sheet.
import { h, fill, icon, dateKey } from '../util.js';
import { ic } from '../ui.js';
import { api } from '../booking-api.js';
import { TEXT, VISITS, FOLLOW_UPS, NO_FOLLOW_UP, HELLO_LIMITS, NEXT_STEP, checkHello } from '../newcomers-hello.js';

const lock = () => icon('<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>');
const forUshers = () => [location.search, location.hash.split('?')[1] ?? ''].some((q) => new URLSearchParams(q).has('usher'));

export async function render(root, params) {
  if (forUshers()) return (await import('./newcomers-usher.js')).render(root, params);

  const blank = () => ({ name: '', contactBy: 'mobile', mobile: '', email: '', visit: '', followUp: FOLLOW_UPS[0], chose: false, notes: '' });
  let lang = /^th\b/i.test(navigator.language ?? '') ? 'th' : 'en';
  let state = blank();
  let sentTo = null; // set once sent: { name, quiet }
  let sending = false;

  document.body.classList.add('nc-hello');
  const page = h('div', { class: 'hello' });
  fill(root, h('div', { class: 'hello-bar', 'aria-hidden': 'true' }), page);

  function draw(focus) {
    const t = TEXT[lang];
    page.lang = lang;
    const langs = h('div', { class: 'hello-langs', role: 'group', 'aria-label': 'Language / ภาษา' },
      [['en', 'English'], ['th', 'ภาษาไทย']].map(([code, label]) => h('button', {
        type: 'button', lang: code, 'data-lang': code, 'aria-pressed': String(code === lang),
        onclick: () => { if (code === lang || sending) return; lang = code; draw(`[data-lang="${code}"]`); },
      }, label)));
    fill(page, langs, sentTo ? thanks(t) : [
      h('header', { class: 'hello-head' },
        h('h1', { id: 'page-title', tabindex: '-1' }, t.title, t.titleExtra ? h('span', { lang: 'th' }, h('span', { class: 'sr' }, ' '), h('i', { 'aria-hidden': 'true' }, '· '), t.titleExtra) : null),
        h('p', {}, t.intro)),
      form(t)]);
    if (focus) page.querySelector(focus)?.focus({ preventScroll: true });
  }

  function form(t) {
    const error = (name) => h('p', { class: 'nc-error', id: `hi-${name}-error`, hidden: '' });
    const input = (name, attrs) => h('input', { id: `hi-${name}`, name, maxlength: HELLO_LIMITS[name], value: state[name], oninput: (e) => { state[name] = e.target.value; }, ...attrs });

    const reach = {
      mobile: [t.mobile, input('mobile', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '+65 9123 4567', required: '' })],
      email: [t.email, input('email', { type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', placeholder: 'name@example.com', required: '' })],
    };
    const contactBox = h('div', { class: 'nc-field', 'data-field': 'contact' });
    const showContact = () => {
      const [label, control] = reach[state.contactBy];
      fill(contactBox, h('label', { class: 'sr', for: control.id }, label), control, error(state.contactBy));
    };
    // The suggested follow-up goes with the contact given, until the visitor picks one.
    const contactTabs = h('div', { class: 'hello-tabs' }, [['mobile', t.mobileTab], ['email', t.emailTab]].map(([value, label]) => h('label', { class: 'nc-choice' },
      h('input', { type: 'radio', name: 'contactBy', value, checked: state.contactBy === value, onchange: () => {
        state.contactBy = value;
        if (!state.chose) { state.followUp = FOLLOW_UPS[value === 'email' ? 1 : 0]; cards.querySelector(`[value="${state.followUp}"]`).checked = true; }
        showContact();
      } }), h('span', {}, label))));

    // Tapping the chosen one again clears it: this question is optional.
    const visits = h('div', { class: 'hello-pills' }, VISITS.map((value, i) => h('label', { class: 'nc-choice' },
      h('input', { type: 'radio', name: 'visit', value, checked: state.visit === value, onclick: (e) => {
        if (state.visit === value) { e.target.checked = false; state.visit = ''; } else state.visit = value;
      }, onchange: (e) => { if (e.target.checked) state.visit = value; } }), h('span', {}, t.visits[i]))));

    const cards = h('div', { class: 'hello-cards' }, FOLLOW_UPS.map((value, i) => h('label', { class: 'hello-card' },
      h('input', { type: 'radio', name: 'followUp', value, checked: state.followUp === value, onchange: () => { state.followUp = value; state.chose = true; } }),
      h('span', {}, t.followUps[i]))));

    const notes = h('textarea', { id: 'hi-notes', name: 'notes', rows: '2', maxlength: HELLO_LIMITS.notes, autocomplete: 'off', oninput: (e) => { state.notes = e.target.value; grow(); } });
    notes.value = state.notes;
    const grow = () => { notes.style.height = 'auto'; notes.style.height = `${notes.scrollHeight + 2}px`; };

    const trap = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }); // left empty by people
    const alert = h('p', { class: 'note bk-error', role: 'alert', hidden: '' });
    const submit = h('button', { type: 'submit', class: 'cr-submit' }, t.send);

    function showErrors(errors) {
      for (const line of el.querySelectorAll('.nc-error')) {
        const key = errors[line.id.slice(3, -6)];
        line.textContent = key ? t.errors[key] : '';
        line.hidden = !key;
        for (const c of line.parentElement.querySelectorAll('input, textarea')) {
          if (key) { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', line.id); } else { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
        }
      }
      el.querySelector('[aria-invalid]')?.focus();
    }

    async function send(e) {
      e.preventDefault();
      if (sending) return;
      alert.hidden = true;
      const checked = checkHello({ ...state, language: lang }, dateKey());
      showErrors(checked.errors ?? {});
      if (checked.errors) return;
      sending = true;
      submit.disabled = true;
      submit.textContent = t.sending;
      try {
        await api('newcomer', { ...checked.fields, website: trap.value }, { auth: false });
        sentTo = { name: checked.fields.name, quiet: checked.fields.followUp === NO_FOLLOW_UP };
        sending = false;
        state = blank();
        draw('h1');
        root.scrollTop = 0;
      } catch (err) {
        sending = false;
        submit.disabled = false;
        submit.textContent = t.send;
        alert.textContent = err.code === 'network' ? t.errors.network : t.errors.other;
        alert.hidden = false;
      }
    }

    const set = (name, legend, ...rest) => h('fieldset', { class: 'nc-set' }, h('legend', {}, legend), ...rest);
    const el = h('form', { class: 'hello-form', novalidate: '', onsubmit: send },
      h('div', { class: 'nc-field' }, h('label', { for: 'hi-name' }, t.name), input('name', { type: 'text', autocomplete: 'name', autocapitalize: 'words', placeholder: t.namePh, required: '' }), error('name')),
      set('contact', [t.contact, h('small', {}, t.contactOne)], contactTabs, contactBox),
      set('visit', [t.visit, h('small', {}, t.optional)], visits),
      set('followUp', t.followUp, cards, error('followUp')),
      h('div', { class: 'nc-field' }, h('label', { for: 'hi-notes' }, t.pray, h('small', {}, t.optional)), notes, error('notes')),
      h('div', { class: 'nc-hp', 'aria-hidden': 'true' }, h('label', {}, 'Website', trap)),
      alert,
      submit,
      h('p', { class: 'hello-private' }, lock(), t.privacy),
      h('p', { class: 'hello-consent' }, t.consent));
    showContact();
    return el;
  }

  function thanks(t) {
    return h('section', { class: 'hello-form hello-thanks' },
      h('span', { class: 'done-ic', 'aria-hidden': 'true' }, ic('check', 28, 2.6)),
      h('h1', { id: 'page-title', tabindex: '-1' }, t.done(sentTo.name)),
      h('p', {}, sentTo.quiet ? t.doneQuiet : t.doneBody),
      NEXT_STEP === 'events' ? h('a', { class: 'hello-next', href: '#/events' }, t.events) : null,
      NEXT_STEP === 'gift' ? h('p', { class: 'hello-gift' }, t.gift) : null,
      h('button', { type: 'button', class: 'hello-again', onclick: () => { sentTo = null; draw('#hi-name'); root.scrollTop = 0; } }, t.again));
  }

  draw();
  return () => document.body.classList.remove('nc-hello');
}
