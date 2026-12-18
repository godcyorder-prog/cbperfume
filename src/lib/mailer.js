// Sends email over SMTP. Without SMTP settings, development prints the email to the console
// so you can still test "forgot password"; production refuses to pretend it sent anything.
const nodemailer = require('nodemailer');
const config = require('../config');

let transport = null;
function getTransport() {
  if (!config.mail.host) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    });
  }
  return transport;
}

// Lets tests capture outgoing mail.
let outbox = null;
function captureMail(arr) {
  outbox = arr;
}

async function sendMail({ to, subject, text, html }) {
  if (outbox) {
    outbox.push({ to, subject, text, html });
    return;
  }
  const t = getTransport();
  if (!t) {
    if (config.isProd) throw new Error('Email is not configured (set SMTP_HOST).');
    console.log(`\n[mail] (no SMTP configured, printing instead)\n  To: ${to}\n  Subject: ${subject}\n\n${text}\n`);
    return;
  }
  await t.sendMail({ from: config.mail.from, to, subject, text, html });
}

module.exports = { sendMail, captureMail };
