const express = require('express');
const { fetchLead } = require('../services/graphApi');
const { broadcast } = require('../services/websocket');
const router = express.Router();
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) return res.send(challenge);
  res.sendStatus(403);
});
router.post('/', (req, res) => {
  const body = req.body;
  if (body.object !== 'page') return res.sendStatus(404);
  res.send('EVENT_RECEIVED');
  (async () => {
    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'leadgen') continue;
        const leadgenId = change.value.leadgen_id;
        try {
          const lead = await fetchLead(leadgenId);
          broadcast({ type: 'NEW_LEAD', lead });
        } catch (e) {}
      }
    }
  })();
});
module.exports = router;
