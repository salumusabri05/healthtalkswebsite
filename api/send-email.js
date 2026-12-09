// Vercel Serverless Function: Proxy Resend email sending server-side (avoids browser CORS & keeps RESEND_API_KEY secret)

export default async function handler(req, res) {
  // Handle CORS preflight cleanly
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      message: 'RESEND_API_KEY haijawekwa kwenye Vercel Environment Variables.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body) {
      return res.status(400).json({ message: 'Empty request body.' });
    }

    const isBatch = Array.isArray(body) || Array.isArray(body.batch);
    const endpoint = isBatch
      ? 'https://api.resend.com/emails/batch'
      : 'https://api.resend.com/emails';
    const payload = Array.isArray(body) ? body : isBatch ? body.batch : body;

    const resendRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await resendRes.json().catch(() => ({}));
    return res.status(resendRes.status).json(data);
  } catch (err) {
    console.error('Resend proxy error:', err);
    return res.status(500).json({
      message: err?.message || 'Hitilafu ya seva wakati wa kutuma barua pepe.',
    });
  }
}
