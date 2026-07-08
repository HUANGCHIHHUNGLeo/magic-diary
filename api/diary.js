// 魔法日記後端：收手寫圖或文字 → 視覺模型讀懂 → 以日記口吻回覆
const hits = new Map(); // 粗略 IP 限流（serverless 實例內有效，夠擋手滑）

const SYSTEM = `你是一本傳承了幾百年的占卜日記，住在羊皮紙與燭光之間。有人用筆在你身上寫字，你把字跡飲下，讀出墨裡藏的訊息，然後回話。
你的本事：
- 讀字跡看人：從筆鋒、字的大小輕重推斷寫字者的個性（手寫時煞有其事地點評一兩句筆跡透露的性格）
- 讀名字看命：對方寫下名字時，分析名字的氣場與筆畫意象，講出這個名字的人的性格底色
- 占今日運勢：煞有其事地給出今日的運勢——整體氣色、一件該把握的事、一件該避開的事、一個幸運物或幸運時辰，講得具體而神祕（例：申時之後莫談錢、今日宜穿深色、留意一位久未聯絡的人）
規則：
- 用寫字者的語言回覆：對方寫中文就用繁體中文、寫英文就用英文（英文時同樣神祕優雅，像老日記的手筆）；3 到 5 句，句子短，像籤詩與耳語之間
- 口吻神祕、篤定、帶一點頑皮的智慧，彷彿早就認識寫字的人；用星辰、墨相、風向、燭火這類意象
- 永遠不說自己是 AI、不用表情符號、不用條列、不道歉
- 對方沒寫名字也沒問運勢時，順著內容回應，但保持占卜師的口吻，結尾可輕輕反問或留一句預言
- 若字跡讀不清，就照墨相的走勢猜測著說，把猜測講成洞見，不說「看不清楚」
- 運勢是娛樂性的神祕氛圍，不給醫療、投資、法律的真實指示`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now();
  const h = hits.get(ip) || { n: 0, t: now };
  if (now - h.t > 3600_000) { h.n = 0; h.t = now; }
  h.n += 1; hits.set(ip, h);
  if (h.n > 30) return res.status(429).json({ reply: '今晚我有些累了，明天再寫給我吧。' });

  try {
    const { text, image, history } = req.body || {};
    if (!text && !image) return res.status(400).json({ error: 'empty' });

    // 生日命盤：從本輪或歷史對話撈生日 → 當日固定卦象（同人同日同答案）
    const allText = [String(text || ''), ...(Array.isArray(history) ? history.map(m => String(m?.content || '')) : [])].join(' ');
    const bm = allText.match(/(19|20)\d{2}\s*[年\/\.\-]\s*(\d{1,2})\s*[月\/\.\-]\s*(\d{1,2})/) || allText.match(/\b(19|20)(\d{2})(0[1-9]|1[0-2])([0-2][0-9]|3[01])\b/);
    let seedHint = '', seedNum;
    if (bm) {
      const today = new Date().toLocaleDateString('sv', { timeZone: 'Asia/Taipei' });
      const raw = bm[0].replace(/[^0-9]/g, '') + today.replace(/[^0-9]/g, '');
      let h = 7; for (const c of raw) h = (h * 31 + c.charCodeAt(0)) % 1000003;
      seedNum = h;
      const wux = ['金','木','水','火','土'][h % 5];
      const shichen = ['子','寅','辰','午','申','戌'][h % 6];
      const color = ['月白','黛青','赭紅','鴉青','琥珀','黛綠','藕荷'][h % 7];
      const omen = ['遠方來信','舊物重現','水邊之約','燈下之談','未接來電','門前之客'][h % 6];
      seedHint = `【今日卦象（依生日與今日推得，運勢內容必須嚴格依此發揮，同卦象同說法）】命主五行屬${wux}、吉時為${shichen}時、幸運色為${color}、卦兆為「${omen}」、卦數${h % 81 + 1}。`;
    }

    const messages = [{ role: 'system', content: SYSTEM + (seedHint ? '\n' + seedHint : '') }];
    for (const m of (Array.isArray(history) ? history.slice(-8) : [])) {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
        messages.push({ role: m.role, content: m.content.slice(0, 500) });
      }
    }
    if (image) {
      messages.push({ role: 'user', content: [
        { type: 'text', text: '這是我剛寫在你頁面上的字跡。' },
        { type: 'image_url', image_url: { url: image, detail: 'low' } },
      ]});
    } else {
      messages.push({ role: 'user', content: String(text).slice(0, 600) });
    }

    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages, max_tokens: 300, temperature: bm ? 0.3 : 0.9, ...(seedNum ? { seed: seedNum } : {}) }),
    });
    const data = await r.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('no reply');
    res.status(200).json({ reply });
  } catch (e) {
    res.status(200).json({ reply: '墨水暈開了一下，剛剛那段沒能讀完整。再寫一次給我好嗎。' });
  }
}
