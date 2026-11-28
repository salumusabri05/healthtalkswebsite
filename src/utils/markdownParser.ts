/**
 * Utility to convert markdown text into semantic HTML for TipTap and articles.
 * Resolves raw markdown syntax (**bold**, *headings*, lists, blockquotes, etc.)
 * so the editor renders beautifully without showing raw symbols like ** or *.
 */
export function markdownToHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';

  // If already full HTML with paragraph or header tags, return it
  if (/<(p|div|h[1-6]|ul|ol|blockquote|table)\b/i.test(raw)) {
    return raw;
  }

  let text = raw;

  // Unescape literal \n or \r from escaped strings
  if (text.includes('\\n') && !text.includes('\n')) {
    text = text.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\r/g, '\n');
  } else {
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  // Detect inline numbered lists like: "haya 1. Kupambana... 2. Kuondoa..."
  text = text.replace(/([^\n])\s+(\d{1,2}[\.\)])\s+/g, '$1\n\n$2 ');

  // Standardize single line breaks before list markers
  text = text.replace(/([^\n])\n(\d{1,2}[\.\)]\s+)/g, '$1\n\n$2');
  text = text.replace(/([^\n])\n([\-\*\•]\s+)/g, '$1\n\n$2');

  const blocks = text.split(/\n\s*\n/);
  const htmlBlocks: string[] = [];

  let pendingNumList: string[] = [];
  let pendingBulletList: string[] = [];

  const flushLists = () => {
    if (pendingNumList.length > 0) {
      const items = pendingNumList
        .map(l => `<li>${formatInline(l.replace(/^\d+[\.\)]\s+/, ''))}</li>`)
        .join('');
      htmlBlocks.push(`<ol>${items}</ol>`);
      pendingNumList = [];
    }
    if (pendingBulletList.length > 0) {
      const items = pendingBulletList
        .map(l => `<li>${formatInline(l.replace(/^[\-\*\•]\s+/, ''))}</li>`)
        .join('');
      htmlBlocks.push(`<ul>${items}</ul>`);
      pendingBulletList = [];
    }
  };

  for (let block of blocks) {
    block = block.trim();
    if (!block) continue;

    // Check if block consists of lines of lists
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    const isNumListBlock = lines.every(l => /^\d+[\.\)]\s+/.test(l));
    const isBulletListBlock = lines.every(l => /^[\-\*\•]\s+/.test(l));

    if (isNumListBlock) {
      flushLists();
      const items = lines.map(l => `<li>${formatInline(l.replace(/^\d+[\.\)]\s+/, ''))}</li>`).join('');
      htmlBlocks.push(`<ol>${items}</ol>`);
      continue;
    }

    if (isBulletListBlock) {
      flushLists();
      const items = lines.map(l => `<li>${formatInline(l.replace(/^[\-\*\•]\s+/, ''))}</li>`).join('');
      htmlBlocks.push(`<ul>${items}</ul>`);
      continue;
    }

    // Markdown Headers: # H1, ## H2, ### H3
    if (/^###\s+/.test(block)) {
      flushLists();
      htmlBlocks.push(`<h3>${formatInline(block.replace(/^###\s+/, ''))}</h3>`);
      continue;
    }
    if (/^##\s+/.test(block)) {
      flushLists();
      htmlBlocks.push(`<h2>${formatInline(block.replace(/^##\s+/, ''))}</h2>`);
      continue;
    }
    if (/^#\s+/.test(block)) {
      flushLists();
      htmlBlocks.push(`<h2>${formatInline(block.replace(/^#\s+/, ''))}</h2>`);
      continue;
    }

    // Bold title / section header (e.g. *Title* or **Title**)
    if (
      (/^(\*{1,2}|_{1,2})[^\n]+(\*{1,2}|_{1,2})$/.test(block) && block.length < 90) ||
      (/^[A-Z0-9\s,:\-–—\?]+$/.test(block) && block.length < 60 && !/[a-z]/.test(block))
    ) {
      flushLists();
      const cleanHeader = block.replace(/^(\*{1,2}|_{1,2})|(\*{1,2}|_{1,2})$/g, '').trim();
      htmlBlocks.push(`<h2>${formatInline(cleanHeader)}</h2>`);
      continue;
    }

    // Blockquote
    if (/^>\s+/.test(block)) {
      flushLists();
      const quoteText = block.replace(/^>\s+/, '').replace(/\n>\s+/g, '\n');
      htmlBlocks.push(`<blockquote><p>${formatInline(quoteText)}</p></blockquote>`);
      continue;
    }

    // Standard paragraph
    flushLists();
    const formattedParagraph = formatInline(block).replace(/\n/g, '<br />');
    htmlBlocks.push(`<p>${formattedParagraph}</p>`);
  }

  flushLists();
  return htmlBlocks.join('');
}

function formatInline(text: string): string {
  let s = text;

  // Bold: **text** or __text__
  s = s.replace(/(\*\*|__)(.*?)\1/g, '<strong>$2</strong>');

  // Italic: *text* or _text_
  s = s.replace(/(\*|_)(.*?)\1/g, '<em>$2</em>');

  // Links: [text](url)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  // Inline code: `code`
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');

  return s;
}
