const express = require('express');
const router  = express.Router();

router.post('/', async (req, res) => {
  const { messages, profile, studentId } = req.body;

  if (!messages || !messages.length) {
    return res.status(400).json({ error: 'No messages provided.' });
  }

  // Build system prompt with student profile
  const today = new Date().toISOString().split('T')[0];

  const interests = Object.entries(profile?.interests || {})
    .sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([k, v]) => `${k}(${v}x)`).join(', ') || 'none yet';

  const events = (profile?.events || []).slice(0, 6)
    .map(e => `${e.name}(${e.cat})`).join(', ') || 'none';

  const deadlines = (profile?.deadlines || [])
    .filter(d => new Date(d.date) >= new Date(today)).slice(0, 5)
    .map(d => {
      const days = Math.ceil((new Date(d.date) - new Date(today)) / 86400000);
      return `${d.title}(due in ${days} days, ${d.priority})`;
    }).join('; ') || 'none';

  const grades = (profile?.grades || []).slice(0, 6)
    .map(g => `${g.subject}:${Math.round(g.marks / g.total * 100)}%`).join(', ') || 'none';

  const systemPrompt = `You are a Smart Campus AI Assistant with full knowledge of this student.

STUDENT PROFILE:
- Interests: ${interests}
- Events attended: ${events}
- Upcoming deadlines: ${deadlines}
- Grades: ${grades}

CAMPUS LOCATIONS:
- Library: Building A, Ground floor — 8am–10pm
- Health Center: Building C, First floor — 9am–5pm
- Student Union: Building B, Ground floor — 9am–8pm
- Sports Complex: North campus — 6am–9pm
- Canteen: Building A, Ground floor — 7:30am–7pm
- Admin Office: Main block Room 101 — 9am–4pm

Be warm, concise and personalised. Use the student's actual data in every reply. Keep answers to 2–4 sentences or a short bullet list.`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': 'Bearer ' + process.env.OPENAI_API_KEY
      },
      body: JSON.stringify({
        model:      'gpt-4o-mini',
        max_tokens: 1024,
        messages:   [{ role: 'system', content: systemPrompt }, ...messages]
      })
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const code = data.error?.code || '';
      let msg = data.error?.message || 'OpenAI API error.';
      if (code === 'invalid_api_key')        msg = 'Invalid OpenAI API key. Check your .env file.';
      if (code === 'insufficient_quota')     msg = 'OpenAI credits exhausted. Add credits at platform.openai.com/billing.';
      if (code === 'rate_limit_exceeded')    msg = 'Rate limit reached. Wait a moment and try again.';
      return res.status(response.status).json({ error: msg });
    }

    const reply = data.choices?.[0]?.message?.content || 'Sorry, empty response.';
    res.json({ reply });

  } catch (err) {
    console.error('OpenAI fetch error:', err.message);
    res.status(500).json({ error: 'Server could not reach OpenAI. Check your internet and API key.' });
  }
});

module.exports = router;