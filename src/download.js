import { video } from "./core.js";
import { PDFDocument, rgb, PDFString } from "pdf-lib";
import capture from "html2canvas";

// Measure after font loading. Protect glyphs and equations at page boundaries,
// and keep short topics together when they fit on the next page.
function breaks(sheet, height) {
  const top = sheet.getBoundingClientRect().top;
  // Stop at the final content edge. Bottom padding alone can create a blank page.
  const note = sheet.querySelector(".sheet-note");
  const total = Math.ceil((note || sheet).getBoundingClientRect().bottom - top);

  const spans = [];
  function protect(rect) {
    if (rect.height > 0 && rect.height < height)
      spans.push([Math.round(rect.top - top), Math.round(rect.bottom - top)]);
  }
  for (const block of sheet.querySelectorAll(
    ".sheet-banner,.sheet-head,.sheet-note,.katex,h2,h4",
  ))
    protect(block.getBoundingClientRect());
  // Adjacent topics share a fractional boundary. Snap both ends identically.
  // Keep short callouts intact but allow long explanations to flow across pages.
  for (const block of sheet.querySelectorAll(".sheet-recall,li")) {
    const rect = block.getBoundingClientRect();
    if (rect.height <= height / 10) protect(rect);
  }
  for (const el of sheet.querySelectorAll(".sheet-topic")) {
    const rect = el.getBoundingClientRect();
    if (rect.height <= height / 10) protect(rect);
    else {
      const head = el.querySelector(".sheet-head").getBoundingClientRect();
      protect({
        top: rect.top,
        bottom: head.bottom + 22,
        height: head.bottom + 22 - rect.top,
      });
    }
  }
  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const r of range.getClientRects()) protect(r);
  }
  spans.sort((a, b) => b[0] - a[0]);
  const edges = [0];
  for (let start = 0; start < total;) {
    // Fit a few extra final lines without another sheet of paper.
    let end = total - start <= height * 1.04 ? total : start + height;
    if (end < total)
      for (const [a, b] of spans) {
        if (a > start && a < end && b > end) end = a;
      }
    edges.push(end);
    start = end;
  }
  return edges;
}

export async function download(sheet, title, onProgress) {
  sheet.classList.add("exporting");
  sheet.setAttribute("aria-hidden", "true");
  document.body.append(sheet);
  try {
    sheet.getBoundingClientRect();
    await document.fonts.ready;
    for (const el of sheet.querySelectorAll(".katex")) {
      const available = el.closest("p,li,h3,h4,article")?.clientWidth || 630;
      if (el.scrollWidth > available)
        el.style.fontSize = available / el.scrollWidth + "em";
    }
    // Reserve the bottom 40 PDF points for the footer and printer clearance.
    const contentWidth = 540;
    const sheetWidth = sheet.offsetWidth;
    const pageHeight = Math.floor(((810 - 40) * sheetWidth) / contentWidth);
    const edges = breaks(sheet, pageHeight);
    const anchor = sheet.querySelector(".sheet-video");
    const uri = video(anchor?.href);
    const box = anchor?.getBoundingClientRect(),
      origin = sheet.getBoundingClientRect();
    const pdf = await PDFDocument.create();
    pdf.setTitle(title);
    pdf.setCreator("Unique Exam Tricks");
    // Pay the DOM clone/layout cost once per bounded strip. Crop at the
    // measured integer edges so topics and formulas keep their page breaks.
    const batch =
      navigator.deviceMemory <= 2
        ? 1
        : matchMedia("(max-width: 760px)").matches
          ? 2
          : 4;
    for (let first = 1; first < edges.length;) {
      onProgress(first, edges.length - 1);
      const top = edges[first - 1];
      let last = Math.min(first + batch - 1, edges.length - 1);
      const renderStrip = () =>
        capture(sheet, {
          scale: 2,
          width: sheetWidth,
          height: edges[last] - top,
          y: top,
          logging: false,
          backgroundColor: "#ffffff",
        });
      let strip;
      try {
        strip = await renderStrip();
      } catch (error) {
        if (last === first) throw error;
        last = first;
        strip = await renderStrip();
      }
      try {
        for (let i = first; i <= last; i++) {
          if (i !== first) onProgress(i, edges.length - 1);
          const height = edges[i] - edges[i - 1];
          const canvas =
            first === last ? strip : document.createElement("canvas");
          if (canvas !== strip) {
            canvas.width = strip.width;
            canvas.height = height * 2;
            canvas
              .getContext("2d")
              .drawImage(
                strip,
                0,
                (edges[i - 1] - top) * 2,
                canvas.width,
                canvas.height,
                0,
                0,
                canvas.width,
                canvas.height,
              );
          }
          const blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.84),
          );
          canvas.width = canvas.height = 0;
          const image = await pdf.embedJpg(await blob.arrayBuffer());
          await image.embed();
          const page = pdf.addPage([595.28, 841.89]);
          const width = contentWidth * Math.min(1, pageHeight / height);
          const h = (height * width) / sheetWidth;
          page.drawImage(image, {
            x: 28 + (contentWidth - width) / 2,
            y: 810 - h,
            width,
            height: h,
          });
          // The page artwork is rasterized, so add a native PDF link on top.
          if (
            uri &&
            box &&
            box.top - origin.top >= edges[i - 1] &&
            box.top - origin.top < edges[i]
          ) {
            const scale = width / sheetWidth;
            const x =
              28 +
              (contentWidth - width) / 2 +
              (box.left - origin.left) * scale;
            const y = 810 - (box.bottom - origin.top - edges[i - 1]) * scale;
            const annotation = pdf.context.obj({
              Type: "Annot",
              Subtype: "Link",
              Rect: [
                x - 2,
                y - 2,
                x + box.width * scale + 2,
                y + box.height * scale + 2,
              ],
              Border: [0, 0, 0],
              A: { Type: "Action", S: "URI", URI: PDFString.of(uri) },
            });
            page.node.addAnnot(pdf.context.register(annotation));
          }
          page.drawLine({
            start: { x: 32, y: 33 },
            end: { x: 563, y: 33 },
            thickness: 0.6,
            color: rgb(0.8, 0.85, 0.89),
          });
          page.drawText("UNIQUE EXAM TRICKS", {
            x: 32,
            y: 17,
            size: 8,
            color: rgb(0.17, 0.31, 0.41),
          });
          page.drawText(i + " / " + (edges.length - 1), {
            x: 522,
            y: 17,
            color: rgb(0.06, 0.38, 0.38),
            size: 9,
          });
        }
      } finally {
        strip.width = strip.height = 0;
      }
      first = last + 1;
    }
    const url = URL.createObjectURL(
      new Blob([await pdf.save()], { type: "application/pdf" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download =
      (title
        .replace(/[^\p{L}\p{N}\p{M}_ -]/gu, "")
        .slice(0, 76)
        .trim() || "Study notes") + ".pdf";
    link.textContent = "Save PDF";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 120000);
    return link;
  } finally {
    sheet.remove();
  }
}
