import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';

const profile = process.env.LAB_PROFILE === 'secure' ? 'secure' : 'vulnerable';
const secure = profile === 'secure';
const key = readFileSync('/opt/lab/tls/server.key');
const cert = readFileSync('/opt/lab/tls/server.crt');

function respond(req, res, encrypted) {
  if (secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cache-Control', 'no-store');
    if (!encrypted) {
      res.writeHead(301, { Location: 'https://127.0.0.1:18444' });
      res.end();
      return;
    }
  } else {
    res.setHeader('Server', 'MyCoMind-Lab-Legacy/0.1');
    res.setHeader('X-Powered-By', 'Legacy-Lab');
  }
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', profile, transport: encrypted ? 'https' : 'http' }));
    return;
  }
  if (!secure && req.url === '/legacy-status') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Legacy diagnostic endpoint enabled for controlled assessment fixture.\n');
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><html><head><title>MyCoMind ' + profile + ' lab</title></head><body><h1>' + profile + ' assessment fixture</h1><p>Non-destructive validation target.</p></body></html>');
}

http.createServer((req, res) => respond(req, res, false)).listen(8080, '0.0.0.0');
const tlsOptions = secure
  ? { key, cert, minVersion: 'TLSv1.2' }
  : { key, cert, minVersion: 'TLSv1', ciphers: 'DEFAULT:@SECLEVEL=0' };
https.createServer(tlsOptions, (req, res) => respond(req, res, true)).listen(8443, '0.0.0.0');
