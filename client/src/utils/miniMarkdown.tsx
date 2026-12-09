import React from 'react';

/**
 * Bộ hiển thị Markdown tối giản cho tài liệu hướng dẫn trong app:
 * tiêu đề #/##/###, đoạn văn, danh sách -, 1., ô kiểm - [ ], danh sách lồng (thụt 2–3 dấu cách),
 * **đậm**, *nghiêng* và `mã`. Không hỗ trợ HTML — nội dung là file của chính dự án.
 */

export interface MdHeading {
  id: string;
  text: string;
  level: number;
}

export function slugify(text: string): string {
  return (
    'md-' +
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  // *nghiêng*: dấu * phải sát chữ ở cả hai đầu (không bắt nhầm "a * b")
  const re = /(\*\*[^*]+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) {
      out.push(
        <strong key={`${keyBase}-${i++}`} className="text-slate-100 font-semibold">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('*')) {
      out.push(
        <em key={`${keyBase}-${i++}`} className="text-slate-200">
          {tok.slice(1, -1)}
        </em>
      );
    } else {
      out.push(
        <code key={`${keyBase}-${i++}`} className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 text-[0.85em] text-amber-200">
          {tok.slice(1, -1)}
        </code>
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function listHeadings(md: string, level = 2): MdHeading[] {
  return md
    .split(/\r?\n/)
    .filter((l) => l.startsWith('#'.repeat(level) + ' '))
    .map((l) => {
      const text = l.slice(level + 1).trim();
      return { id: slugify(text), text, level };
    });
}

type Item = { text: string; check?: boolean; children: Item[] };
type Block =
  | { kind: 'h'; level: number; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'list'; ordered: boolean; items: Item[] };

function parse(md: string): Block[] {
  const lines = md.split(/\r?\n/);
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const h = /^(#{1,3}) (.+)$/.exec(line);
    const li = /^(\s*)(?:([-*])|(\d+)\.) (.+)$/.exec(line);
    if (!line.trim()) {
      flush();
      continue;
    }
    if (h) {
      flush();
      blocks.push({ kind: 'h', level: h[1].length, text: h[2].trim() });
      continue;
    }
    if (li) {
      flush();
      const indent = li[1].length;
      const ordered = Boolean(li[3]);
      let text = li[4];
      let check: boolean | undefined;
      const cb = /^\[( |x)\] (.+)$/i.exec(text);
      if (cb) {
        check = cb[1].toLowerCase() === 'x';
        text = cb[2];
      }
      const item: Item = { text, check, children: [] };
      const prev = blocks[blocks.length - 1];
      if (indent >= 2 && prev?.kind === 'list' && prev.items.length) {
        prev.items[prev.items.length - 1].children.push(item);
      } else if (prev?.kind === 'list' && prev.ordered === ordered) {
        prev.items.push(item);
      } else {
        blocks.push({ kind: 'list', ordered, items: [item] });
      }
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

function renderItems(items: Item[], ordered: boolean, key: string, nested = false): React.ReactNode {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag key={key} className={`${ordered ? 'list-decimal' : items.every((i) => i.check !== undefined) ? 'list-none' : 'list-disc'} ${nested ? 'mt-1' : ''} pl-5 space-y-1`}>
      {items.map((it, i) => (
        <li key={i} className="leading-relaxed">
          {it.check !== undefined && (
            <span aria-hidden="true" className="inline-block w-3.5 h-3.5 mr-2 align-[-2px] rounded border border-slate-500" />
          )}
          {inline(it.text, `${key}-${i}`)}
          {it.children.length > 0 && renderItems(it.children, false, `${key}-${i}-c`, true)}
        </li>
      ))}
    </Tag>
  );
}

export const MiniMarkdown: React.FC<{ source: string; skipTitle?: boolean }> = ({ source, skipTitle }) => {
  const blocks = parse(source);
  return (
    <div className="text-sm text-slate-300 space-y-3">
      {blocks.map((b, i) => {
        if (b.kind === 'h') {
          if (b.level === 1) return skipTitle ? null : <h1 key={i} className="text-xl font-black text-white">{b.text}</h1>;
          if (b.level === 2)
            return (
              <h2 key={i} id={slugify(b.text)} className="text-base font-bold text-white pt-3 border-t border-slate-800 scroll-mt-2">
                {b.text}
              </h2>
            );
          return (
            <h3 key={i} className="text-sm font-semibold text-amber-200 pt-1">
              {b.text}
            </h3>
          );
        }
        if (b.kind === 'p') return <p key={i} className="leading-relaxed">{inline(b.text, `p${i}`)}</p>;
        return renderItems(b.items, b.ordered, `l${i}`);
      })}
    </div>
  );
};
