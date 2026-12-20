import { deliver } from '../deliver';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const event = req.body;

  if (event && event.event === 'charge.success') {
    try {
      await deliver(event.data);
      return res.status(200).json({ status: 'success' });
    } catch (error) {
      console.error('Delivery error:', error);
      return res.status(500).json({ error: 'Delivery failed' });
    }
  }

  return res.status(200).json({ status: 'ignored' });
}
