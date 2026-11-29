/**
 * Parses inline markdown:
 * - **bold** -> <strong>
 * - *italic* -> <em>
 * - `code` -> <code>
 */
function renderInline(text) {
  if (!text) return null;

  // Pattern matches **bold**, *italic*, and `code`
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(regex);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-slate-800 dark:text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * Parses markdown table rows:
 * | Col 1 | Col 2 |
 * | :--- | :--- |
 * | Val 1 | Val 2 |
 */
function parseTableRows(rows) {
  if (!rows || rows.length === 0) return null;

  const parsed = rows.map((r) => {
    const trimmed = r.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map((cell) => cell.trim());
  });

  if (parsed.length === 0) return null;

  const header = parsed[0];
  let bodyRows = parsed.slice(1);

  // If second row is a markdown separator (e.g. :---, ---), skip it
  if (bodyRows.length > 0 && bodyRows[0].every((cell) => /^:?-+:?$/.test(cell.replace(/\s+/g, "")))) {
    bodyRows = bodyRows.slice(1);
  }

  return { header, rows: bodyRows };
}

/**
 * Production-ready, zero-dependency Markdown Renderer for Career Guides.
 * Renders headings (##, ###, ####), lists, blockquotes, horizontal rules,
 * responsive markdown tables, code blocks, and formatted paragraphs.
 */
export default function MarkdownRenderer({ content }) {
  if (!content) return null;

  const lines = content.split("\n");
  const elements = [];
  let currentList = null; // { type: 'ul' | 'ol', items: [] }
  let tableBuffer = [];
  let codeBuffer = null; // { lang: string, lines: [] }

  const flushList = () => {
    if (!currentList) return;
    const ListTag = currentList.type;
    const items = currentList.items;
    const key = `list-${elements.length}`;

    if (ListTag === "ul") {
      elements.push(
        <ul key={key} className="space-y-2 my-4 pl-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start space-x-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 mt-2 shrink-0"></span>
              <span className="flex-1">{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
    } else {
      elements.push(
        <ol key={key} className="space-y-2 my-4 pl-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start space-x-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-blue-600 dark:text-blue-400 font-mono text-xs shrink-0 mt-0.5">
                {idx + 1}.
              </span>
              <span className="flex-1">{renderInline(item)}</span>
            </li>
          ))}
        </ol>
      );
    }
    currentList = null;
  };

  const flushTable = () => {
    if (tableBuffer.length === 0) return;
    const tableData = parseTableRows(tableBuffer);
    const key = `table-${elements.length}`;
    tableBuffer = [];

    if (!tableData) return;

    elements.push(
      <div key={key} className="overflow-x-auto my-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 shadow-xs backdrop-blur-xs">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm text-left">
          <thead className="bg-slate-50/90 dark:bg-slate-800/80 font-bold text-slate-900 dark:text-white">
            <tr>
              {tableData.header.map((col, idx) => (
                <th key={idx} className="px-4 py-3.5 tracking-tight border-b border-slate-200/80 dark:border-slate-800">
                  {renderInline(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {tableData.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={rIdx % 2 === 0 ? "bg-white/40 dark:bg-slate-900/30 hover:bg-blue-50/30 dark:hover:bg-slate-800/40 transition-colors" : "bg-slate-50/40 dark:bg-slate-800/20 hover:bg-blue-50/30 dark:hover:bg-slate-800/40 transition-colors"}
              >
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-4 py-3 text-slate-700 dark:text-slate-300 leading-normal align-top">
                    {renderInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const flushCode = () => {
    if (!codeBuffer) return;
    const key = `code-${elements.length}`;
    const codeText = codeBuffer.lines.join("\n");
    elements.push(
      <div key={key} className="my-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 text-xs font-mono shadow-sm">
        {codeBuffer.lang && (
          <div className="px-4 py-1.5 bg-slate-900 border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            {codeBuffer.lang}
          </div>
        )}
        <pre className="p-4 overflow-x-auto leading-relaxed">
          <code>{codeText}</code>
        </pre>
      </div>
    );
    codeBuffer = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    // Check for code fence
    if (line.startsWith("```")) {
      flushList();
      flushTable();
      if (codeBuffer) {
        // End of code block
        flushCode();
      } else {
        // Start of code block
        const lang = line.slice(3).trim();
        codeBuffer = { lang, lines: [] };
      }
      continue;
    }

    if (codeBuffer) {
      codeBuffer.lines.push(rawLine);
      continue;
    }

    // Check for table rows (lines starting and ending with '|')
    if (line.startsWith("|") && line.endsWith("|")) {
      flushList();
      tableBuffer.push(line);
      continue;
    } else if (tableBuffer.length > 0) {
      flushTable();
    }

    // Empty line: flush list
    if (!line) {
      flushList();
      continue;
    }

    // Horizontal Rule
    if (line === "---" || line === "***") {
      flushList();
      elements.push(
        <hr key={`hr-${elements.length}`} className="my-8 border-slate-200/90 dark:border-slate-800" />
      );
      continue;
    }

    // Heading 2: ## Heading
    if (line.startsWith("## ")) {
      flushList();
      elements.push(
        <h2
          key={`h2-${elements.length}`}
          className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight pt-6 pb-2 mt-4"
        >
          {renderInline(line.slice(3))}
        </h2>
      );
      continue;
    }

    // Heading 3: ### Heading
    if (line.startsWith("### ")) {
      flushList();
      elements.push(
        <h3
          key={`h3-${elements.length}`}
          className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight pt-5 pb-1 mt-3"
        >
          {renderInline(line.slice(4))}
        </h3>
      );
      continue;
    }

    // Heading 4: #### Heading
    if (line.startsWith("#### ")) {
      flushList();
      elements.push(
        <h4
          key={`h4-${elements.length}`}
          className="text-sm sm:text-base font-bold text-blue-900 dark:text-blue-300 tracking-tight pt-3 pb-0.5 mt-2"
        >
          {renderInline(line.slice(5))}
        </h4>
      );
      continue;
    }

    // Blockquote: > Quote
    if (line.startsWith("> ")) {
      flushList();
      elements.push(
        <blockquote
          key={`quote-${elements.length}`}
          className="border-l-4 border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 p-4 my-4 rounded-r-2xl text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed italic shadow-2xs"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
      continue;
    }

    // Unordered List Item: - item or * item
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const itemText = line.slice(2);
      if (currentList && currentList.type === "ul") {
        currentList.items.push(itemText);
      } else {
        flushList();
        currentList = { type: "ul", items: [itemText] };
      }
      continue;
    }

    // Ordered List Item: 1. item
    const olMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (olMatch) {
      const itemText = olMatch[2];
      if (currentList && currentList.type === "ol") {
        currentList.items.push(itemText);
      } else {
        flushList();
        currentList = { type: "ol", items: [itemText] };
      }
      continue;
    }

    // Standard Paragraph
    flushList();
    elements.push(
      <p
        key={`p-${elements.length}`}
        className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed my-2.5 font-sans"
      >
        {renderInline(line)}
      </p>
    );
  }

  flushList();
  flushTable();
  flushCode();

  return <div className="space-y-1">{elements}</div>;
}
