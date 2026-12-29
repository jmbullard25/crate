// The one thing a hosted copy of Crate asks a server for. Apple redirects these searches to its Music app when an
// iPhone's browser asks, so this asks instead. Same requests and answers as /api/apple-music in server/crate_server.py;
// it needs no password because it only passes on public search results. Nothing about the collection is stored.
const APPLE = 'https://itunes.apple.com';

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const album = params.get('album'), term = (params.get('term') ?? '').trim();
  let url;
  if (album) {
    if (!/^[0-9]{1,15}$/.test(album)) return reply(400, { error: 'album must be a number' });
    url = `${APPLE}/lookup?${new URLSearchParams({ id: album, entity: 'song', limit: '200' })}`;
  } else {
    if (!term || term.length > 300) return reply(400, { error: 'term is missing or too long' });
    url = `${APPLE}/search?${new URLSearchParams({ term, media: 'music', entity: 'album', limit: '25' })}`;
  }
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'CrateApp/1.0' }, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    if (res.status === 403 || res.status === 429) return reply(503, { error: 'Apple Music is busy.' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { results } = await res.json();
    if (!Array.isArray(results)) throw new Error('unexpected answer');
    // Kept at the edge for a day: Apple allows only about 20 searches a minute, shared by everyone using this copy.
    return reply(200, { results }, 'public, max-age=0, s-maxage=86400');
  } catch {
    return reply(502, { error: "Couldn't reach Apple Music." });
  }
}

const reply = (status, body, cache = 'no-store') => Response.json(body, { status, headers: { 'Cache-Control': cache } });
