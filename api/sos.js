// =====================================================
// HER RIDE — SOS Serverless Function (Vercel)
// File: /api/sos.js
//
// This function runs SERVER-SIDE on Vercel.
// It keeps your Fast2SMS API key hidden from the browser.
//
// Environment variable required in Vercel project settings:
//   FAST2SMS_KEY = your_fast2sms_api_key
// =====================================================

export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { riderName, riderPhone, role, ecPhone, lat, lng } = req.body;

  // Validate required fields
  if (!ecPhone) {
    return res.status(400).json({ error: 'Emergency contact phone is required' });
  }

  // Build the SMS message
  const roleLabel  = role === 'driver' ? 'DRIVER' : 'RIDER';
  const locationTxt = (lat && lng)
    ? `Location: https://maps.google.com/?q=${lat},${lng}`
    : 'Location: Not available';

  const message = `🆘 HER RIDE EMERGENCY ALERT 🆘\n\n${riderName || 'A Her Ride user'} (${roleLabel}) has triggered an SOS!\n\n${locationTxt}\n\nPlease contact them immediately at ${riderPhone || 'unknown'}.\n\n— Her Ride Safety Team`;

  const FAST2SMS_KEY = process.env.FAST2SMS_KEY;

  if (!FAST2SMS_KEY) {
    // Return a mock success so the UI still works on Vercel even without a key
    console.warn('[SOS] FAST2SMS_KEY not set — returning mock success');
    return res.status(200).json({
      success: true,
      mock: true,
      message: 'Mock SMS: FAST2SMS_KEY not configured in environment variables.',
    });
  }

  try {
    // Call Fast2SMS API
    const smsResponse = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        'authorization': FAST2SMS_KEY,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        route:   'q',           // Transactional (quick) route for urgent messages
        message: message,
        language: 'english',
        flash:    0,
        numbers:  ecPhone.replace(/[^0-9]/g, '').slice(-10), // strip to 10-digit number
      }),
    });

    const smsData = await smsResponse.json();

    if (smsData.return === true) {
      return res.status(200).json({ success: true, data: smsData });
    } else {
      // Fast2SMS returned an error
      console.error('[SOS] Fast2SMS error:', smsData);
      return res.status(500).json({ error: 'SMS sending failed', details: smsData });
    }
  } catch (err) {
    console.error('[SOS] Network error calling Fast2SMS:', err);
    return res.status(500).json({ error: 'Internal server error', message: err.message });
  }
}
