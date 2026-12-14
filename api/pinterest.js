import { json, cookies, query } from './_lib/http.js';
import { parsePinterestTarget, fetchPublic, listBoards, listBoardPins } from './_lib/pinterest.js';

// GET ?url=<profile or board link>        public pins, no account needed
// GET ?boards=1                           boards of the connected account (OAuth)
// GET ?board_id=<id>                      pins on one board of the connected account
export default async function handler(req, res) {
  const q = query(req);
  const token = cookies(req).om_pinterest;
  try {
    if (q.boards) {
      if (!token) return json(res, 401, { error: 'Connect Pinterest first.' });
      return json(res, 200, { mode: 'account', boards: await listBoards(token) });
    }
    if (q.board_id) {
      if (!token) return json(res, 401, { error: 'Connect Pinterest first.' });
      return json(res, 200, { mode: 'account', pins: await listBoardPins(token, q.board_id) });
    }
    const target = parsePinterestTarget(q.url);
    if (!target) return json(res, 400, { error: 'Paste a Pinterest profile or board link, like pinterest.com/yourname or pinterest.com/yourname/board-name.' });
    res.setHeader('Cache-Control', 's-maxage=300');
    const data = await fetchPublic(target);
    return json(res, 200, data);
  } catch (err) {
    return json(res, err.status || 500, { error: err.message || 'Pinterest could not be reached.' });
  }
}
