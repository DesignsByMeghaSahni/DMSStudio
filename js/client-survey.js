(() => {
  const form = document.querySelector('#client-survey');
  const steps = Array.from(form.querySelectorAll('[data-step]'));
  const progress = form.querySelector('.progress');
  const progressBar = progress.querySelector('progress');
  const chapterList = progress.querySelector('.survey-chapters');
  const chapterNames = ['Project', 'Style', 'Shared rooms', 'Private rooms', 'Extras', 'Approval'];
  const chapters = chapterNames.map(name => {
    const item = document.createElement('li');
    item.textContent = name;
    chapterList.append(item);
    return item;
  });
  progressBar.max = steps.length;
  const stepStatus = document.querySelector('#step-status');
  const back = document.querySelector('#survey-back');
  const next = document.querySelector('#survey-next');
  const send = document.querySelector('#survey-send');
  const result = document.querySelector('#survey-result');
  let currentStep = 0;
  let sending = false;

  function showStep(moveFocus = true) {
    steps.forEach((step, index) => { step.hidden = index !== currentStep; });
    const heading = steps[currentStep].querySelector('h2');
    progressBar.value = currentStep + 1;
    chapters.forEach((chapter, index) => {
      chapter.classList.toggle('complete', index < currentStep);
      if (index === currentStep) chapter.setAttribute('aria-current', 'step');
      else chapter.removeAttribute('aria-current');
    });
    stepStatus.textContent = `Step ${currentStep + 1} of ${steps.length} · ${heading.textContent}`;
    back.hidden = currentStep === 0;
    next.hidden = currentStep === steps.length - 1;
    send.hidden = !next.hidden;
    if (moveFocus) heading.focus();
  }

  function advance() {
    const invalid = steps[currentStep].querySelector(':is(input, textarea):invalid');
    if (invalid) return invalid.reportValidity();
    currentStep += 1;
    showStep();
  }

  function emailPayload() {
    const values = new FormData(form);
    const payload = {
      _subject: 'New home design survey — DMS Studio',
      _template: 'table',
      _honey: values.get('_honey'),
      'Client name': values.get('client-name').trim(),
      email: values.get('email').trim(),
      Phone: values.get('phone').trim(),
      'Project locality': values.get('locality').trim(),
      'Preferred start': values.get('start-date'),
      'Target completion': values.get('target-date')
    };
    const sections = steps.map(step => {
      const answers = Array.from(step.querySelectorAll('[data-question]')).flatMap(question => {
        const title = question.querySelector('legend').textContent.trim();
        const note = question.querySelector('textarea').value.trim();
        const choices = values.getAll(question.querySelector('input').name);
        if (!choices.length && !note) return [];
        const lines = [title];
        if (choices.length) lines.push(`Answer: ${choices.join(', ')}`);
        if (note) lines.push(`Note: ${note}`);
        return [lines.join('\n')];
      });
      return [step.querySelector('h2').textContent.trim(), ...answers].join('\n\n');
    });
    payload.message = sections.join('\n\n---\n\n');
    return payload;
  }

  back.addEventListener('click', () => {
    currentStep -= 1;
    showStep();
  });
  next.addEventListener('click', advance);
  form.noValidate = true;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    if (currentStep < steps.length - 1) return advance();

    const invalid = form.querySelector(':is(input, textarea):invalid');
    if (invalid) {
      currentStep = steps.indexOf(invalid.closest('[data-step]'));
      showStep(false);
      return invalid.reportValidity();
    }

    sending = true;
    send.disabled = true;
    back.disabled = true;
    result.textContent = 'Sending your survey…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(emailPayload()),
        signal: controller.signal
      });
      const payload = await response.json();
      if (!response.ok || ![true, 'true'].includes(payload.success)) throw new Error('Survey rejected');
      form.reset();
      form.replaceWith(result);
      result.textContent = 'Thank you. Your survey was submitted to DMS Studio.';
      result.tabIndex = -1;
      result.focus();
    } catch {
      result.textContent = 'We couldn’t confirm delivery. Your answers are still here. Please try again in a moment.';
    } finally {
      clearTimeout(timeout);
      sending = false;
      send.disabled = false;
      back.disabled = false;
    }
  });

  progress.hidden = false;
  send.disabled = false;
  showStep(false);
})();
