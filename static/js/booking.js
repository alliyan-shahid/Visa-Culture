
  (function () {
    const dateInput = document.getElementById('date');
    const serviceType = document.getElementById('service_type');
    const preferredChoiceLabel = document.getElementById('preferred-choice-label');
    const preferredChoiceInput = document.getElementById('university');
    const form = serviceType?.form;

    if (form) {
      const submitButton = form.querySelector('button[type="submit"]');
      const submitLabel = submitButton.textContent;
      const status = form.querySelector('[data-booking-status]');
      let pendingRequest = null;

      function resetPending() {
        form.removeAttribute('aria-busy');
        submitButton.disabled = false;
        submitButton.textContent = submitLabel;
      }

      form.addEventListener('submit', async function (event) {
        if (pendingRequest) {
          event.preventDefault();
          return;
        }
        if (event.defaultPrevented) return;
        event.preventDefault();

        const controller = new AbortController();
        pendingRequest = controller;
        const data = new FormData(form);
        form.setAttribute('aria-busy', 'true');
        submitButton.disabled = true;
        submitButton.textContent = 'Submitting…';
        status.hidden = false;
        status.className = 'text-sm';
        status.textContent = 'Submitting…';

        // Match the production Gunicorn request timeout.
        const timeout = window.setTimeout(() => controller.abort(), 120000);
        try {
          const response = await fetch(form.action, {
            method: 'POST',
            body: data,
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          const result = await response.json();
          if (pendingRequest !== controller) return;
          if (!response.ok || result.success !== true) {
            throw new Error(result.message || 'We could not submit your request. Please try again.');
          }
          status.className = 'text-sm text-emerald-700';
          status.textContent = result.message;
        } catch (error) {
          if (pendingRequest !== controller) return;
          status.className = 'text-sm text-rose-600';
          status.textContent = error.name === 'AbortError'
            ? 'The request timed out. Your details are still here. Delivery could not be confirmed. Please check with us before retrying.'
            : error instanceof TypeError || error instanceof SyntaxError
              ? 'Delivery could not be confirmed. Your details are still here. Check your connection and check with us before retrying.'
              : error.message;
          status.focus();
        } finally {
          window.clearTimeout(timeout);
          if (pendingRequest === controller) {
            pendingRequest = null;
            resetPending();
            if (window.turnstile) window.turnstile.reset();
          }
        }
      });

      window.addEventListener('pageshow', function () {
        if (!pendingRequest) resetPending();
      });

      window.addEventListener('pagehide', function () {
        if (pendingRequest) {
          pendingRequest.abort();
          pendingRequest = null;
          status.textContent = 'Delivery could not be confirmed. Please check with us before retrying.';
          resetPending();
        }
      });
    }

    function updatePreferredChoice() {
      if (!serviceType || !preferredChoiceLabel || !preferredChoiceInput) return;
      const isTestPreparation = serviceType.value === 'test_preparation';
      preferredChoiceLabel.firstChild.textContent = isTestPreparation ? 'Preferred test ' : 'Preferred destination ';
      preferredChoiceInput.placeholder = isTestPreparation ? 'e.g. IELTS, PTE, TOEFL' : 'Any Country';
    }

    if (serviceType) {
      serviceType.addEventListener('change', updatePreferredChoice);
      updatePreferredChoice();
    }

    if (!dateInput) return;

    function openDatePicker() {
      if (typeof dateInput.showPicker === 'function') {
        try {
          dateInput.showPicker();
        } catch (_) {
          /* already open or unsupported gesture */
        }
      }
    }

    dateInput.addEventListener('click', openDatePicker);
    dateInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDatePicker();
      }
    });
  })();
