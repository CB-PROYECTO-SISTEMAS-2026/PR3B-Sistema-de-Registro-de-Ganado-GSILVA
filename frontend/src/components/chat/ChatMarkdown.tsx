"use client";

import type { ReactNode } from "react";

/** Markdown liviano: headings, listas, links, tablas, código, **negrita**, *cursiva*. Sin HTML crudo. */
export function ChatMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      blocks.push(<div key={`br-${key++}`} className="h-1.5" aria-hidden />);
      i += 1;
      continue;
    }

    if (line.trimStart().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`code-${key++}`}
          className="overflow-x-auto rounded-md border border-border bg-muted/60 p-2.5 text-xs leading-relaxed"
        >
          {lang ? (
            <span className="mb-1 block text-[10px] text-muted-foreground uppercase">
              {lang}
            </span>
          ) : null}
          <code className="font-mono whitespace-pre">{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (isTableSeparator(lines[i + 1]) && line.includes("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].includes("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      blocks.push(renderTable(tableLines, key++));
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const content = renderInline(heading[2]);
      const className =
        level === 1
          ? "text-base font-semibold"
          : level === 2
            ? "text-sm font-semibold"
            : "text-sm font-medium";
      blocks.push(
        <p key={`h-${key++}`} className={className}>
          {content}
        </p>,
      );
      i += 1;
      continue;
    }

    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const items: string[] = [];
      const orderedList = Boolean(ordered);
      while (i < lines.length) {
        const u = lines[i].match(/^[-*]\s+(.+)$/);
        const o = lines[i].match(/^\d+[.)]\s+(.+)$/);
        if (orderedList ? o : u) {
          items.push(orderedList ? o![1] : u![1]);
          i += 1;
        } else {
          break;
        }
      }
      const ListTag = orderedList ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={`list-${key++}`}
          className={
            orderedList
              ? "list-decimal space-y-0.5 pl-5"
              : "list-disc space-y-0.5 pl-5"
          }
        >
          {items.map((item, idx) => (
            <li key={idx} className="break-words">
              {renderInline(item)}
            </li>
          ))}
        </ListTag>,
      );
      continue;
    }

    blocks.push(
      <p key={`p-${key++}`} className="whitespace-pre-wrap break-words">
        {renderInline(line)}
      </p>,
    );
    i += 1;
  }

  return <div className="space-y-1.5">{blocks}</div>;
}

function isTableSeparator(line: string | undefined) {
  if (!line) return false;
  return /^\s*\|?[\s:|-]+\|[\s:|-]+\|?\s*$/.test(line) && line.includes("-");
}

function splitRow(line: string) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function renderTable(tableLines: string[], key: number) {
  if (tableLines.length < 2) {
    return (
      <p key={`t-${key}`} className="whitespace-pre-wrap break-words">
        {tableLines.join("\n")}
      </p>
    );
  }
  const headers = splitRow(tableLines[0]);
  const body = tableLines.slice(2).map(splitRow);
  return (
    <div key={`t-${key}`} className="overflow-x-auto">
      <table className="w-full min-w-[240px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-border">
            {headers.map((h, i) => (
              <th key={i} className="px-2 py-1.5 font-semibold">
                {renderInline(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} className="border-b border-border/60">
              {headers.map((_, ci) => (
                <td key={ci} className="px-2 py-1.5 align-top">
                  {renderInline(row[ci] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderInline(line: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe =
    /(\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|`[^`]+`|\*\*[^*]+?\*\*|\*[^*]+?\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(line.slice(last, match.index));
    }
    const token = match[0];
    const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) {
      nodes.push(
        <a
          key={`a-${key}`}
          href={link[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:opacity-80"
        >
          {link[1]}
        </a>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`c-${key}`}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`b-${key}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`i-${key}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }
    key += 1;
    last = match.index + token.length;
  }

  if (last < line.length) {
    nodes.push(line.slice(last));
  }

  return nodes.length > 0 ? nodes : [line];
}
