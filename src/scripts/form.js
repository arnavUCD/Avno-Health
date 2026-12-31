// Sign-up form. Set PUBLIC_FORM_ENDPOINT to a form service's address to start collecting replies.
// Until then the form checks what was typed and says plainly that nothing was sent.
import { $ } from './core.js';

const TO = import.meta.env.PUBLIC_FORM_ENDPOINT;
const ASK = {
  patient: 'What would you want it to tell you?',
  clinician: 'What should a useful report show?',
  investor: 'What would you like to know?',
  other: 'What brings you here?',
};

export function form() {
  const f = $('#join');
  if (!f) return;
  const done = $('#done');
  const mail = $('#f-email');
  const err = $('#f-err');
  const send = $('button[type=submit]', f);
  const fail = (t) => {
    err.textContent = t;
  };
  f.addEventListener('change', (e) => {
    if (e.target.name === 'who') $('#f-lab').firstChild.data = ASK[e.target.value] + ' ';
  });
  mail.addEventListener('input', () => {
    fail('');
    mail.classList.remove('bad');
    mail.removeAttribute('aria-invalid');
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(mail.value.trim())) {
      fail(mail.value ? 'Check the address. It needs an @ and an ending, such as .com' : 'Add your email so we can reach you');
      mail.classList.add('bad');
      mail.setAttribute('aria-invalid', 'true');
      return mail.focus();
    }
    if (TO) {
      send.disabled = true;
      try {
        const r = await fetch(TO, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(String(r.status));
        $('#done-h').textContent = 'You’re on the list.';
        $('#done-p').textContent = 'You’ll hear from us when there’s something real to show.';
      } catch {
        return fail('That didn’t go through. Your details are still here, so try again in a moment.');
      } finally {
        send.disabled = false;
      }
    }
    f.reset();
    f.hidden = true;
    done.hidden = false;
    done.focus();
  });
  $('#again').onclick = () => {
    f.hidden = false;
    done.hidden = true;
    $('#f-name').focus();
  };
}
