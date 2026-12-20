import { MAX_CONTENT_CHARS } from "./document-schema";

// Browser-only: call from an event handler, never during render or on the server.

const MAX_PDF_PAGES = 40;

function clean(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CONTENT_CHARS);
}

async function fromPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const parts: string[] = [];
  let length = 0;
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PDF_PAGES); n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
    parts.push(text);
    length += text.length;
    if (length > MAX_CONTENT_CHARS) break;
  }
  await task.destroy();
  return parts.join("\n\n");
}

async function fromDocx(file: File): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}

/** Returns the readable text of a file, or "" when the format has no text we can read. */
export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return clean(await fromPdf(file));
  if (name.endsWith(".docx")) return clean(await fromDocx(file));
  if (file.type.startsWith("text/") || /\.(txt|md|csv)$/.test(name)) return clean(await file.text());
  return "";
}
