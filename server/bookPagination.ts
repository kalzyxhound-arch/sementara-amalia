import fs from 'fs';
import path from 'path';

export interface BookPage {
  pageNumber: number;
  chapterTitle: string;
  partLabel: string;
  isChapterStart: boolean;
  paragraphs: string[];
  wordCount: number;
}

export interface TocEntry {
  title: string;
  partLabel: string;
  pageNumber: number;
}

export interface BookPayload {
  title: string;
  subtitle: string;
  totalPages: number;
  totalWords: number;
  pages: BookPage[];
  toc: TocEntry[];
}

const HEADING_REGEX =
  /^(Tentang Amalia|Ditulis untuk Amalia, dari aku\.|\d+\.\s.+|Halaman untukmu|Bagian Dua:\s.+|Surat\s\d+\.\s.+|Halaman terakhir)$/;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function splitSentences(text: string): string[] {
  // Split cleanly on sentence terminators while keeping punctuation intact.
  const matches = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  if (!matches) return [text];
  return matches.map((s) => s.trim()).filter(Boolean);
}

/**
 * Loads src/buku.md verbatim and paginates WITHOUT adding, removing, or
 * modifying a single word of the source text.
 * Targets ~36–46 words per page so the 2,020-word book naturally forms
 * at least 50 calm, readable pages on mobile & desktop screens.
 */
export function loadAndPaginateBook(): BookPayload {
  const bookPath = path.resolve(process.cwd(), 'src', 'buku.md');
  const raw = fs.readFileSync(bookPath, 'utf-8');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let title = 'Tentang Amalia';
  let subtitle = 'Ditulis untuk Amalia, dari aku.';

  // Build ordered blocks preserving exact verbatim text
  interface Block {
    text: string;
    isHeading: boolean;
    partLabel: string;
    chapterTitle: string;
  }

  let currentPart = 'Bagian Satu';
  let currentChapter = 'Tentang Amalia';
  const blocks: Block[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && line === 'Tentang Amalia') {
      title = line;
      continue;
    }
    if (i === 1 && line === 'Ditulis untuk Amalia, dari aku.') {
      subtitle = line;
      continue;
    }

    const isHeading = HEADING_REGEX.test(line);
    if (isHeading) {
      if (line.startsWith('Bagian Dua:')) {
        currentPart = 'Bagian Dua';
        currentChapter = line;
      } else if (line.startsWith('Surat ')) {
        currentPart = 'Bagian Dua';
        currentChapter = line;
      } else if (line === 'Halaman terakhir') {
        currentPart = 'Penutup';
        currentChapter = line;
      } else if (line === 'Halaman untukmu') {
        currentPart = 'Bagian Satu';
        currentChapter = line;
      } else {
        currentPart = 'Bagian Satu';
        currentChapter = line;
      }
    }

    blocks.push({
      text: line,
      isHeading,
      partLabel: currentPart,
      chapterTitle: currentChapter,
    });
  }

  // Target ~38 words per page so verbatim 2,020 words reliably yield >= 50 pages
  const MAX_WORDS_PER_PAGE = 42;
  const MIN_WORDS_BREAK = 24;

  const pages: BookPage[] = [];
  const toc: TocEntry[] = [];

  let currentParagraphs: string[] = [];
  let currentWords = 0;
  let pagePart = 'Bagian Satu';
  let pageChapter = 'Tentang Amalia';
  let pageIsStart = true;

  const flushPage = () => {
    if (currentParagraphs.length === 0) return;
    pages.push({
      pageNumber: pages.length + 1,
      chapterTitle: pageChapter,
      partLabel: pagePart,
      isChapterStart: pageIsStart,
      paragraphs: currentParagraphs,
      wordCount: currentWords,
    });
    currentParagraphs = [];
    currentWords = 0;
    pageIsStart = false;
  };

  for (const block of blocks) {
    if (block.isHeading) {
      // Flush previous chapter page when starting a new chapter heading
      if (currentParagraphs.length > 0 && currentWords >= 12) {
        flushPage();
      }
      pagePart = block.partLabel;
      pageChapter = block.chapterTitle;
      pageIsStart = true;
      currentParagraphs.push(block.text);
      currentWords += countWords(block.text);
      toc.push({
        title: block.text,
        partLabel: block.partLabel,
        pageNumber: pages.length + 1,
      });
      continue;
    }

    const blockWords = countWords(block.text);

    if (currentWords + blockWords <= MAX_WORDS_PER_PAGE) {
      currentParagraphs.push(block.text);
      currentWords += blockWords;
      continue;
    }

    // Split longer paragraph strictly on sentence boundaries to keep every word verbatim
    const sentences = splitSentences(block.text);
    let buffer: string[] = [];

    const flushBufferIntoCurrent = () => {
      if (buffer.length > 0) {
        currentParagraphs.push(buffer.join(' '));
        buffer = [];
      }
    };

    for (const sentence of sentences) {
      const sw = countWords(sentence);
      if (currentWords > 0 && currentWords + sw > MAX_WORDS_PER_PAGE && currentWords >= MIN_WORDS_BREAK) {
        flushBufferIntoCurrent();
        flushPage();
        pagePart = block.partLabel;
        pageChapter = block.chapterTitle;
      } else if (currentWords > 0 && currentWords + sw > MAX_WORDS_PER_PAGE + 10) {
        flushBufferIntoCurrent();
        flushPage();
        pagePart = block.partLabel;
        pageChapter = block.chapterTitle;
      }
      buffer.push(sentence);
      currentWords += sw;
    }
    flushBufferIntoCurrent();
  }

  flushPage();

  // If ever fewer than 50 pages, gently subdivide the longest non-heading pages on sentence boundaries
  let guard = 0;
  while (pages.length < 50 && guard < 200) {
    guard++;
    let longestIdx = -1;
    let longestWords = 0;
    for (let i = 0; i < pages.length; i++) {
      if (pages[i].paragraphs.length >= 2 && pages[i].wordCount > longestWords) {
        longestWords = pages[i].wordCount;
        longestIdx = i;
      }
    }
    if (longestIdx === -1) break;
    const p = pages[longestIdx];
    const splitAt = Math.ceil(p.paragraphs.length / 2);
    const firstPart = p.paragraphs.slice(0, splitAt);
    const secondPart = p.paragraphs.slice(splitAt);
    const firstWords = countWords(firstPart.join(' '));
    const secondWords = countWords(secondPart.join(' '));

    pages.splice(
      longestIdx,
      1,
      {
        ...p,
        paragraphs: firstPart,
        wordCount: firstWords,
      },
      {
        ...p,
        isChapterStart: false,
        paragraphs: secondPart,
        wordCount: secondWords,
      }
    );
  }

  // Re-number pages & adjust TOC accurately
  const chapterFirstPage = new Map<string, number>();
  pages.forEach((p, idx) => {
    p.pageNumber = idx + 1;
    if (!chapterFirstPage.has(p.chapterTitle) && p.paragraphs[0] === p.chapterTitle) {
      chapterFirstPage.set(p.chapterTitle, p.pageNumber);
    }
  });
  toc.forEach((entry) => {
    const exact = chapterFirstPage.get(entry.title);
    if (exact) entry.pageNumber = exact;
  });

  const totalWords = countWords(raw);

  return {
    title,
    subtitle,
    totalPages: pages.length,
    totalWords,
    pages,
    toc,
  };
}
