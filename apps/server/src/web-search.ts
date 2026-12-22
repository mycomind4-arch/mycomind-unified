export type WebHit = { title: string; url: string; snippet: string; source: string; score: number };
type RawHit = Omit<WebHit, 'score'>;
type Provider = { name: string; search: (q: string, signal: AbortSignal, page?: number) => Promise<RawHit[]> };
const clean = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export function canonicalUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|msclkid$)/i.test(key)) u.searchParams.delete(key);
    u.searchParams.sort();
    return u.toString();
  } catch { return null; }
}
async function json(url: string, signal: AbortSignal): Promise<any> {
  const r = await fetch(url, { signal, headers: { 'User-Agent': 'MycoMindSearch/1.0 (local research tool)', Accept: 'application/json' } });
  if (!r.ok) throw new Error('Provider HTTP ' + r.status);
  return r.json();
}
const wikipedia: Provider = { name: 'Wikipedia', async search(q, signal) {
  const u = new URL('https://en.wikipedia.org/w/api.php');
  for (const [k,v] of Object.entries({action:'query',list:'search',srsearch:q,srlimit:'15',format:'json',origin:'*'})) u.searchParams.set(k,v);
  const data = await json(u.toString(), signal);
  return (data.query?.search ?? []).map((x: any) => ({title:x.title, url:'https://en.wikipedia.org/?curid='+x.pageid, snippet:clean(x.snippet || ''), source:'Wikipedia'}));
}};
const crossref: Provider = { name: 'Crossref', async search(q, signal) {
  const u = new URL('https://api.crossref.org/works'); u.searchParams.set('query',q); u.searchParams.set('rows','12');
  const data = await json(u.toString(),signal);
  return (data.message?.items ?? []).filter((x:any)=>x.URL && x.title?.[0]).map((x:any)=>({title:clean(x.title[0]),url:x.URL,snippet:clean([x.publisher,x.type,x.published?.['date-parts']?.[0]?.[0]].filter(Boolean).join(' · ')),source:'Crossref'}));
}};
function searx(base: string, category = 'general'): Provider {
  const u = new URL(base);
  if (!['127.0.0.1','localhost','[::1]'].includes(u.hostname) || !['http:','https:'].includes(u.protocol) || u.username || u.password) throw new Error('Search endpoint must be loopback');
  return {name:'SearXNG', async search(q, signal, page = 1) {
    const url = new URL('/search',u); url.searchParams.set('q',q); url.searchParams.set('format','json'); url.searchParams.set('categories',category); url.searchParams.set('safesearch','0'); url.searchParams.set('pageno',String(page));
    const data = await json(url.toString(),signal);
    return (data.results ?? []).map((x:any)=>({title:clean(x.title || ''),url:x.url,snippet:clean(x.content || ''),source:'SearXNG'}));
  }};
}
export function fuseWebResults(groups: readonly RawHit[][], limit = 30): WebHit[] {
  const hits = new Map<string, WebHit>();
  for (const group of groups) {
    const seen = new Set<string>();
    group.forEach((hit,i) => {
      const url = canonicalUrl(hit.url); if (!url || !hit.title || seen.has(url)) return;
      seen.add(url); const old = hits.get(url); const score = 1/(60+i+1);
      if (old) { old.score += score; if (!old.source.split(', ').includes(hit.source)) old.source += ', '+hit.source; }
      else hits.set(url,{...hit,url,score});
    });
  }
  return [...hits.values()].sort((a,b)=>b.score-a.score || a.title.localeCompare(b.title)).slice(0,limit);
}
export async function searchWeb(query: string, page = 1) {
  page = Math.max(1, Math.min(50, Math.floor(page) || 1));
  const q = query.trim().slice(0,500);
  if (!q) throw new Error('Enter a search query.');
  const providers = page === 1 ? [wikipedia, crossref] : [];
  providers.unshift(searx(process.env.MYCOMIND_SEARXNG_URL || 'http://127.0.0.1:8888'));
  const outcomes = await Promise.all(providers.map(async p => {
    try { return {name:p.name, hits:await p.search(q,AbortSignal.timeout(12000),page), error:false}; }
    catch { return {name:p.name,hits:[] as RawHit[],error:true}; }
  }));
  return { results:fuseWebResults(outcomes.map(x=>x.hits)), providers:outcomes.map(x=>({name:x.name,count:x.hits.length,status:x.error?'unavailable':'ok'})) };
}

export type MediaHit = { title: string; url: string; preview: string; source: string; duration?: string; published?: string; provider?: string; downloadUrl?: string; license?: string; licenseUrl?: string; creator?: string; creatorUrl?: string; attribution?: string };
export type MediaSearchOptions = { sites?: string[]; timeRange?: 'day'|'week'|'month'|'year'|''; duration?: 'short'|'medium'|'long'|''; sort?: 'relevance'|'date' };
function durationSeconds(value?: string): number | null {
  if (!value) return null; const parts=value.split(':').map(Number); if (!parts.length || parts.some(n=>!Number.isFinite(n))) return null; return parts.reduce((total,n)=>total*60+n,0);
}

export function mapWikimediaImageMetadata(info: any): Partial<MediaHit> {
  const metadata = info?.extmetadata || {};
  const value = (key: string) => clean(String(metadata[key]?.value || ''));
  const artistRaw = String(metadata.Artist?.value || metadata.Credit?.value || '');
  const creator = clean(artistRaw);
  const creatorHref = artistRaw.match(/href=["']([^"']+)["']/i)?.[1] || '';
  const creatorUrl = creatorHref.startsWith('//') ? 'https:' + creatorHref : creatorHref;
  const license = value('LicenseShortName') || value('UsageTerms');
  const licenseUrl = canonicalUrl(value('LicenseUrl') || '');
  const attribution = value('Attribution') || [creator, license].filter(Boolean).join(' · ');
  return {
    provider: 'Wikimedia Commons',
    downloadUrl: typeof info?.url === 'string' ? info.url : undefined,
    license: license || undefined,
    licenseUrl: licenseUrl || undefined,
    creator: creator || undefined,
    creatorUrl: canonicalUrl(creatorUrl) || undefined,
    attribution: attribution || undefined
  };
}
export async function searchMedia(query: string, kind: 'images' | 'videos', page = 1, options: MediaSearchOptions = {}) {
  page = Math.max(1, Math.min(50, Math.floor(page) || 1));
  const q = query.trim().slice(0,500);
  if (!q) throw new Error('Enter a search query.');
  const results: MediaHit[] = [];
  const sites = [...new Set((options.sites || []).map(x=>x.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/\/$/,'' )).filter(x=>/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(x)))].slice(0,12);
  const providerQuery = sites.length ? `${q} (${sites.map(site=>'site:'+site).join(' OR ')})` : q;
  const providers: {name:string;status:string;count:number}[] = [];
  const add = (title:string, raw:string, preview:string, source:string, duration?:string, published?:string, details:Partial<MediaHit> = {}) => {
    const url = canonicalUrl(raw); let thumb = canonicalUrl(preview || '');
    // SearXNG video engines commonly return a YouTube watch URL without a thumbnail.
    if (kind === 'videos' && url) {
      try { const parsed = new URL(url); const id = parsed.hostname.endsWith('youtu.be') ? parsed.pathname.slice(1).split('/')[0] : parsed.hostname.includes('youtube.com') ? (parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{6,20})/)?.[1]) : null; if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) thumb = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; } catch {}
    }
    if (!url || results.some(x=>x.url===url)) return;
    results.push({title:clean(title || url),url,preview:thumb || '',source,...(duration?{duration:clean(duration)}:{}),...(published?{published:clean(published)}:{}),...details});
  };
  try {
    const u = new URL('/search',process.env.MYCOMIND_SEARXNG_URL || 'http://127.0.0.1:8888');
    if (!['127.0.0.1','localhost','[::1]'].includes(u.hostname) || !['http:','https:'].includes(u.protocol) || u.username || u.password) throw new Error('Invalid endpoint');
    u.searchParams.set('q',providerQuery); u.searchParams.set('format','json'); u.searchParams.set('categories',kind); u.searchParams.set('safesearch','0'); u.searchParams.set('pageno',String(page));
    if (options.timeRange && ['day','week','month','year'].includes(options.timeRange)) u.searchParams.set('time_range',options.timeRange);
    if (options.sort === 'date') u.searchParams.set('sort_by_date','1');
    const data = await json(u.toString(),AbortSignal.timeout(12000));
    const before = results.length;
    for (const x of data.results ?? []) add(x.title,x.url,x.thumbnail_src || x.thumbnail || x.img_src || x.image || '', 'SearXNG', x.duration, x.publishedDate || x.published_date);
    providers.push({name:'SearXNG',status:'ok',count:results.length-before});
  } catch { providers.push({name:'SearXNG',status:'unavailable',count:0}); }
  if (page === 1) try {
    const u = new URL('https://commons.wikimedia.org/w/api.php');
    for (const [k,v] of Object.entries({action:'query',generator:'search',gsrsearch:q+' filetype:'+ (kind==='images'?'bitmap':'video'),gsrnamespace:'6',gsrlimit:'30',prop:'imageinfo',iiprop:kind==='images'?'url|mime|extmetadata':'url|mime',iiurlwidth:'400',format:'json',origin:'*'})) u.searchParams.set(k,v);
    const data = await json(u.toString(),AbortSignal.timeout(12000)); const before=results.length;
    for (const x of Object.values(data.query?.pages ?? {}) as any[]) {
      const info=x.imageinfo?.[0];
      if (info) {
        const details=kind==='images'?mapWikimediaImageMetadata(info):{};
        if (kind!=='images' || details.license) add(x.title,info.descriptionurl || info.url,info.thumburl || (kind==='images'?info.url:''),'Wikimedia Commons',undefined,undefined,details);
      }
    }
    providers.push({name:'Wikimedia Commons',status:'ok',count:results.length-before});
  } catch { providers.push({name:'Wikimedia Commons',status:'unavailable',count:0}); }
  let filtered = results;
  if (sites.length) filtered = filtered.filter(item => { try { const host=new URL(item.url).hostname.toLowerCase().replace(/^www\./,''); return sites.some(site=>host===site || host.endsWith('.'+site)); } catch { return false; } });
  if (kind === 'videos' && options.duration) filtered = filtered.filter(item => { const seconds=durationSeconds(item.duration); if (seconds===null) return true; return options.duration==='short' ? seconds<240 : options.duration==='medium' ? seconds>=240 && seconds<=1200 : seconds>1200; });
  return {results:filtered,providers,filters:{sites,timeRange:options.timeRange || '',duration:options.duration || '',sort:options.sort || 'relevance'}};
}
