// Vercel: lets the page show "Backend: connected".
module.exports = (req, res) => res.status(200).json({ ok: true, time: new Date().toISOString() });
