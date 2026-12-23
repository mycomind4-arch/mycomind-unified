export interface ImageAnchor {
  token: string;
  node: Record<string, unknown>;
}

export function extractPolishSource(content: string): { text: string; images: ImageAnchor[] } {
  let document: Record<string, unknown>;
  try { document = JSON.parse(content) as Record<string, unknown>; }
  catch { return { text: content.trim(), images: [] }; }
  if (!Array.isArray(document.content)) throw new Error('This section has no editable document content.');

  const images: ImageAnchor[] = [];
  const blocks: string[] = [];
  const readInline = (node: Record<string, unknown>): string => {
    if (node.type === 'text') return typeof node.text === 'string' ? node.text : '';
    if (node.type === 'image') {
      const token = '[[MYCOMIND_IMAGE_' + images.length + ']]';
      images.push({ token, node: structuredClone(node) });
      return '\n\n' + token + '\n\n';
    }
    if (node.type === 'hardBreak') return '\n';
    if (!Array.isArray(node.content)) return '';
    return (node.content as Record<string, unknown>[]).map(readInline).join('');
  };
  for (const child of document.content as Record<string, unknown>[]) {
    if (child.type === 'image') {
      const token = '[[MYCOMIND_IMAGE_' + images.length + ']]';
      images.push({ token, node: structuredClone(child) });
      blocks.push(token);
    } else {
      const text = readInline(child).trim();
      if (text) blocks.push(text);
    }
  }
  return { text: blocks.join('\n\n'), images };
}

export function buildPolishedDocument(text: string, images: ImageAnchor[]): string {
  const remaining = new Map(images.map(image => [image.token, image.node]));
  const found = new Map<string, number>();
  const content: Record<string, unknown>[] = [];
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  for (const block of blocks) {
    const markerMatches = [...block.matchAll(/\[\[MYCOMIND_IMAGE_\d+\]\]/g)].map(match => match[0]);
    if (markerMatches.length) {
      let remainder = block;
      for (const marker of markerMatches) {
        const image = remaining.get(marker);
        if (!image) throw new Error('The model changed or removed an image anchor. The original chapter has not been changed.');
        found.set(marker, (found.get(marker) || 0) + 1);
        if (found.get(marker)! > 1) throw new Error('The model duplicated an image anchor. The original chapter has not been changed.');
        const before = remainder.slice(0, remainder.indexOf(marker)).trim();
        if (before) content.push({ type: 'paragraph', content: [{ type: 'text', text: before }] });
        content.push(structuredClone(image));
        remainder = remainder.slice(remainder.indexOf(marker) + marker.length).trim();
      }
      if (remainder) content.push({ type: 'paragraph', content: [{ type: 'text', text: remainder }] });
    } else {
      content.push({ type: 'paragraph', content: [{ type: 'text', text: block.replace(/\n+/g, ' ') }] });
    }
  }
  if (images.some(image => found.get(image.token) !== 1)) {
    throw new Error('The model did not preserve every chapter image anchor. The original chapter has not been changed.');
  }
  return JSON.stringify({ type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] });
}
