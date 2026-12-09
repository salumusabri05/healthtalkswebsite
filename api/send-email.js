// Vercel Serverless Function: Proxy Resend email sending server-side
// Supports single sends and auto-chunked batch broadcasts (100/call limit on Resend Batch API)

export default async function handler(req, res) {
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

    if (isBatch) {
      const items = Array.isArray(body) ? body : body.batch;
      if (items.length === 0) {
        return res.status(400).json({ message: 'Batch list is empty.' });
      }

      // Chunk in groups of 100 (Resend Batch API limit)
      const results = [];
      for (let i = 0; i < items.length; i += 100) {
        const chunk = items.slice(i, i + 100);
        const resendRes = await fetch('https://api.resend.com/emails/batch', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(chunk),
        });
        const data = await resendRes.json().catch(() => ({}));
        if (!resendRes.ok) {
          return res.status(resendRes.status).json(data);
        }
        results.push(data);
      }

      return res.status(200).json({ sent: items.length, batches: results });
    }

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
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
