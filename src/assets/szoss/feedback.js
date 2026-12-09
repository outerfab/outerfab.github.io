(() => {
  'use strict';
  const form = document.querySelector('#szoss-feedback');
  if (!form) return;
  const absent = document.querySelector('#fb-absent');
  const attendee = document.querySelector('#fb-attendee');

  // Show the "what stopped you" question only to people who didn't come,
  // and the questions about the day only to people who did.
  function setSection(section, on) {
    section.hidden = !on;
    section.querySelectorAll('input,textarea').forEach(el => { el.disabled = !on; });
  }
  function syncAttendance() {
    const choice = form.querySelector('input[name="attended"]:checked');
    setSection(absent, !!choice && choice.value === 'No');
    setSection(attendee, !choice || choice.value === 'Yes');
    syncOthers();
  }
  // An "Other" text box is only active while its "Other" option is ticked.
  function syncOthers() {
    form.querySelectorAll('input[data-other]').forEach(box => {
      const text = document.getElementById(box.dataset.other);
      const on = box.checked && !box.disabled;
      text.disabled = !on;
      text.closest('.fb-other').hidden = !on;
    });
  }
  form.addEventListener('change', event => {
    if (event.target.name === 'attended') syncAttendance(); else syncOthers();
  });
  syncAttendance();

  if (!form.getAttribute('action')) return;
  const status = document.querySelector('#feedback-status');
  const button = form.querySelector('button[type="submit"]');
  const idle = button.textContent;
  let sending = false;
  let reference = '';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get('_gotcha')) return;
    sending = true;
    reference ||= 'SZOSS-FB-' + crypto.randomUUID();
    button.disabled = true;
    button.textContent = 'Sending… / 正在提交……';
    status.textContent = '';
    const payload = {};
    for (const key of new Set(data.keys())) {
      if (key.startsWith('_')) continue;
      const values = data.getAll(key).map(v => String(v).trim()).filter(Boolean);
      if (values.length) payload[key] = values.join('; ');
    }
    payload.feedback_reference = reference;
    payload.submitted_at = new Date().toISOString();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        body: JSON.stringify(payload), signal: controller.signal, redirect: 'error'
      });
      if (!response.ok) throw new Error('Submission not accepted');
      const accepted = await response.json();
      if (accepted.feedback_reference !== reference) throw new Error('Unverified submission response');
      form.hidden = true;
      const title = document.createElement('h2'); title.textContent = 'Thank you / 谢谢你的反馈';
      const message = document.createElement('p'); message.textContent = 'We have your answers and will use them to plan the next SZOSS.';
      const chinese = document.createElement('p'); chinese.lang = 'zh-Hans'; chinese.textContent = '我们已收到你的回答，并会据此筹备下一次 SZOSS。';
      const back = document.createElement('p'); const link = document.createElement('a');
      link.href = '/news/szoss-2026-recap/'; link.textContent = 'Watch the talks / 观看演讲视频'; back.append(link);
      status.replaceChildren(title, message, chinese, back); status.focus();
    } catch {
      status.textContent = 'We could not confirm that your feedback was sent. Your answers are still here, so please try again. / 暂时无法确认反馈是否提交成功。你填写的内容仍保留在此，请重试。';
      status.focus();
      button.disabled = false; button.textContent = idle;
    } finally { clearTimeout(timeout); sending = false; }
  });
})();
