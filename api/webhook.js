export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  console.log('Webhook received:', req.body?.event);
  return res.status(200).json({ status: 'ignored' });
}
