import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserClose, browserDownload, browserInspect, browserOpen } from './embedded-browser';
import { grantApprovedFilesystemRoot, revokeApprovedFilesystemRoot } from './local-filesystem';

describe('embedded browser downloads', () => {
  let server: Server | undefined;
  let baseUrl = '';
  let rootPath = '';
  let rootId = '';

  beforeAll(async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-browser-download-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    const fixtureServer = createServer((request, response) => {
      if (request.url === '/download') {
        response.writeHead(200, {
          'content-type': 'text/plain',
          'content-disposition': 'attachment; filename="browser-fixture.txt"',
          'content-length': '25'
        });
        response.end('MYCOMIND_BROWSER_DOWNLOAD');
        return;
      }
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<!doctype html><title>Download fixture</title><a download href="/download">Download fixture</a>');
    });
    server = fixtureServer;
    await new Promise<void>(resolve => fixtureServer.listen(0, '127.0.0.1', resolve));
    const address = fixtureServer.address();
    if (!address || typeof address === 'string') throw new Error('Download fixture server did not bind.');
    baseUrl = 'http://127.0.0.1:' + address.port;
    await browserOpen(baseUrl + '/');
  }, 30_000);

  afterAll(async () => {
    await browserClose();
    await new Promise<void>(resolve => { if (server) server.close(() => resolve()); else resolve(); });
    if (rootId) revokeApprovedFilesystemRoot(rootId);
    if (rootPath) await rm(rootPath, { recursive: true, force: true });
  });

  it('downloads into an approved root without overwriting an existing file', async () => {
    const inspection = await browserInspect();
    expect(inspection.links[0]?.downloadable).toBe(true);
    const first = await browserDownload(baseUrl + '/download', rootId);
    expect(first).toMatchObject({ downloaded: true, filename: 'browser-fixture.txt', bytes: 25 });
    expect(await readFile(join(rootPath, 'browser-fixture.txt'), 'utf8')).toBe('MYCOMIND_BROWSER_DOWNLOAD');

    const second = await browserDownload(baseUrl + '/download', rootId);
    expect(second.filename).toBe('browser-fixture (1).txt');
    expect(await readFile(join(rootPath, 'browser-fixture.txt'), 'utf8')).toBe('MYCOMIND_BROWSER_DOWNLOAD');
    expect(await readFile(join(rootPath, 'browser-fixture (1).txt'), 'utf8')).toBe('MYCOMIND_BROWSER_DOWNLOAD');
  });

  it('rejects downloads to unapproved or read-only roots and blocks private network targets', async () => {
    await expect(browserDownload(baseUrl + '/download', 'not-an-approved-root')).rejects.toThrow('owner-approved read-write folder');
    await grantApprovedFilesystemRoot(rootPath, 'read');
    await expect(browserDownload(baseUrl + '/download', rootId)).rejects.toThrow('owner-approved read-write folder');
    await grantApprovedFilesystemRoot(rootPath, 'read-write');
    await expect(browserDownload('http://192.168.1.1/private-file', rootId)).rejects.toThrow('Private or reserved IP');
  });
});
