const prompt = 'Respond ONLY with JSON matching this schema: {"summary": "str", "state": "str", "nextSteps": ["str"], "blockers": []}';
fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=AQ.Ab8RN6JiZMySjV_Ftdjr8MqoC0HdFHE8pf1QKoiLGu1R87QtnA', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  })
}).then(res => res.json()).then(data => console.log(JSON.stringify(data, null, 2))).catch(console.error);
