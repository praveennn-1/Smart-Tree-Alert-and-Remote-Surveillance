import app from '../server/src/index.js';

export default function handler(req, res) {
  const parsed = new URL(req.url || '/', 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__kkh_path');
  if (rewrittenPath) {
    parsed.searchParams.delete('__kkh_path');
    const qs = parsed.searchParams.toString();
    req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
  }
  return app(req, res);
}
