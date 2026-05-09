export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { bizType, deals, platforms, plan } = req.body || {};

    if (!bizType) {
      return res.status(400).json({ error: "Missing business type" });
    }

    if (!Array.isArray(platforms) || platforms.length === 0) {
      return res.status(400).json({ error: "Missing platforms" });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    const model = process.env.OPENROUTER_MODEL || "openai/gpt-4.1-mini";

    if (!apiKey) {
      return res.status(500).json({ error: "Missing OpenRouter API key" });
    }

    const prompt = `
Generate a 30-day social media calendar for a ${bizType}.
Platforms: ${platforms.join(", ")}.
Plan: ${plan || "free"}.
Specials/deals: ${deals || "none"}.

Return JSON only in this format:
{
  "posts": [
    {
      "day": 1,
      "dayLabel": "Mo",
      "platform": "Instagram",
      "caption": "text",
      "tags": "#tag #tag",
      "bestTime": "7:00 PM Tuesday",
      "promoIdea": "text",
      "imageIdea": "text"
    }
  ]
}
`;

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.SITE_URL || "http://localhost:3000",
          "X-Title": process.env.APP_NAME || "LocalDrop",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: "You generate clean JSON only." },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
        }),
      },
    );

    if (!response.ok) {
      const text = await response.text();
      return res
        .status(500)
        .json({ error: "OpenRouter request failed", detail: text });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "{}";

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      return res
        .status(500)
        .json({ error: "Model did not return valid JSON", raw: content });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
