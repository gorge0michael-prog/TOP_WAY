import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import process from 'process';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

const app = express();
const dataFile = path.resolve('./submissions.json');
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.resolve('.')));

async function ensureDataFile() {
  try {
    await fs.access(dataFile);
  } catch {
    await fs.writeFile(dataFile, '[]', 'utf8');
  }
}

async function saveSubmission(submission) {
  await ensureDataFile();
  const raw = await fs.readFile(dataFile, 'utf8');
  const submissions = raw ? JSON.parse(raw) : [];
  submissions.push({ ...submission, savedAt: new Date().toISOString() });
  await fs.writeFile(dataFile, JSON.stringify(submissions, null, 2), 'utf8');
}

async function sendTelegramMessage(submission) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.warn('Telegram notification skipped: missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID');
    return;
  }

  const message = `New Top Way contact request:\n\nName: ${submission.name}\nEmail: ${submission.email}\nWhatsApp: ${submission.whatsapp}\nMessage: ${submission.message}`;
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Telegram send failed:', response.status, errorText);
    }
  } catch (error) {
    console.error('Telegram send error:', error);
  }
}

async function sendWhatsAppNotification(submission) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  const toNumber = process.env.WHATSAPP_TO;
  if (!token || !phoneId || !toNumber) {
    // Missing credentials or target number: skip WhatsApp notification
    return;
  }

  const message = `New Top Way contact request:\nName: ${submission.name}\nEmail: ${submission.email}\nWhatsApp: ${submission.whatsapp}\nMessage: ${submission.message}`;
  const url = `https://graph.facebook.com/v17.0/${phoneId}/messages`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toNumber,
        type: 'text',
        text: { body: message },
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error('WhatsApp send failed:', response.status, errorText);
    }
  } catch (error) {
    console.error('WhatsApp send error:', error);
  }
}

async function sendEmailNotification(submission) {
  const recipients = (process.env.EMAIL_RECIPIENTS || process.env.EMAIL_TO || '').split(',').map(item => item.trim()).filter(Boolean);
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const sender = process.env.EMAIL_FROM || smtpUser;

  if (!recipients.length || !smtpHost || !smtpPort || !smtpUser || !smtpPass || !sender) {
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const mailOptions = {
      from: sender,
      to: recipients,
      subject: `Top Way contact request from ${submission.name}`,
      text: `New Top Way contact request:\n\nName: ${submission.name}\nEmail: ${submission.email}\nWhatsApp: ${submission.whatsapp}\nMessage: ${submission.message}`,
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Email send failed:', error);
  }
}

app.post('/submit', async (req, res) => {
  try {
    const { name, email, whatsapp, message } = req.body;
    if (!name || !email || !whatsapp || !message) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const submission = {
      name: name.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim(),
      message: message.trim(),
      source: req.body.source || 'contact-page',
    };

    await saveSubmission(submission);

    try {
      await sendWhatsAppNotification(submission);
    } catch (notificationError) {
      console.error('WhatsApp notification failed:', notificationError);
    }

    try {
      await sendTelegramMessage(submission);
    } catch (notificationError) {
      console.error('Telegram notification failed:', notificationError);
    }

    try {
      await sendEmailNotification(submission);
    } catch (notificationError) {
      console.error('Email notification failed:', notificationError);
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Submit error:', error);
    return res.status(500).json({ error: 'Unable to save submission. Please try again later.' });
  }
});

app.listen(PORT, () => {
  console.log(`Top Way server running at http://localhost:${PORT}`);
});
