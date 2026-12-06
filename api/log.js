// Vercel: serverless functions cannot write files, so the timeline stays in the browser here.
module.exports = (req, res) => res.status(200).json({ ok: true, saved: false });
