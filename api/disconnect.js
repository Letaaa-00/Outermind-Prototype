import { json, setCookie, query } from './_lib/http.js';

export default function handler(req, res) {
  const { service } = query(req);
  if (service === 'pinterest') setCookie(res, 'om_pinterest', '', 0);
  if (service === 'notion') { setCookie(res, 'om_notion', '', 0); setCookie(res, 'om_notion_ws', '', 0); }
  json(res, 200, { ok: true });
}
