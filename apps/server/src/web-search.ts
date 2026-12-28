export type WebHit = { title: string; url: string; snippet: string; source: string; score: number };
type RawHit = Omit<WebHit, 'score'>;
type Provider = { name: string; search: (q: string, signal: AbortSignal, page?: number) => Promise<RawHit[]> };
const clean = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export function canonicalUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.hostname.toLowerCase() === 'url') return null;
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
// Public, keyless research indexes. Each provider fails independently.
const openAlex: Provider = { name:'OpenAlex', async search(q, signal) {
  const u = new URL('https://api.openalex.org/works');
  u.searchParams.set('search',q); u.searchParams.set('per-page','12');
  const data = await json(u.toString(),signal);
  return (data.results ?? []).filter((x:any)=>x.display_name && (x.doi || x.id)).map((x:any)=>({
    title:clean(x.display_name), url:x.doi || x.id,
    snippet:clean([x.publication_year,x.primary_location?.source?.display_name,x.type].filter(Boolean).join(' · ')), source:'OpenAlex'
  }));
}};
const europePmc: Provider = { name:'Europe PMC', async search(q, signal) {
  const u = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
  u.searchParams.set('query',q); u.searchParams.set('format','json'); u.searchParams.set('pageSize','12');
  const data = await json(u.toString(),signal);
  return (data.resultList?.result ?? []).filter((x:any)=>x.title && x.id && x.source).map((x:any)=>({
    title:clean(x.title), url:'https://europepmc.org/article/'+encodeURIComponent(x.source)+'/'+encodeURIComponent(x.id),
    snippet:clean([x.authorString,x.journalTitle,x.pubYear,x.doi].filter(Boolean).join(' · ')), source:'Europe PMC'
  }));
}};
const dataCite: Provider = { name:'DataCite', async search(q, signal) {
  const u = new URL('https://api.datacite.org/dois');
  u.searchParams.set('query',q); u.searchParams.set('page[size]','12');
  const data = await json(u.toString(),signal);
  return (data.data ?? []).filter((x:any)=>x.attributes?.doi && x.attributes?.titles?.[0]?.title).map((x:any)=>{
    const a=x.attributes;
    return {title:clean(a.titles[0].title),url:'https://doi.org/'+a.doi,
      snippet:clean([a.publisher,a.publicationYear,a.types?.resourceTypeGeneral].filter(Boolean).join(' · ')),source:'DataCite'};
  });
}};
const openLibrary: Provider = { name:'Open Library', async search(q, signal) {
  const u = new URL('https://openlibrary.org/search.json');
  u.searchParams.set('q',q); u.searchParams.set('limit','12');
  u.searchParams.set('fields','key,title,author_name,first_publish_year');
  const data = await json(u.toString(),signal);
  return (data.docs ?? []).filter((x:any)=>x.key && x.title).map((x:any)=>({
    title:clean(x.title),url:'https://openlibrary.org'+x.key,
    snippet:clean([x.author_name?.slice(0,3).join(', '),x.first_publish_year].filter(Boolean).join(' · ')),source:'Open Library'
  }));
}};
const libraryOfCongress: Provider = { name:'Library of Congress', async search(q, signal) {
  const u = new URL('https://www.loc.gov/search/');
  u.searchParams.set('q',q); u.searchParams.set('fo','json'); u.searchParams.set('c','12');
  const data = await json(u.toString(),signal);
  return (data.results ?? []).filter((x:any)=>x.title && x.url).map((x:any)=>({
    title:clean(x.title),url:x.url,
    snippet:clean([Array.isArray(x.description)?x.description[0]:x.description,x.date].filter(Boolean).join(' · ')),source:'Library of Congress'
  }));
}};
const pubmed: Provider = { name:'PubMed', async search(q, signal) {
  const searchUrl = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
  searchUrl.searchParams.set('db','pubmed'); searchUrl.searchParams.set('term',q);
  searchUrl.searchParams.set('retmode','json'); searchUrl.searchParams.set('retmax','12');
  const searchData = await json(searchUrl.toString(),signal);
  const ids: string[] = searchData.esearchresult?.idlist ?? [];
  if (!ids.length) return [];
  const summaryUrl = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
  summaryUrl.searchParams.set('db','pubmed'); summaryUrl.searchParams.set('id',ids.join(',')); summaryUrl.searchParams.set('retmode','json');
  const summaryData = await json(summaryUrl.toString(),signal);
  return ids.map(id=>summaryData.result?.[id]).filter((x:any)=>x?.title).map((x:any)=>({
    title:clean(x.title),url:'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(x.uid || x.id || '')+'/',
    snippet:clean([x.fulljournalname,x.pubdate,x.authors?.slice(0,3).map((a:any)=>a.name).join(', ')].filter(Boolean).join(' · ')),source:'PubMed'
  }));
}};
const nasaNtrs: Provider = { name:'NASA Technical Reports Server', async search(q, signal) {
  const u = new URL('https://ntrs.nasa.gov/api/citations/search');
  u.searchParams.set('keyword',q); u.searchParams.set('page.size','12');
  const data = await json(u.toString(),signal);
  return (data.results ?? []).filter((x:any)=>x.id && x.title).map((x:any)=>({
    title:clean(x.title),url:'https://ntrs.nasa.gov/citations/'+encodeURIComponent(String(x.id)),
    snippet:clean([x.center?.name,x.stiTypeDetails || x.stiType,x.distributionDate?.slice(0,10),x.abstract].filter(Boolean).join(' · ')),source:'NASA Technical Reports Server'
  }));
}};
const internetArchive: Provider = { name:'Internet Archive', async search(q, signal) {
  const u = new URL('https://archive.org/advancedsearch.php');
  u.searchParams.set('q',q); u.searchParams.append('fl[]','identifier'); u.searchParams.append('fl[]','title');
  u.searchParams.append('fl[]','description'); u.searchParams.append('fl[]','year'); u.searchParams.append('fl[]','mediatype');
  u.searchParams.set('rows','12'); u.searchParams.set('page','1'); u.searchParams.set('output','json');
  const data = await json(u.toString(),signal);
  return (data.response?.docs ?? []).filter((x:any)=>x.identifier && x.title).map((x:any)=>({
    title:clean(x.title),url:'https://archive.org/details/'+encodeURIComponent(x.identifier),
    snippet:clean([x.year,x.mediatype,Array.isArray(x.description)?x.description[0]:x.description].filter(Boolean).join(' · ')),source:'Internet Archive'
  }));
}};
const semanticScholar: Provider = { name:'Semantic Scholar', async search(q, signal) {
  const u = new URL('https://api.semanticscholar.org/graph/v1/paper/search');
  u.searchParams.set('query',q); u.searchParams.set('limit','12');
  u.searchParams.set('fields','title,url,year,venue,authors,externalIds');
  const data = await json(u.toString(),signal);
  return (data.data ?? []).filter((x:any)=>x.title && x.url).map((x:any)=>({
    title:clean(x.title),url:x.url,
    snippet:clean([x.authors?.slice(0,3).map((a:any)=>a.name).join(', '),x.venue,x.year].filter(Boolean).join(' · ')),source:'Semantic Scholar'
  }));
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
function queryRelevance(hit: Pick<WebHit, 'title' | 'snippet'>, query: string): number {
  const terms = [...new Set(query.toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])];
  if (!terms.length) return 0;
  const titleTerms = new Set(hit.title.toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []);
  const snippetTerms = new Set(hit.snippet.toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []);
  const weightedMatches = terms.reduce((total, term) => total + (titleTerms.has(term) ? 3 : snippetTerms.has(term) ? 1 : 0), 0);
  return weightedMatches / (terms.length * 3);
}

export function fuseWebResults(groups: readonly RawHit[][], limit = 30, query = ''): WebHit[] {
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
  return [...hits.values()]
    .map(hit => query.trim() ? { ...hit, score: hit.score * (1 + 4 * queryRelevance(hit, query)) } : hit)
    .sort((a,b)=>b.score-a.score || a.title.localeCompare(b.title))
    .slice(0,limit);
}
export async function searchWeb(query: string, page = 1) {
  page = Math.max(1, Math.min(50, Math.floor(page) || 1));
  const q = query.trim().slice(0,500);
  if (!q) throw new Error('Enter a search query.');
  const providers = page === 1 ? [wikipedia, crossref, openAlex, europePmc, pubmed, dataCite, openLibrary, internetArchive, nasaNtrs, libraryOfCongress, semanticScholar] : [];
  providers.unshift(searx(process.env.MYCOMIND_SEARXNG_URL || 'http://127.0.0.1:8888'));
  const outcomes = await Promise.all(providers.map(async p => {
    try { return {name:p.name, hits:await p.search(q,AbortSignal.timeout(12000),page), error:null as string|null}; }
    catch (error) { return {name:p.name,hits:[] as RawHit[],error:(error instanceof Error ? error.message : 'Provider request failed').slice(0,180)}; }
  }));
  return { results:fuseWebResults(outcomes.map(x=>x.hits),30,q), providers:outcomes.map(x=>({name:x.name,count:x.hits.length,status:x.error?'unavailable':x.hits.length?'ok':'no_results',...(x.error?{error:x.error}:{})})) };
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
    // Some Google-backed SearXNG engines leak an opaque redirect wrapper
    // instead of the destination URL. Never present that wrapper as a video.
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.hostname === 'url' || (parsed.hostname === 'www.google.com' && parsed.pathname === '/url' && !/^https?:\/\//i.test(parsed.searchParams.get('q') || parsed.searchParams.get('url') || ''))) return;
      } catch { return; }
    }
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
