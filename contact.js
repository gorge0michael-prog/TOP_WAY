const storageKey = 'topwayContactData';
const form = document.getElementById('contactForm');
const statusMessage = document.getElementById('statusMessage');

function loadStoredContact() {
  try {
    if (localStorage.getItem(storageKey)) {
      localStorage.removeItem(storageKey);
    }

    const stored = sessionStorage.getItem(storageKey);
    if (!stored) return;
    const data = JSON.parse(stored);
    document.getElementById('name').value = data.name || '';
    document.getElementById('email').value = data.email || '';
    document.getElementById('whatsapp').value = data.whatsapp || '';
    document.getElementById('message').value = data.message || '';
  } catch (error) {
    console.warn('Failed to load stored contact data', error);
  }
}

function saveContactLocally(data) {
  sessionStorage.setItem(storageKey, JSON.stringify(data));
}

function clearStoredContact() {
  sessionStorage.removeItem(storageKey);
}

async function sendContactData(data) {
  try {
    const response = await fetch('/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || 'Failed to send request');
    }

    return true;
  } catch (error) {
    console.warn('Submission/send error:', error);
    return false;
  }
}

function getFormData() {
  return {
    name: document.getElementById('name').value.trim(),
    email: document.getElementById('email').value.trim(),
    whatsapp: document.getElementById('whatsapp').value.trim(),
    message: document.getElementById('message').value.trim(),
    source: 'contact-page'
  };
}

function isFormComplete(data) {
  return data.name && data.email && data.whatsapp && data.message;
}

let isSubmitting = false;
let hasAutoSubmitted = false;

async function submitContact(data, showAutoStatus = true) {
  if (isSubmitting) return false;
  isSubmitting = true;

  if (showAutoStatus) {
    showStatus('All fields complete. Sending automatically...', 'success');
  }

  saveContactLocally(data);
  const sent = await sendContactData(data);
  if (sent) {
    clearStoredContact();
    showStatus('Your details were saved and sent successfully. Refreshing page...', 'success');
    form.reset();
    hasAutoSubmitted = true;
    setTimeout(() => window.location.reload(), 800);
  } else {
    showStatus('Data is saved locally. If the server is unavailable, it will retry later.', 'warning');
  }

  isSubmitting = false;
  return sent;
}

function showStatus(text, status = 'success') {
  if (!statusMessage) return;
  statusMessage.textContent = text;

  const colors = {
    success: '#f5d5a1',
    warning: '#f7c873',
    error: '#ffb3b3',
  };

  statusMessage.style.color = colors[status] || colors.success;
}

async function tryResendStoredContact() {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (!stored) return;

    const data = JSON.parse(stored);
    if (!data.name || !data.email || !data.whatsapp || !data.message) return;

    const sent = await sendContactData(data);
    if (sent) {
      clearStoredContact();
      showStatus('Previously saved data was sent successfully after reconnecting.');
    }
  } catch (error) {
    console.warn('Retry send failed:', error);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = getFormData();

  if (!isFormComplete(data)) {
    showStatus('Please fill in all fields before sending.', 'error');
    return;
  }

  await submitContact(data, false);
});

function handleAutoSubmit() {
  if (hasAutoSubmitted || isSubmitting) return;
  const data = getFormData();
  if (isFormComplete(data)) {
    submitContact(data);
  }
}

['input', 'change'].forEach(eventName => {
  ['name', 'email', 'whatsapp', 'message'].forEach(fieldId => {
    const field = document.getElementById(fieldId);
    if (field) {
      field.addEventListener(eventName, handleAutoSubmit);
    }
  });
});

loadStoredContact();
tryResendStoredContact();

if (window.location.protocol === 'file:') {
  showStatus('Open this page through the local server (http://localhost:3000) so contact data can be sent to WhatsApp.', 'warning');
}
