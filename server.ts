import express from 'express';
import type { Request, Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const DEFAULT_ADBLOCK_HOSTS = new Set([
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'ads.pubmatic.com',
  'adnxs.com',
  'rubiconproject.com',
  'openx.net',
  'criteo.com',
  'outbrain.com',
  'taboola.com',
  'amazon-adsystem.com',
  'ads-twitter.com',
  'connect.facebook.net',
  'pixel.facebook.com',
  'scorecardresearch.com',
  'quantserve.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'amplitude.com',
  'sentry.io',
  'bugsnag.com',
  'moatads.com',
  'mediavine.com',
  'adroll.com',
  'bidswitch.net',
  'casalemedia.com',
  'demdex.net',
  'krxd.net',
  'mathtag.com',
  'rlcdn.com',
  'sharethrough.com',
  'spotxchange.com',
  'tapad.com',
  'tidaltv.com',
  'turn.com',
  'yieldmo.com',
  'zemanta.com',
  'popads.net',
  'propellerads.com',
  'adsterra.com',
  'revcontent.com',
  'mgid.com'
]);

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '::1' || ip === '::') return true;
  const lower = ip.toLowerCase();
  if (lower.startsWith('::ffff:')) {
    return isPrivateIp(lower.slice(7));
  }
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
    return true;
  }
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  return false;
}

async function validatePublicUrl(rawUrl: string, allowHttp = true): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && !(allowHttp && parsed.protocol === 'http:')) {
    throw new Error('Only HTTP/HTTPS URLs are allowed');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Private or local hosts are blocked');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private IP addresses are blocked');
    return parsed;
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) throw new Error('Host could not be resolved');
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error('Resolved IP is in a restricted range');
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DNS lookup failed';
    throw new Error(msg);
  }
  return parsed;
}

async function safeFetch(
  rawUrl: string,
  headers: Record<string, string>,
  allowHttp = true,
  timeoutMs = 12000
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = rawUrl;
  for (let i = 0; i < 6; i++) {
    const validated = await validatePublicUrl(currentUrl, allowHttp);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(validated.toString(), {
        method: 'GET',
        headers,
        redirect: 'manual',
        signal: controller.signal
      });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc) return { response: resp, finalUrl: validated.toString() };
        currentUrl = new URL(loc, validated.toString()).toString();
        continue;
      }
      return { response: resp, finalUrl: validated.toString() };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects');
}

function hostMatchesSet(host: string, set: Set<string>): boolean {
  let check = host.toLowerCase();
  while (check.includes('.')) {
    if (set.has(check)) return true;
    const dot = check.indexOf('.');
    check = check.slice(dot + 1);
  }
  return false;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function filterAndInstrumentHtml(
  rawHtml: string,
  baseUrl: string,
  adblockEnabled: boolean,
  allowlistedHosts: Set<string>,
  customBlockSet: Set<string>,
  customExceptionSet: Set<string>
): { html: string; title: string; blockedCount: number; blockedHosts: string[]; hasPasswordField: boolean } {
  let pageHost = '';
  try {
    pageHost = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    pageHost = '';
  }

  const pageAllowlisted = pageHost ? hostMatchesSet(pageHost, allowlistedHosts) : false;
  const activeBlocking = adblockEnabled && !pageAllowlisted;

  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? titleMatch[1].replace(/\s+/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim()
    : pageHost || baseUrl;

  const hasPasswordField = /<input[^>]+type\s*=\s*["']?password["']?/i.test(rawHtml);

  const blockedHostsSet = new Set<string>();
  let blockedCount = 0;

  const shouldBlockUrl = (candidate: string): string | null => {
    if (!activeBlocking || !candidate) return null;
    try {
      const resolved = new URL(candidate, baseUrl);
      const h = resolved.hostname.toLowerCase();
      if (!h || h === pageHost) return null;
      if (hostMatchesSet(h, allowlistedHosts) || hostMatchesSet(h, customExceptionSet)) {
        return null;
      }
      if (hostMatchesSet(h, customBlockSet) || hostMatchesSet(h, DEFAULT_ADBLOCK_HOSTS)) {
        return h;
      }
    } catch {
      return null;
    }
    return null;
  };

  let html = rawHtml;

  if (activeBlocking) {
    html = html.replace(
      /<(script|iframe|img|link)\b([^>]*)>([\s\S]*?<\/\1>)?/gi,
      (full, tag: string, attrs: string) => {
        const srcMatch = attrs.match(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const urlVal = srcMatch ? (srcMatch[1] || srcMatch[2] || srcMatch[3] || '') : '';
        const blockedHost = shouldBlockUrl(urlVal);
        if (blockedHost) {
          blockedCount++;
          blockedHostsSet.add(blockedHost);
          return `<!-- spoon-blocked: ${tag.toLowerCase()} (${blockedHost}) -->`;
        }
        return full;
      }
    );
  }

  // Strip meta CSP / frame-ancestors tags that break srcDoc navigation
  html = html.replace(/<meta[^>]+http-equiv\s*=\s*["']?Content-Security-Policy["']?[^>]*>/gi, '');

  const spoonBridgeScript = `
<script>
(function() {
  var BASE = ${JSON.stringify(baseUrl)};
  function post(type, payload) {
    try { window.parent.postMessage({ source: 'spoon-frame', type: type, payload: payload }, '*'); } catch (e) {}
  }
  document.addEventListener('click', function(e) {
    var el = e.target;
    while (el && el.tagName !== 'A') el = el.parentElement;
    if (!el) return;
    var href = el.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    e.preventDefault();
    try {
      var targetUrl = new URL(href, BASE).toString();
      post('navigate', { url: targetUrl });
    } catch (err) {}
  }, true);

  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'GET') return;
    e.preventDefault();
    try {
      var action = form.getAttribute('action') || BASE;
      var target = new URL(action, BASE);
      var fd = new FormData(form);
      fd.forEach(function(v, k) {
        if (typeof v === 'string') target.searchParams.set(k, v);
      });
      post('navigate', { url: target.toString() });
    } catch (err) {}
  }, true);

  function scanPassword() {
    var pw = document.querySelector('input[type="password"]');
    post('passwordField', { present: !!pw });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanPassword);
  } else {
    scanPassword();
  }

  window.addEventListener('message', function(e) {
    if (!e.data || e.data.target !== 'spoon-frame') return;
    if (e.data.type === 'autofill') {
      var userInputs = document.querySelectorAll('input[type="email"], input[type="text"], input[name*="user"], input[name*="email"], input[name*="login"]');
      var passInputs = document.querySelectorAll('input[type="password"]');
      userInputs.forEach(function(inp) {
        inp.value = e.data.username || '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      passInputs.forEach(function(inp) {
        inp.value = e.data.password || '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
    } else if (e.data.type === 'find') {
      var q = (e.data.query || '').trim();
      var prev = document.querySelectorAll('mark[data-spoon-find]');
      prev.forEach(function(m) {
        var parent = m.parentNode;
        if (parent) {
          parent.replaceChild(document.createTextNode(m.textContent || ''), m);
          parent.normalize();
        }
      });
      if (!q) { post('findResult', { count: 0, active: 0 }); return; }
      var regex = new RegExp(q.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'), 'gi');
      var matches = [];
      var walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
      var textNodes = [];
      var node;
      while ((node = walker.nextNode())) {
        if (!node.parentElement) continue;
        var tag = node.parentElement.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') continue;
        if (node.nodeValue && regex.test(node.nodeValue)) {
          textNodes.push(node);
        }
        regex.lastIndex = 0;
      }
      textNodes.forEach(function(tn) {
        var text = tn.nodeValue || '';
        var frag = document.createDocumentFragment();
        var last = 0;
        regex.lastIndex = 0;
        var m;
        while ((m = regex.exec(text)) !== null) {
          if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
          var mark = document.createElement('mark');
          mark.setAttribute('data-spoon-find', '1');
          mark.style.background = '#fdd835';
          mark.style.color = '#000';
          mark.style.padding = '0 2px';
          mark.style.borderRadius = '2px';
          mark.textContent = m[0];
          frag.appendChild(mark);
          matches.push(mark);
          last = m.index + m[0].length;
        }
        if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
        if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
      });
      var idx = matches.length ? ((e.data.index || 0) % matches.length + matches.length) % matches.length : 0;
      if (matches[idx]) {
        matches[idx].style.background = '#ff9800';
        matches[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      post('findResult', { count: matches.length, active: matches.length ? idx + 1 : 0 });
    }
  });
})();
</script>`;

  const baseTag = `<base href="${escapeHtmlAttr(baseUrl)}">`;
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${baseTag}`);
  } else {
    html = `<head>${baseTag}</head>${html}`;
  }

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${spoonBridgeScript}\n</body>`);
  } else {
    html = `${html}\n${spoonBridgeScript}`;
  }

  return {
    html,
    title,
    blockedCount,
    blockedHosts: Array.from(blockedHostsSet),
    hasPasswordField
  };
}

function parseFilterListText(rawText: string): {
  parsed: number;
  skipped: number;
  domains: string[];
  exceptions: string[];
} {
  const blocks = new Set<string>();
  const exceptions = new Set<string>();
  let parsed = 0;
  let skipped = 0;
  const lines = rawText.split(/\r?\n/);

  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    const c0 = line[0];
    if (c0 === '!' || c0 === '#' || c0 === '[') continue;
    if (line.includes('##') || line.includes('#@#') || line.includes('#?#') || line.includes('#$#')) {
      skipped++;
      continue;
    }
    const hash = line.indexOf('#');
    if (hash > 0) {
      line = line.slice(0, hash).trim();
      if (!line) continue;
    }
    let isException = false;
    if (line.startsWith('@@')) {
      isException = true;
      line = line.slice(2).trim();
    }
    const dollar = line.indexOf('$');
    if (dollar > 0) line = line.slice(0, dollar);

    let host = '';
    if (line.startsWith('||')) {
      line = line.slice(2);
      const caret = line.indexOf('^');
      if (caret !== -1) line = line.slice(0, caret);
      const slash = line.indexOf('/');
      if (slash !== -1) line = line.slice(0, slash);
      host = line.trim().toLowerCase();
    } else {
      const parts = line.split(/\s+/);
      if (parts.length >= 2 && (parts[0] === '0.0.0.0' || parts[0] === '127.0.0.1' || parts[0] === '::1')) {
        host = parts[1].trim().toLowerCase();
      } else if (parts.length === 1) {
        host = parts[0].trim().toLowerCase();
      } else {
        skipped++;
        continue;
      }
    }

    if (
      host.length >= 3 &&
      host.includes('.') &&
      !host.includes('*') &&
      !host.includes('/') &&
      !host.includes(' ') &&
      !host.endsWith('.in-addr.arpa')
    ) {
      if (isException) exceptions.add(host);
      else blocks.add(host);
      parsed++;
    } else {
      skipped++;
    }
  }

  return {
    parsed,
    skipped,
    domains: Array.from(blocks).slice(0, 25000),
    exceptions: Array.from(exceptions).slice(0, 5000)
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/browse', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        url?: string;
        desktop?: boolean;
        adblock?: boolean;
        allowlist?: string[];
        blockedDomains?: string[];
        exceptionDomains?: string[];
      };
      const rawUrl = (body.url || '').trim();
      if (!rawUrl) {
        res.status(400).json({ error: 'Missing URL' });
        return;
      }

      const ua = body.desktop ? DESKTOP_UA : MOBILE_UA;
      const { response, finalUrl } = await safeFetch(rawUrl, {
        'User-Agent': ua,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      });

      const contentType = response.headers.get('content-type') || 'text/html';
      const contentDisposition = response.headers.get('content-disposition') || '';
      const isAttachment = /attachment/i.test(contentDisposition);
      const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
      const isText = contentType.startsWith('text/') || contentType.includes('json') || contentType.includes('xml');

      if (isAttachment || (!isHtml && !isText)) {
        const urlPath = new URL(finalUrl).pathname.split('/').pop() || 'download.bin';
        const dispMatch = contentDisposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
        const fileName = dispMatch ? dispMatch[1] : urlPath;
        const len = Number(response.headers.get('content-length') || -1);
        res.json({
          kind: 'download',
          url: rawUrl,
          finalUrl,
          contentType,
          fileName,
          bytesTotal: Number.isFinite(len) ? len : -1
        });
        return;
      }

      const text = await response.text();
      const truncated = text.length > 2_000_000 ? text.slice(0, 2_000_000) : text;

      if (!isHtml) {
        const escaped = truncated
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        res.json({
          kind: 'html',
          finalUrl,
          title: new URL(finalUrl).hostname,
          html: `<!DOCTYPE html><html><body style="background:#000;color:#ededed;font-family:monospace;padding:20px;white-space:pre-wrap;word-break:break-word;">${escaped}</body></html>`,
          blockedCount: 0,
          blockedHosts: [],
          hasPasswordField: false
        });
        return;
      }

      const allowSet = new Set((body.allowlist || []).map((h) => h.toLowerCase()));
      const customBlock = new Set((body.blockedDomains || []).map((h) => h.toLowerCase()));
      const customEx = new Set((body.exceptionDomains || []).map((h) => h.toLowerCase()));

      const result = filterAndInstrumentHtml(
        truncated,
        finalUrl,
        body.adblock !== false,
        allowSet,
        customBlock,
        customEx
      );

      res.json({
        kind: 'html',
        finalUrl,
        ...result
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load page';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/favicon', async (req: Request, res: Response) => {
    const host = String(req.query.host || '').trim().toLowerCase();
    if (!host || host.includes('/') || host.includes('..')) {
      res.status(400).json({ error: 'Invalid host' });
      return;
    }
    try {
      const { response } = await safeFetch(
        `https://${host}/favicon.ico`,
        { 'User-Agent': MOBILE_UA },
        false,
        5000
      );
      if (!response.ok) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const buf = Buffer.from(await response.arrayBuffer());
      if (buf.length === 0 || buf.length > 200_000) {
        res.status(404).json({ error: 'Unavailable' });
        return;
      }
      const mime = response.headers.get('content-type') || 'image/x-icon';
      res.json({ dataUrl: `data:${mime};base64,${buf.toString('base64')}` });
    } catch {
      res.status(404).json({ error: 'Fetch failed' });
    }
  });

  app.post('/api/filter-list/fetch', async (req: Request, res: Response) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || !url.toLowerCase().startsWith('https://')) {
        res.status(400).json({ error: 'Only https:// filter list URLs are supported' });
        return;
      }
      const { response } = await safeFetch(url, { 'User-Agent': MOBILE_UA }, false, 15000);
      if (!response.ok) {
        res.status(502).json({ error: `Upstream HTTP ${response.status}` });
        return;
      }
      const text = await response.text();
      const parsed = parseFilterListText(text.slice(0, 6_000_000));
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch filter list';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/download', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const requestedName = String(req.query.name || 'download.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }
    try {
      const { response } = await safeFetch(rawUrl, { 'User-Agent': MOBILE_UA }, true, 20000);
      if (!response.ok) {
        res.status(502).send(`Upstream error ${response.status}`);
        return;
      }
      const mime = response.headers.get('content-type') || 'application/octet-stream';
      const buf = Buffer.from(await response.arrayBuffer());
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename="${requestedName}"`);
      res.send(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed';
      res.status(502).send(msg);
    }
  });

  if (IS_PROD) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Spoon Browser listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Spoon Browser server:', err);
  process.exit(1);
});
