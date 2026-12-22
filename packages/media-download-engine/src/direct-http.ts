import { createHash } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

export interface DirectHttpProbe {
  url: string;
  filename: string;
  contentType: string;
  contentLength: number | null;
  supportsRanges: boolean;
  etag: string | null;
  lastModified: string | null;
  status: number;
}

export interface ByteRange {
  index: number;
  start: number;
  end: number;
  length: number;
}

export interface DirectHttpDownloadOptions {
  url: string;
  directory: string;
  partialDirectory: string;
  signal?: AbortSignal;
  validateUrl: (url: string) => Promise<URL>;
  onProgress?: (downloaded: number, total: number | null) => void;
  maxChunks?: number;
  minChunkBytes?: number;
  retries?: number;
  maxBytes?: number;
}

export interface DirectHttpDownloadResult {
  path: string;
  filename: string;
  bytes: number;
  contentType: string;
  resumed: boolean;
  chunks: number;
}

interface PersistedState {
  url: string;
  outputPath: string;
  filename: string;
  total: number;
  validator: string | null;
  ranges: ByteRange[];
  completed: number[];
}

export function parseContentRange(value: string | null): { start: number; end: number; total: number | null } | null {
  if (!value) return null;
  const match = value.trim().match(/^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i);
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = match[3] === '*' ? null : Number(match[3]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return null;
  if (total !== null && (!Number.isSafeInteger(total) || total <= end)) return null;
  return { start, end, total };
}

export function parseContentDispositionFilename(value: string | null): string | null {
  if (!value) return null;
  const extended = value.match(/(?:^|;)\s*filename\*\s*=\s*(?:UTF-8''|utf-8'[^']*')?([^;]+)/i);
  if (extended?.[1]) {
    const raw = extended[1].trim().replace(/^["']|["']$/g, '');
    try {
      const decoded = decodeURIComponent(raw);
      if (decoded.trim()) return decoded;
    } catch {
      // Fall through to the regular filename parameter.
    }
  }
  const quoted = value.match(/(?:^|;)\s*filename\s*=\s*"((?:\\.|[^"])*)"/i);
  const plain = value.match(/(?:^|;)\s*filename\s*=\s*([^;]+)/i);
  const raw = quoted?.[1]?.replace(/\\(["\\])/g, '$1') ?? plain?.[1]?.trim();
  return raw ? raw.replace(/^["']|["']$/g, '') : null;
}

export function safeDownloadFilename(input: string, fallback = 'download.bin'): string {
  const leaf = basename(input.trim().replace(/\\/g, '/'));
  const cleaned = leaf
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/[. ]+$/g, '')
    .slice(0, 180);
  return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : fallback;
}

export function looksLikeDownloadableContent(contentType: string, disposition: string | null, url: string): boolean {
  const type = contentType.split(';', 1)[0].trim().toLowerCase();
  if (/attachment/i.test(disposition || '')) return true;
  if (type.startsWith('video/') || type.startsWith('audio/') || type.startsWith('image/')) return true;
  if (type === 'application/octet-stream' || type === 'binary/octet-stream') return true;
  if (type === 'application/vnd.apple.mpegurl' || type === 'application/x-mpegurl' || type === 'application/dash+xml') return true;
  if (type === 'text/html' || type === 'application/json' || type.startsWith('text/')) return false;
  return /\.(?:mp4|m4v|mov|webm|mkv|avi|ogv|mp3|m4a|aac|wav|flac|ogg|opus|m3u8|mpd|zip|7z|rar|pdf)(?:$|\?)/i.test(url);
}

export function planByteRanges(totalBytes: number, supportsRanges: boolean, maxChunks = 4, minChunkBytes = 2 * 1024 * 1024): ByteRange[] {
  if (!supportsRanges || !Number.isSafeInteger(totalBytes) || totalBytes <= 0) return [];
  const safeMax = Math.max(1, Math.min(8, Math.floor(maxChunks)));
  const safeMin = Math.max(256 * 1024, Math.floor(minChunkBytes));
  const count = Math.min(safeMax, Math.max(1, Math.floor(totalBytes / safeMin)));
  if (count <= 1) return [{ index: 0, start: 0, end: totalBytes - 1, length: totalBytes }];
  const base = Math.floor(totalBytes / count);
  const ranges: ByteRange[] = [];
  for (let index = 0; index < count; index++) {
    const start = index * base;
    const end = index === count - 1 ? totalBytes - 1 : start + base - 1;
    ranges.push({ index, start, end, length: end - start + 1 });
  }
  return ranges;
}

export function isValidRangeResponse(status: number, contentRange: string | null, requested: ByteRange): boolean {
  const parsed = parseContentRange(contentRange);
  return status === 206 && !!parsed && parsed.start === requested.start && parsed.end === requested.end;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error('Download cancelled.'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error('Download cancelled.'));
    }, { once: true });
  });
}

async function safeFetch(
  rawUrl: string,
  method: 'HEAD' | 'GET',
  headers: Record<string, string>,
  validateUrl: (url: string) => Promise<URL>,
  signal?: AbortSignal,
): Promise<{ response: Response; url: URL }> {
  let current = await validateUrl(rawUrl);
  for (let redirects = 0; redirects <= 6; redirects++) {
    const response = await fetch(current, {
      method,
      headers,
      redirect: 'manual',
      signal,
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, url: current };
    const location = response.headers.get('location');
    await response.body?.cancel().catch(() => {});
    if (!location) throw new Error('The source returned a redirect without a destination.');
    if (redirects === 6) throw new Error('Too many redirects while resolving the media source.');
    current = await validateUrl(new URL(location, current).toString());
  }
  throw new Error('Could not resolve the media source.');
}

export async function probeDirectHttp(
  rawUrl: string,
  validateUrl: (url: string) => Promise<URL>,
  signal?: AbortSignal,
): Promise<DirectHttpProbe> {
  const headers = { 'accept-encoding': 'identity', 'user-agent': 'Mozilla/5.0 MycoMind Media Downloader' };
  let result = await safeFetch(rawUrl, 'HEAD', headers, validateUrl, signal);
  let response = result.response;
  let requestedRange = false;

  if ([405, 501, 403, 400].includes(response.status) || response.status >= 500) {
    await response.body?.cancel().catch(() => {});
    result = await safeFetch(rawUrl, 'GET', { ...headers, range: 'bytes=0-0' }, validateUrl, signal);
    response = result.response;
    requestedRange = true;
  } else {
    const advertised = response.headers.get('accept-ranges')?.toLowerCase().includes('bytes') || false;
    const reportedLength = Number(response.headers.get('content-length'));
    if (!advertised && Number.isSafeInteger(reportedLength) && reportedLength > 1) {
      await response.body?.cancel().catch(() => {});
      result = await safeFetch(rawUrl, 'GET', { ...headers, range: 'bytes=0-0' }, validateUrl, signal);
      response = result.response;
      requestedRange = true;
    }
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const disposition = response.headers.get('content-disposition');
  let total = Number(response.headers.get('content-length'));
  if (!Number.isSafeInteger(total) || total < 0) total = -1;
  let supportsRanges = /\bbytes\b/i.test(response.headers.get('accept-ranges') || '');
  const contentRange = parseContentRange(response.headers.get('content-range'));
  if (contentRange?.total !== null && contentRange?.total !== undefined) total = contentRange.total;

  if (requestedRange && response.status === 206 && contentRange?.start === 0 && contentRange.end === 0) {
    supportsRanges = true;
  } else if (requestedRange) {
    supportsRanges = false;
  }
  const filename = safeDownloadFilename(
    parseContentDispositionFilename(disposition) || decodeURIComponent(new URL(result.url).pathname.split('/').pop() || 'download.bin'),
  );

  if (!response.ok && response.status !== 206) {
    await response.body?.cancel().catch(() => {});
    throw new Error('The source returned HTTP ' + response.status + '.');
  }
  if (!looksLikeDownloadableContent(contentType, disposition, result.url.toString())) {
    await response.body?.cancel().catch(() => {});
    throw new Error('The URL resolves to a webpage or unsupported response, not a direct downloadable file. Use the site extractor instead.');
  }
  await response.body?.cancel().catch(() => {});

  return {
    url: result.url.toString(),
    filename,
    contentType,
    contentLength: total >= 0 ? total : null,
    supportsRanges,
    etag: response.headers.get('etag'),
    lastModified: response.headers.get('last-modified'),
    status: response.status,
  };
}

async function writeResponseAt(
  response: Response,
  filePath: string,
  position: number | null,
  expectedBytes: number | null,
  onBytes: (written: number) => void,
  maxBytes = Number.MAX_SAFE_INTEGER,
): Promise<number> {
  if (!response.ok || !response.body) throw new Error('The download source returned an empty or unsuccessful response.');
  const handle = await open(filePath, position === null ? 'w' : 'r+');
  let cursor = position ?? 0;
  let written = 0;
  try {
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      let offset = 0;
      while (offset < value.byteLength) {
        const result = await handle.write(value, offset, value.byteLength - offset, cursor);
        if (!result.bytesWritten) throw new Error('Could not write downloaded bytes to disk.');
        cursor += result.bytesWritten;
        offset += result.bytesWritten;
        written += result.bytesWritten;
        if (cursor > maxBytes) throw new Error('The download exceeded MycoMind’s configured size limit.');
      }
      onBytes(written);
    }
    if (expectedBytes !== null && written !== expectedBytes) {
      throw new Error('The server ended the response before the requested byte range was complete.');
    }
    return written;
  } finally {
    await handle.close();
  }
}

async function persistState(path: string, state: PersistedState): Promise<void> {
  const temporary = path + '.tmp';
  await writeFile(temporary, JSON.stringify(state), 'utf8');
  await rename(temporary, path);
}

export async function downloadDirectHttpFile(options: DirectHttpDownloadOptions): Promise<DirectHttpDownloadResult> {
  const probe = await probeDirectHttp(options.url, options.validateUrl, options.signal);
  if (probe.contentLength === 0) throw new Error('The source file is empty.');
  if (probe.contentLength !== null && probe.contentLength > (options.maxBytes ?? Number.MAX_SAFE_INTEGER)) {
    throw new Error('The source exceeds MycoMind’s configured download size limit.');
  }
  const key = createHash('sha256').update(probe.url).digest('hex');
  await mkdir(options.directory, { recursive: true });
  await mkdir(options.partialDirectory, { recursive: true });

  const partialPath = join(options.partialDirectory, key + '.part');
  const statePath = join(options.partialDirectory, key + '.json');
  const validator = probe.etag || probe.lastModified;
  let resumed = false;
  const ranges = planByteRanges(
    probe.contentLength || 0,
    probe.supportsRanges && !!probe.contentLength,
    options.maxChunks ?? 4,
    options.minChunkBytes ?? 2 * 1024 * 1024,
  );

  if (ranges.length > 1 && probe.contentLength) {
    let state: PersistedState | null = null;
    try {
      state = JSON.parse(await readFile(statePath, 'utf8')) as PersistedState;
    } catch {
      state = null;
    }
    if (!state || state.url !== probe.url || state.total !== probe.contentLength || state.validator !== validator || JSON.stringify(state.ranges) !== JSON.stringify(ranges)) {
      await rm(partialPath, { force: true });
      state = {
        url: probe.url, outputPath: '', filename: probe.filename, total: probe.contentLength,
        validator, ranges, completed: [],
      };
      await persistState(statePath, state);
      const handle = await open(partialPath, 'w');
      await handle.truncate(probe.contentLength);
      await handle.close();
    }
    let stateWrite = Promise.resolve();
    const saveState = () => {
      const snapshot = { ...state!, completed: [...state!.completed] };
      stateWrite = stateWrite.then(() => persistState(statePath, snapshot));
      return stateWrite;
    };
    resumed = state.completed.length > 0;
    if (state.completed.length === ranges.length) {
      // A previous attempt finished writing the file but stopped before importing it.
    } else {
      const activeBytes = new Map<number, number>();
      let completedBytes = state.completed.reduce((sum, index) => sum + (ranges[index]?.length || 0), 0);
      const report = () => options.onProgress?.(completedBytes + [...activeBytes.values()].reduce((a, b) => a + b, 0), probe.contentLength);
      const pending = ranges.filter(range => !state!.completed.includes(range.index));
      let cursor = 0;
      let failure: unknown = null;
      const workers = Array.from({ length: Math.min(4, pending.length) }, async () => {
        while (cursor < pending.length && !failure) {
          const range = pending[cursor++];
          if (!range) continue;
          for (let attempt = 0; attempt <= (options.retries ?? 2); attempt++) {
            if (options.signal?.aborted) throw options.signal.reason ?? new Error('Download cancelled.');
            try {
              const requestHeaders: Record<string, string> = {
                'accept-encoding': 'identity',
                'user-agent': headersUserAgent,
                range: 'bytes=' + range.start + '-' + range.end,
              };
              if (validator) requestHeaders['if-range'] = validator;
              const { response } = await safeFetch(probe.url, 'GET', requestHeaders, options.validateUrl, options.signal);
              if (!isValidRangeResponse(response.status, response.headers.get('content-range'), range)) {
                await response.body?.cancel().catch(() => {});
                throw new Error('The source did not honor its byte-range request; retrying as a single stream.');
              }
              activeBytes.set(range.index, 0);
              const downloaded = await writeResponseAt(response, partialPath, range.start, range.length, bytes => {
                activeBytes.set(range.index, bytes);
                report();
              }, options.maxBytes);
              activeBytes.delete(range.index);
              if (downloaded !== range.length) throw new Error('A download segment was incomplete.');
              state!.completed.push(range.index);
              state!.completed.sort((a, b) => a - b);
              completedBytes += range.length;
              await saveState();
              report();
              break;
            } catch (error) {
              activeBytes.delete(range.index);
              if (options.signal?.aborted) throw error;
              if (attempt >= (options.retries ?? 2)) {
                failure = error;
                break;
              }
              await sleep(400 * (2 ** attempt), options.signal);
            }
          }
        }
      });
      await Promise.all(workers);
      if (failure) {
        if (String(failure).includes('did not honor its byte-range')) {
          await rm(partialPath, { force: true });
          await rm(statePath, { force: true });
          return downloadDirectHttpFile({ ...options, maxChunks: 1, minChunkBytes: Number.MAX_SAFE_INTEGER });
        }
        throw failure;
      }
    }
  } else {
    const existing = await stat(partialPath).catch(() => null);
    const resumeAt = probe.supportsRanges && !!validator && existing && probe.contentLength !== null && existing.size < probe.contentLength ? existing.size : 0;
    resumed = resumeAt > 0;
    const requestHeaders: Record<string, string> = {
      'accept-encoding': 'identity',
      'user-agent': headersUserAgent,
    };
    if (resumeAt > 0) {
      requestHeaders.range = 'bytes=' + resumeAt + '-';
      if (validator) requestHeaders['if-range'] = validator;
    }
    const { response } = await safeFetch(probe.url, 'GET', requestHeaders, options.validateUrl, options.signal);
    if (resumeAt > 0 && response.status !== 206) {
      await response.body?.cancel().catch(() => {});
      await rm(partialPath, { force: true });
      const fresh = await safeFetch(probe.url, 'GET', { 'accept-encoding': 'identity', 'user-agent': headersUserAgent }, options.validateUrl, options.signal);
      await writeResponseAt(fresh.response, partialPath, null, probe.contentLength, written => options.onProgress?.(written, probe.contentLength), options.maxBytes);
    } else {
      if (resumeAt > 0) {
        const parsed = parseContentRange(response.headers.get('content-range'));
        if (response.status !== 206 || !parsed || parsed.start !== resumeAt) {
          await response.body?.cancel().catch(() => {});
          throw new Error('The source returned an invalid resume range.');
        }
      }
      const expected = probe.contentLength === null ? null : probe.contentLength - resumeAt;
      await writeResponseAt(response, partialPath, resumeAt > 0 ? resumeAt : null, expected, written => options.onProgress?.(resumeAt + written, probe.contentLength), options.maxBytes);
    }
  }

  const partialInfo = await stat(partialPath);
  if (probe.contentLength !== null && partialInfo.size !== probe.contentLength) {
    throw new Error('The downloaded file size does not match the source length; the partial file has been retained for resume.');
  }
  const filename = safeDownloadFilename(probe.filename, key.slice(0, 12) + extname(new URL(probe.url).pathname));
  let outputPath = join(options.directory, filename);
  if (outputPath === partialPath) outputPath = join(options.directory, key.slice(0, 12) + '-' + filename);
  const existing = await stat(outputPath).catch(() => null);
  if (existing) outputPath = join(options.directory, key.slice(0, 12) + '-' + filename);
  await rename(partialPath, outputPath);
  await rm(statePath, { force: true });
  return {
    path: outputPath,
    filename: outputPath.split(/[\\/]/).pop() || filename,
    bytes: partialInfo.size,
    contentType: probe.contentType,
    resumed,
    chunks: ranges.length || 1,
  };
}

const headersUserAgent = 'Mozilla/5.0 MycoMind Media Downloader';
