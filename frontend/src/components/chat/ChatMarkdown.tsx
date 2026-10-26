"use client";

import type { ReactNode } from "react";

/** Renderiza Markdown liviano de Gemini: **negrita**, *cursiva* y saltos de línea. */
export function ChatMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");

  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        if (!line.trim()) {
          return <div key={`br-${index}`} className="h-1.5" aria-hidden />;
        }
        return (
          <p key={`line-${index}`} className="whitespace-pre-wrap break-words">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}

function renderInline(line: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // **bold** primero, luego *italic* simple
  const tokenRe = /(\*\*[^*]+?\*\*|\*[^*]+?\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(line.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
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
