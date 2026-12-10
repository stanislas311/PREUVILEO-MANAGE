import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { DocumentBranding } from './documentBranding.js';
import {
  htmlToDocumentBlocks,
  type DocumentBlock,
  type InlineRun,
  type TableRow as DocumentTableRow,
} from './documentModel.js';

function runsToDocx(runs: InlineRun[], size = 21, forceBold = false): TextRun[] {
  return runs
    .filter((run) => run.text.length > 0)
    .map((run) => new TextRun({
      text: run.text,
      bold: forceBold || run.bold,
      italics: run.italic,
      underline: run.underline ? {} : undefined,
      size,
    }));
}

function tableToDocx(rows: DocumentTableRow[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((row) => new TableRow({
      children: row.cells.map((cell) => new TableCell({
        shading: row.header ? { fill: 'F3F4F6' } : undefined,
        children: [new Paragraph({
          children: runsToDocx(cell, 19, row.header),
        })],
      })),
    })),
  });
}

function paragraphForBlock(block: DocumentBlock): Paragraph | Table {
  if (block.type === 'heading') {
    const levels = {
      1: HeadingLevel.HEADING_1,
      2: HeadingLevel.HEADING_2,
      3: HeadingLevel.HEADING_3,
      4: HeadingLevel.HEADING_4,
    };
    return new Paragraph({
      heading: levels[block.level],
      spacing: { before: block.level === 1 ? 240 : 160, after: 120 },
      children: runsToDocx(block.runs),
    });
  }
  if (block.type === 'list') {
    return new Paragraph({
      spacing: { after: 60 },
      children: [],
    });
  }
  return new Paragraph({ children: [] });
}

function listParagraphs(block: Extract<DocumentBlock, { type: 'list' }>): Paragraph[] {
  return block.items.map((item, index) => {
    const first = item[0]
      ? { ...item[0], text: `${block.ordered ? `${index + 1}.` : '•'} ${item[0].text}` }
      : { text: block.ordered ? `${index + 1}.` : '•' };
    return new Paragraph({
      spacing: { after: 60 },
      children: runsToDocx([first, ...item.slice(1)]),
    });
  });
}

function headerFor(branding: DocumentBranding): Header {
  const contact = [
    [branding.adresseAgence, branding.ville].filter(Boolean).join(', '),
    [branding.telephone ? `Tél. ${branding.telephone}` : '', branding.email].filter(Boolean).join(' — '),
  ].filter(Boolean).join(' · ');
  return new Header({
    children: [
      new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' } },
        children: [
          ...(branding.logo ? [new ImageRun({
            data: branding.logo,
            type: 'png',
            transformation: { width: 40, height: 40 },
          })] : []),
          new TextRun({ text: branding.nomAgence, bold: true, size: 24, color: '111827' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: contact, size: 16, color: '6B7280' })],
      }),
    ],
  });
}

function footerFor(): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: 'Page ', size: 16, color: '6B7280' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '6B7280' }),
          new TextRun({ text: ' sur ', size: 16, color: '6B7280' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '6B7280' }),
        ],
      }),
    ],
  });
}

export async function renderDocumentDocx(html: string, branding: DocumentBranding): Promise<Buffer> {
  const children: Array<Paragraph | Table> = [];
  for (const block of htmlToDocumentBlocks(html)) {
    if (block.type === 'paragraph') {
      children.push(new Paragraph({
        spacing: { after: 120 },
        children: runsToDocx(block.runs),
      }));
    } else if (block.type === 'heading') {
      children.push(paragraphForBlock(block) as Paragraph);
    } else if (block.type === 'list') {
      children.push(...listParagraphs(block));
    } else if (block.type === 'table') {
      children.push(tableToDocx(block.rows));
      children.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
    } else if (block.type === 'pageBreak') {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    } else if (block.type === 'divider') {
      children.push(new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' } },
        spacing: { after: 180 },
        children: [],
      }));
    } else if (block.type === 'image' && branding.logo) {
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [],
      }));
    }
  }

  const document = new Document({
    sections: [{
      headers: { default: headerFor(branding) },
      footers: { default: footerFor() },
      children,
    }],
  });
  return Packer.toBuffer(document);
}
