import { createHash } from 'node:crypto';

export type MediaAdapterKind = 'site' | 'direct-http' | 'generic';

export interface MediaSourceAdapter {
  id: string;
  label: string;
  kind: MediaAdapterKind;
  domains: readonly string[];
}

export interface CrawledMediaLink {
  id: string;
  rawUrl: string;
  url: string;
  host: string;
  adapterId: string;
  adapterLabel: string;
  adapterKind: MediaAdapterKind;
  mediaKind: 'direct-media' | 'webpage';
}

export interface CrawlMediaOptions {
  maxLinks?: number;
  baseUrl?: string;
}

export interface CrawlMediaResult {
  links: CrawledMediaLink[];
  totalFound: number;
  duplicatesRemoved: number;
  rejected: number;
  truncated: boolean;
}

const siteAdapters: MediaSourceAdapter[] = [
  { id: 'youtube', label: 'YouTube extractor', kind: 'site', domains: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] },
  { id: 'vimeo', label: 'Vimeo extractor', kind: 'site', domains: ['vimeo.com'] },
  { id: 'dailymotion', label: 'Dailymotion extractor', kind: 'site', domains: ['dailymotion.com', 'dai.ly'] },
  { id: 'archive-org', label: 'Internet Archive extractor', kind: 'site', domains: ['archive.org'] },
  { id: 'tiktok', label: 'TikTok extractor', kind: 'site', domains: ['tiktok.com'] },
  { id: 'instagram', label: 'Instagram extractor', kind: 'site', domains: ['instagram.com'] },
  { id: 'facebook', label: 'Facebook extractor', kind: 'site', domains: ['facebook.com', 'fb.watch'] },
  { id: 'x-twitter', label: 'X / Twitter extractor', kind: 'site', domains: ['x.com', 'twitter.com', 't.co'] },
  { id: 'reddit', label: 'Reddit extractor', kind: 'site', domains: ['reddit.com', 'redd.it'] },
  { id: 'twitch', label: 'Twitch extractor', kind: 'site', domains: ['twitch.tv', 'clips.twitch.tv'] },
  { id: 'soundcloud', label: 'SoundCloud extractor', kind: 'site', domains: ['soundcloud.com'] },
  { id: 'bilibili', label: 'Bilibili extractor', kind: 'site', domains: ['bilibili.com', 'b23.tv'] },
  { id: 'rumble', label: 'Rumble extractor', kind: 'site', domains: ['rumble.com'] },
  { id: 'streamable', label: 'Streamable extractor', kind: 'site', domains: ['streamable.com'] },
];

const directExtensions = new Set([
  '.mp4', '.m4v', '.mov', '.webm', '.mkv', '.avi', '.ogv',
  '.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg', '.opus',
  '.zip', '.7z', '.rar', '.pdf',
]);
const trackingParameters = /^(utm_.+|fbclid|gclid|mc_cid|mc_eid|igshid)$/i;

function decodeMarkup(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x2f;/gi, '/')
    .replace(/&#47;/g, '/')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&');
}

export function registerMediaSourceAdapter(adapter: MediaSourceAdapter): void {
  if (!adapter.id.trim() || !adapter.domains.length) throw new Error('A source adapter requires an ID and at least one domain.');
  const normalized: MediaSourceAdapter = {
    ...adapter,
    id: adapter.id.trim().toLowerCase(),
    domains: adapter.domains.map(domain => domain.trim().toLowerCase().replace(/^\.+|\.+$/g, '')).filter(Boolean),
  };
  if (siteAdapters.some(existing => existing.id === normalized.id)) {
    const index = siteAdapters.findIndex(existing => existing.id === normalized.id);
    siteAdapters[index] = normalized;
  } else {
    siteAdapters.push(normalized);
  }
}

export function canonicalizeMediaUrl(raw: string): string {
  const candidate = decodeMarkup(raw.trim()).replace(/^<|>$/g, '').replace(/[),.;!?}\]]+$/g, '');
  const url = new URL(candidate);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only HTTP and HTTPS links can be crawled.');
  }
  if (url.username || url.password) {
    throw new Error('Links containing embedded credentials are not supported.');
  }
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (trackingParameters.test(key)) url.searchParams.delete(key);
  }
  return url.toString();
}

/**
 * Extract the same broad link classes JDownloader's HTMLParser.getHttpLinks handles:
 * absolute URLs in text plus href/src/data attributes, resolving relative values when
 * a base URL is provided. The output is still syntax-only; the caller must validate
 * DNS and redirects before making any network request.
 */
export function extractMediaUrls(input: string, baseUrl?: string, preserveDuplicates = false): string[] {
  const source = decodeMarkup(input).replace(/\\u002f/gi, '/');
  const candidates: string[] = [];
  const absolute = source.match(/(?:https?|ftp|file):\/\/[^\s<>"'\x60]+/gi) || [];
  candidates.push(...absolute);

  const attribute = /(?:href|src|data-src|data-url|data-href)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
  for (const match of source.matchAll(attribute)) {
    const value = match[1] || match[2] || match[3];
    if (!value) continue;
    candidates.push(value);
  }

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const candidate = decodeMarkup(item.trim()).replace(/^<|>$/g, '').replace(/[),.;!?}\]]+$/g, '');
    if (!candidate) continue;
    let resolved = candidate;
    if (!/^(?:https?|ftp|file):\/\//i.test(candidate) && baseUrl) {
      try { resolved = new URL(candidate, baseUrl).toString(); } catch { continue; }
    }
    if (!/^(?:https?|ftp|file):\/\//i.test(resolved)) continue;
    if (preserveDuplicates || !seen.has(resolved)) {
      seen.add(resolved);
      unique.push(resolved);
    }
  }

  if (!unique.length) {
    const single = input.trim();
    return single ? [single] : [];
  }
  return unique;
}

function matchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

function selectAdapter(url: URL): MediaSourceAdapter {
  const known = siteAdapters.find(adapter =>
    adapter.domains.some(domain => matchesDomain(url.hostname.toLowerCase(), domain))
  );
  if (known) return known;
  const extension = url.pathname.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase();
  if (extension && directExtensions.has(extension)) {
    return { id: 'direct-http', label: 'Direct HTTP', kind: 'direct-http', domains: [] };
  }
  return { id: 'yt-dlp-generic', label: 'yt-dlp generic extractor', kind: 'generic', domains: [] };
}

export function crawlMediaLinks(input: string, options: CrawlMediaOptions = {}): CrawlMediaResult {
  // Keep repeated candidates here so canonical URL deduplication is counted and reported to the UI.
  const rawLinks = extractMediaUrls(input, options.baseUrl, true);
  const maxLinks = Math.max(1, Math.min(100, Math.floor(options.maxLinks ?? 25)));
  const seen = new Set<string>();
  const links: CrawledMediaLink[] = [];
  let rejected = 0;
  let duplicatesRemoved = 0;

  for (const rawUrl of rawLinks) {
    let canonicalUrl: string;
    try {
      canonicalUrl = canonicalizeMediaUrl(rawUrl);
    } catch {
      rejected++;
      continue;
    }
    if (seen.has(canonicalUrl)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(canonicalUrl);
    if (links.length >= maxLinks) continue;

    const parsed = new URL(canonicalUrl);
    const adapter = selectAdapter(parsed);
    const extension = parsed.pathname.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase();
    const mediaKind = extension && directExtensions.has(extension) ? 'direct-media' : 'webpage';
    const id = createHash('sha256').update(canonicalUrl).digest('hex').slice(0, 20);
    links.push({
      id,
      rawUrl,
      url: canonicalUrl,
      host: parsed.hostname,
      adapterId: adapter.id,
      adapterLabel: adapter.label,
      adapterKind: adapter.kind,
      mediaKind,
    });
  }

  return {
    links,
    totalFound: rawLinks.length,
    duplicatesRemoved,
    rejected,
    truncated: seen.size > maxLinks,
  };
}

export const mediaSourceAdapters: readonly MediaSourceAdapter[] = siteAdapters;
