import { parseDocument } from 'htmlparser2';

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface TableRow {
  header: boolean;
  cells: InlineRun[][];
}

export type DocumentBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; runs: InlineRun[] }
  | { type: 'paragraph'; runs: InlineRun[] }
  | { type: 'list'; ordered: boolean; items: InlineRun[][] }
  | { type: 'table'; rows: TableRow[] }
  | { type: 'pageBreak' }
  | { type: 'divider' }
  | { type: 'image'; src: string };

interface HtmlNode {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: HtmlNode[];
}

interface InlineStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

function normalizedText(value: string): string {
  return value.replace(/[ \t\r\n\f]+/g, ' ');
}

function inlineRuns(nodes: HtmlNode[], style: InlineStyle = {}): InlineRun[] {
  const runs: InlineRun[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      const text = normalizedText(node.data ?? '');
      if (text) runs.push({ text, ...style });
      continue;
    }
    if (node.type !== 'tag' && node.type !== 'script' && node.type !== 'style') continue;
    const name = (node.name ?? '').toLowerCase();
    if (name === 'br') {
      runs.push({ text: '\n', ...style });
      continue;
    }
    if (name === 'img') continue;
    const nextStyle: InlineStyle = {
      bold: style.bold || name === 'strong' || name === 'b',
      italic: style.italic || name === 'em' || name === 'i',
      underline: style.underline || name === 'u' || name === 'a',
    };
    runs.push(...inlineRuns(node.children ?? [], nextStyle));
  }
  return runs;
}

function mergeRuns(runs: InlineRun[]): InlineRun[] {
  const merged: InlineRun[] = [];
  for (const run of runs) {
    const previous = merged[merged.length - 1];
    if (
      previous
      && previous.bold === run.bold
      && previous.italic === run.italic
      && previous.underline === run.underline
    ) {
      previous.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function paragraphBlock(runs: InlineRun[]): DocumentBlock | null {
  const cleaned = mergeRuns(runs);
  const first = cleaned[0];
  const last = cleaned[cleaned.length - 1];
  if (first) first.text = first.text.replace(/^ +/, '');
  if (last) last.text = last.text.replace(/ +$/, '');
  const visible = cleaned.filter((run) => run.text.length > 0);
  return visible.length > 0 ? { type: 'paragraph', runs: visible } : null;
}

function listItems(node: HtmlNode): InlineRun[][] {
  const items: InlineRun[][] = [];
  const visit = (children: HtmlNode[]): void => {
    for (const child of children) {
      if (child.type !== 'tag') continue;
      const name = (child.name ?? '').toLowerCase();
      if (name === 'li') {
        const runs = mergeRuns(inlineRuns(child.children ?? []));
        if (runs.length > 0) items.push(runs);
        const nested = (child.children ?? []).filter(
          (item) => item.type === 'tag' && ['ul', 'ol'].includes((item.name ?? '').toLowerCase()),
        );
        visit(nested);
      } else if (name === 'ul' || name === 'ol') {
        visit(child.children ?? []);
      }
    }
  };
  visit(node.children ?? []);
  return items;
}

function tableRows(node: HtmlNode): TableRow[] {
  const rows: TableRow[] = [];
  const visit = (children: HtmlNode[], headerContext: boolean): void => {
    for (const child of children) {
      if (child.type !== 'tag') continue;
      const name = (child.name ?? '').toLowerCase();
      if (name === 'thead') {
        visit(child.children ?? [], true);
      } else if (name === 'tbody' || name === 'tfoot') {
        visit(child.children ?? [], false);
      } else if (name === 'tr') {
        const cells: InlineRun[][] = [];
        let header = headerContext;
        for (const cell of child.children ?? []) {
          if (cell.type !== 'tag') continue;
          const cellName = (cell.name ?? '').toLowerCase();
          if (cellName !== 'td' && cellName !== 'th') continue;
          if (cellName === 'th') header = true;
          cells.push(mergeRuns(inlineRuns(cell.children ?? [])));
        }
        if (cells.length > 0) rows.push({ header, cells });
      }
    }
  };
  visit(node.children ?? [], false);
  return rows;
}

function blocksFromNodes(nodes: HtmlNode[]): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];
  let inlineBuffer: InlineRun[] = [];
  const flush = (): void => {
    const block = paragraphBlock(inlineBuffer);
    if (block) blocks.push(block);
    inlineBuffer = [];
  };

  for (const node of nodes) {
    if (node.type === 'text') {
      const text = normalizedText(node.data ?? '');
      if (text.trim()) inlineBuffer.push({ text });
      continue;
    }
    if (node.type !== 'tag') continue;
    const name = (node.name ?? '').toLowerCase();
    if (['h1', 'h2', 'h3', 'h4'].includes(name)) {
      flush();
      const runs = mergeRuns(inlineRuns(node.children ?? []));
      if (runs.length > 0) {
        blocks.push({ type: 'heading', level: Number(name[1]) as 1 | 2 | 3 | 4, runs });
      }
      continue;
    }
    if (name === 'p') {
      flush();
      const runs = mergeRuns(inlineRuns(node.children ?? []));
      const block = paragraphBlock(runs);
      if (block) blocks.push(block);
      continue;
    }
    if (name === 'ul' || name === 'ol') {
      flush();
      const items = listItems(node);
      if (items.length > 0) blocks.push({ type: 'list', ordered: name === 'ol', items });
      continue;
    }
    if (name === 'table') {
      flush();
      const rows = tableRows(node);
      if (rows.length > 0) blocks.push({ type: 'table', rows });
      continue;
    }
    if (name === 'hr') {
      flush();
      blocks.push({ type: node.attribs?.['data-page-break'] === 'true' ? 'pageBreak' : 'divider' });
      continue;
    }
    if (name === 'img') {
      flush();
      const src = node.attribs?.src ?? '';
      if (src) blocks.push({ type: 'image', src });
      continue;
    }
    inlineBuffer.push(...inlineRuns([node]));
  }
  flush();
  return blocks;
}

export function htmlToDocumentBlocks(html: string): DocumentBlock[] {
  const document = parseDocument(html) as unknown as HtmlNode;
  return blocksFromNodes(document.children ?? []);
}

export function runsToText(runs: InlineRun[]): string {
  return runs.map((run) => run.text).join('').replace(/\n/g, ' ');
}
