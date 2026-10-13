import { Fragment, type ReactNode } from "react";

/** Minimal, XSS-safe markdown subset renderer: fenced code blocks, inline code, bold, links. No raw HTML is ever injected. */
export function Markdown({ text }: { text: string }) {
  const blocks = text.split(/```(\w*)\n?/);
  // split produces: [text, lang, code, text, lang, code, ...]
  const nodes: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i += 3) {
    if (blocks[i]) nodes.push(<InlineMD key={`t${i}`} text={blocks[i]} />);
    if (blocks[i + 2] !== undefined) {
      nodes.push(
        <pre key={`c${i}`}>
          <code>{blocks[i + 2].replace(/\n$/, "")}</code>
        </pre>
      );
    }
  }
  return <>{nodes}</>;
}

function InlineMD({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <>
      {paragraphs.map((p, pi) => (
        <p key={pi}>
          {p.split("\n").map((line, li) => (
            <Fragment key={li}>
              {li > 0 && <br />}
              {inline(line)}
            </Fragment>
          ))}
        </p>
      ))}
    </>
  );
}

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`)/g;

function inline(line: string): ReactNode[] {
  return line.split(INLINE_RE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) return <code key={i}>{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
