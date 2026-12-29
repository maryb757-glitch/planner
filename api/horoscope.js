// L'horoscope du jour, lu dans les flux RSS publics de mon-horoscope-du-jour.com.
// Le flux donne le début du texte ; la suite se lit sur leur site (lien).
const SIGNS = ['belier', 'taureau', 'gemeaux', 'cancer', 'lion', 'vierge', 'balance', 'scorpion', 'sagittaire', 'capricorne', 'verseau', 'poissons'];
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', hellip: '…', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', ouml: 'ö', ucirc: 'û', ugrave: 'ù', uuml: 'ü', icirc: 'î', iuml: 'ï', Eacute: 'É', Agrave: 'À', oelig: 'œ', ndash: '–', mdash: '—' };
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, k) => {
  if (k[0] !== '#') return NAMED[k] ?? all;
  const n = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});
const tag = (item, name) => (item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1] || '';
const plain = s => decode(decode(s.replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/<a\b[\s\S]*?<\/a>/gi, ' ').replace(/<[^>]*>/g, ' '))
  .replace(/lire la suite.*$/i, '').replace(/\[\s*(\.\.\.|…)\s*\]/g, '…').replace(/\s+/g, ' ').trim();

export function daily(xml) {
  const items = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/g)].map(([x]) => ({
    title: plain(tag(x, 'title')), text: plain(tag(x, 'description')), link: plain(tag(x, 'link')), at: Date.parse(tag(x, 'pubDate').trim()),
  }));
  // on écarte les horoscopes de la semaine, de la saison et du mois
  const day = items.filter(i => i.text && i.at && !/semaine|hebdo|hiver|printemps|l['’]été|automne|saison|mensuel|du mois/i.test(i.title));
  const last = day.sort((a, b) => b.at - a.at)[0];
  if (!last) return null;
  return { text: last.text, at: last.at, link: /^https:\/\/www\.mon-horoscope-du-jour\.com\//.test(last.link) ? last.link : null };
}

export default async function handler(req, res) {
  const sign = String(req.query?.signe || '');
  if (req.method !== 'GET' || !SIGNS.includes(sign)) return res.status(400).json({ error: 'signe inconnu' });
  try {
    const r = await fetch(`https://www.mon-horoscope-du-jour.com/rss/rss_${sign}.php`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const bytes = await r.arrayBuffer();
    const head = (r.headers.get('content-type') || '') + new TextDecoder('latin1').decode(bytes.slice(0, 200));
    const found = daily(new TextDecoder(/iso-8859|windows-1252|latin1/i.test(head) ? 'windows-1252' : 'utf-8').decode(bytes));
    if (!found) throw new Error('pas d’horoscope du jour');
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=600');
    return res.status(200).json(found);
  } catch {
    return res.status(502).json({ error: 'horoscope indisponible' });
  }
}
