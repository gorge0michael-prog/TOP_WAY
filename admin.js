const container = document.getElementById('submissionsContainer');

async function loadSubmissions() {
  try {
    const response = await fetch('/submissions.json?cache=' + Date.now());
    if (!response.ok) {
      throw new Error('Unable to load submissions');
    }

    const submissions = await response.json();
    if (!Array.isArray(submissions) || submissions.length === 0) {
      container.innerHTML = '<p class="form-note">No saved submissions yet.</p>';
      return;
    }

    container.innerHTML = '';
    submissions.slice().reverse().forEach((item, index) => {
      const card = document.createElement('article');
      card.className = 'service-card';
      card.innerHTML = `
        <h3>${item.name || 'No Name'}</h3>
        <p><strong>Email:</strong> ${item.email || 'N/A'}</p>
        <p><strong>WhatsApp:</strong> ${item.whatsapp || 'N/A'}</p>
        <p><strong>Message:</strong> ${item.message || 'N/A'}</p>
        <p><strong>Saved At:</strong> ${item.savedAt ? new Date(item.savedAt).toLocaleString() : 'Unknown'}</p>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    container.innerHTML = `<p class="form-note">Cannot load submissions: ${error.message}</p>`;
  }
}

loadSubmissions();
