// api/sos.js — Vercel Serverless Function
// Receives SOS data from the browser and sends a real SMS via Fast2SMS.
//
// SETUP:
//   1. Go to https://www.fast2sms.com and create a free account
//   2. Go to Dev API → copy your API key
//   3. In your Vercel project dashboard → Settings → Environment Variables
//      Add:  FAST2SMS_API_KEY = <your key>
//   4. Deploy to Vercel — this file lives at /api/sos.js in your project root
//
// The browser calls:  POST /api/sos
// Body JSON:  { riderName, riderPhone, role, ecPhone, lat, lng }

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { riderName, riderPhone, role, ecPhone, lat, lng } = req.body;

  // Basic validation
  if (!ecPhone || !riderName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Sanitise phone — Fast2SMS expects 10-digit Indian number, no country code
  const phone = ecPhone.replace(/\D/g, '').replace(/^91/, '').slice(-10);
  if (phone.length !== 10) {
    return res.status(400).json({ error: 'Invalid phone number format' });
  }

  // Build the SMS message
  const mapsLink = (lat && lng)
    ? `maps.google.com/?q=${parseFloat(lat).toFixed(5)},${parseFloat(lng).toFixed(5)}`
    : 'location unavailable';

  const message =
    `🆘 HER RIDE SOS ALERT\n` +
    `${riderName} (${role || 'user'}) needs help!\n` +
    `Phone: ${riderPhone || 'unknown'}\n` +
    `Location: ${mapsLink}\n` +
    `Please call them immediately or contact police: 100`;

  // Call Fast2SMS DLT-free Quick SMS endpoint
  try {
    const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        'authorization': process.env.FAST2SMS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',           // quick/transactional route
        message: message,
        language: 'english',
        flash: 0,
        numbers: phone,
      }),
    });

    const data = await response.json();

    if (data.return === true) {
      return res.status(200).json({ ok: true, messageId: data.request_id });
    } else {
      console.error('[Fast2SMS] Error response:', data);
      return res.status(500).json({ error: data.message || 'SMS send failed' });
    }
  } catch (err) {
    console.error('[Fast2SMS] Fetch error:', err);
    return res.status(500).json({ error: 'SMS service unavailable' });
  }
}
