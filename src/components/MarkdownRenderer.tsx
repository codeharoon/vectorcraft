import React from 'react';
import Link from 'next/link';

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${idx++}`;
    if (match[1].startsWith('![')) {
      const alt = match[2] || '';
      const src = match[3] || '';
      if (isSafeHref(src)) {
        nodes.push(
          // eslint-disable-next-line @next/next/no-img-element
          <img key={key} src={src} alt={alt} className="blog-inline-img" />,
        );
      }
    } else if (match[4] && match[5]) {
      const label = match[4];
      const href = match[5];
      if (isSafeHref(href)) {
        if (href.startsWith('/')) {
          nodes.push(
            <Link key={key} href={href}>
              {label}
            </Link>,
          );
        } else {
          nodes.push(
            <a key={key} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>,
          );
        }
      } else {
        nodes.push(label);
      }
    } else if (match[6]) {
      nodes.push(<strong key={key}>{match[6]}</strong>);
    } else if (match[7]) {
      nodes.push(<em key={key}>{match[7]}</em>);
    } else if (match[8]) {
      nodes.push(<code key={key}>{match[8]}</code>);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownRenderer({ content }: { content: string }) {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre key={`code-${blockKey++}`} className="blog-code-block">
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${blockKey++}`} className="blog-hr" />);
      i++;
      continue;
    }

    // Standalone image line
    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch && isSafeHref(imgMatch[2])) {
      blocks.push(
        <figure key={`fig-${blockKey++}`} className="blog-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgMatch[2]} alt={imgMatch[1]} />
          {imgMatch[1] && <figcaption>{imgMatch[1]}</figcaption>}
        </figure>,
      );
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const k = `h-${blockKey++}`;
      if (level === 1) {
        blocks.push(<h2 key={k}>{renderInline(text, k)}</h2>);
      } else if (level === 2) {
        blocks.push(<h2 key={k}>{renderInline(text, k)}</h2>);
      } else if (level === 3) {
        blocks.push(<h3 key={k}>{renderInline(text, k)}</h3>);
      } else {
        blocks.push(<h4 key={k}>{renderInline(text, k)}</h4>);
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const k = `q-${blockKey++}`;
      blocks.push(
        <blockquote key={k} className="blog-blockquote">
          {renderInline(quoteLines.join(' '), k)}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      const k = `ul-${blockKey++}`;
      blocks.push(
        <ul key={k}>
          {items.map((item, idx) => (
            <li key={`${k}-${idx}`}>{renderInline(item, `${k}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      const k = `ol-${blockKey++}`;
      blocks.push(
        <ol key={k}>
          {items.map((item, idx) => (
            <li key={`${k}-${idx}`}>{renderInline(item, `${k}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const k = `p-${blockKey++}`;
    blocks.push(<p key={k}>{renderInline(paraLines.join(' '), k)}</p>);
  }

  return <div className="blog-prose">{blocks}</div>;
}
