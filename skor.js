// Papan skor online. Butuh database Upstash Redis yang tersambung ke proyek Vercel.
const URL_DB = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmd) {
  const r = await fetch(URL_DB, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error('database error');
  return (await r.json()).result;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_DB || !TOKEN) return res.status(503).json({ error: 'database belum disambungkan' });
  try {
    if (req.method === 'POST') {
      const nama = String(req.body?.nama || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14);
      const skor = Math.round(Number(req.body?.skor));
      if (!nama || !(skor >= 0 && skor <= 100000)) return res.status(400).json({ error: 'data tidak valid' });
      await redis(['ZADD', 'balap:skor', 'GT', skor, nama]);
    } else if (req.method !== 'GET') {
      return res.status(405).json({ error: 'metode tidak didukung' });
    }
    const raw = await redis(['ZRANGE', 'balap:skor', 0, 9, 'REV', 'WITHSCORES']);
    const list = [];
    for (let i = 0; i < raw.length; i += 2) list.push({ nama: raw[i], skor: Number(raw[i + 1]) });
    res.status(200).json(list);
  } catch (e) {
    res.status(500).json({ error: 'gagal mengakses database' });
  }
};
