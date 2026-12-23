import JSZip from 'jszip';
import type { Book, Section } from '../types';

type EditorNode = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, string> }>;
  content?: EditorNode[];
};

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function filenameTitle(name: string): string {
  return name.replace(/\.epub$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported EPUB manuscript';
}

function normalizeZipPath(base: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split(/[?#]/, 1)[0]).replace(/\\/g, '/');
  const parts: string[] = [];
  const joined = (base ? base + '/' : '') + cleanHref;
  for (const part of joined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

function parseXml(source: string, label: string): Document {
  const parsed = new DOMParser().parseFromString(source, 'application/xml');
  if (parsed.querySelector('parsererror')) throw new Error('The EPUB ' + label + ' file is malformed.');
  return parsed;
}

function firstText(doc: Document, localName: string): string {
  return doc.getElementsByTagNameNS('*', localName)[0]?.textContent?.trim() ?? '';
}

async function imageNode(element: Element, zip: JSZip, basePath: string): Promise<EditorNode | null> {
  const src = element.getAttribute('src') ?? element.getAttribute('href') ?? '';
  if (!src || /^(https?:|data:|\/\/)/i.test(src)) return null;
  const imagePath = normalizeZipPath(basePath, src);
  const imageFile = zip.file(imagePath);
  if (!imageFile) return null;
  const extension = imagePath.split('.').pop()?.toLowerCase() ?? '';
  const mime = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
    : extension === 'gif' ? 'image/gif'
    : extension === 'webp' ? 'image/webp'
    : extension === 'svg' ? 'image/svg+xml'
    : 'image/png';
  const base64 = await imageFile.async('base64');
  return { type: 'image', attrs: { src: 'data:' + mime + ';base64,' + base64, alt: element.getAttribute('alt') ?? '' } };
}

async function inlineNodes(node: Node, zip: JSZip, basePath: string): Promise<EditorNode[]> {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    return text ? [{ type: 'text', text }] : [];
  }
  if (!(node instanceof Element)) return [];
  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return [{ type: 'hardBreak' }];
  if (tag === 'img') {
    const image = await imageNode(node, zip, basePath);
    return image ? [image] : [];
  }
  const children = (await Promise.all(Array.from(node.childNodes).map(child => inlineNodes(child, zip, basePath)))).flat();
  const mark = tag === 'strong' || tag === 'b' ? 'bold'
    : tag === 'em' || tag === 'i' ? 'italic'
    : tag === 'u' ? 'underline'
    : tag === 's' || tag === 'del' ? 'strike'
    : tag === 'code' ? 'code'
    : null;
  if (mark) return children.map(child => ({ ...child, marks: [...(child.marks ?? []), { type: mark }] }));
  if (tag === 'a') {
    const href = node.getAttribute('href') ?? '';
    return /^https?:|^mailto:/i.test(href)
      ? children.map(child => ({ ...child, marks: [...(child.marks ?? []), { type: 'link', attrs: { href } }] }))
      : children;
  }
  return children;
}

async function blockNodes(element: Element, zip: JSZip, basePath: string): Promise<EditorNode[]> {
  const tag = element.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style' || tag === 'nav' || tag === 'noscript') return [];
  if (tag === 'img') {
    const image = await imageNode(element, zip, basePath);
    return image ? [image] : [];
  }
  if (tag === 'ul' || tag === 'ol') {
    const items: EditorNode[] = [];
    for (const li of Array.from(element.children).filter(child => child.tagName.toLowerCase() === 'li')) {
      const inline = await inlineNodes(li, zip, basePath);
      items.push({ type: 'listItem', content: [{ type: 'paragraph', content: inline }] });
    }
    return items.length ? [{ type: tag === 'ul' ? 'bulletList' : 'orderedList', content: items }] : [];
  }
  if (tag === 'blockquote') {
    const content: EditorNode[] = [];
    for (const child of Array.from(element.children)) content.push(...await blockNodes(child, zip, basePath));
    return [{ type: 'blockquote', content: content.length ? content : [{ type: 'paragraph', content: await inlineNodes(element, zip, basePath) }] }];
  }
  if (/^h[1-6]$/.test(tag)) {
    return [{ type: 'heading', attrs: { level: Math.min(3, Number(tag.slice(1))) }, content: await inlineNodes(element, zip, basePath) }];
  }
  if (tag === 'p') return [{ type: 'paragraph', content: await inlineNodes(element, zip, basePath) }];
  if (['div', 'section', 'article', 'body', 'main'].includes(tag)) {
    const result: EditorNode[] = [];
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) result.push(...await blockNodes(child as Element, zip, basePath));
      else if (child.textContent?.trim()) result.push({ type: 'paragraph', content: [{ type: 'text', text: child.textContent.trim() }] });
    }
    return result;
  }
  const content = await inlineNodes(element, zip, basePath);
  return content.length ? [{ type: 'paragraph', content }] : [];
}

/** Import an EPUB 2/3 book and embed its internal images into editable sections. */
export async function importEpubFile(file: File): Promise<Book> {
  if (!file.name.toLowerCase().endsWith('.epub') && file.type !== 'application/epub+zip') {
    throw new Error('Choose an EPUB file to import.');
  }
  if (!file.size) throw new Error('The EPUB file is empty.');
  if (file.size > 150 * 1024 * 1024) throw new Error('EPUB files must be smaller than 150 MB.');

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('This EPUB is not a valid ZIP-based ebook file.');
  }
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) throw new Error('This EPUB is missing META-INF/container.xml.');
  const container = parseXml(await containerFile.async('text'), 'container');
  const rootfile = container.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
  if (!rootfile) throw new Error('This EPUB does not identify its package document.');
  const opfFile = zip.file(rootfile);
  if (!opfFile) throw new Error('The EPUB package document could not be found.');
  const opf = parseXml(await opfFile.async('text'), 'package');
  const opfDirectory = rootfile.includes('/') ? rootfile.slice(0, rootfile.lastIndexOf('/')) : '';
  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest.set(id, {
      href,
      mediaType: item.getAttribute('media-type') ?? '',
      properties: item.getAttribute('properties') ?? '',
    });
  }

  const coverMetaId = opf.querySelector('meta[name="cover"]')?.getAttribute('content');
  const coverItem = [...manifest.entries()].find(([id, item]) => id === coverMetaId || item.properties.split(/\s+/).includes('cover-image'))?.[1];
  let coverImage: string | null = null;
  if (coverItem && coverItem.mediaType.startsWith('image/')) {
    const coverFile = zip.file(normalizeZipPath(opfDirectory, coverItem.href));
    if (coverFile) coverImage = 'data:' + coverItem.mediaType + ';base64,' + await coverFile.async('base64');
  }

  const spine = opf.getElementsByTagName('itemref');
  const sections: Section[] = [];
  for (let index = 0; index < spine.length; index += 1) {
    const item = manifest.get(spine[index].getAttribute('idref') ?? '');
    if (!item || !/xhtml|html/i.test(item.mediaType)) continue;
    const chapterPath = normalizeZipPath(opfDirectory, item.href);
    const chapterFile = zip.file(chapterPath);
    if (!chapterFile) continue;
    const chapterDoc = new DOMParser().parseFromString(await chapterFile.async('text'), 'text/html');
    const body = chapterDoc.body ?? chapterDoc.documentElement;
    const headingElement = body.querySelector('h1,h2,h3,h4');
    const heading = headingElement?.textContent?.trim();
    const title = heading || 'Chapter ' + (sections.length + 1);
    const nodes: EditorNode[] = [];
    for (const child of Array.from(body.childNodes)) {
      if (child === headingElement) continue;
      if (child.nodeType === Node.ELEMENT_NODE) nodes.push(...await blockNodes(child as Element, zip, chapterPath.includes('/') ? chapterPath.slice(0, chapterPath.lastIndexOf('/')) : ''));
      else if (child.textContent?.trim()) nodes.push({ type: 'paragraph', content: [{ type: 'text', text: child.textContent.trim() }] });
    }
    if (!nodes.length) continue;
    sections.push({
      id: makeId(),
      type: 'chapter',
      title,
      content: JSON.stringify({ type: 'doc', content: nodes }),
      order: sections.length,
      notes: [],
    });
  }

  if (!sections.length) throw new Error('No readable chapters were found in this EPUB.');
  const now = new Date().toISOString();
  return {
    id: makeId(),
    title: firstText(opf, 'title') || filenameTitle(file.name),
    author: firstText(opf, 'creator'),
    template: 'reedsy',
    sections,
    coverImage,
    paragraphIndent: true,
    chapterNumbers: true,
    dailyGoal: 1000,
    wordCountGoal: 80000,
    goalHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}
