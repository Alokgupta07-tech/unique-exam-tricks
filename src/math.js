import renderMath from "katex/contrib/auto-render";
import "katex/dist/katex.min.css";
export function typeset(element) {
  renderMath(element, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
      { left: "$", right: "$", display: false },
    ],
    throwOnError: false,
    trust: false,
    maxExpand: 300,
    maxSize: 12,
    ignoredClasses: ["student", "katex"],
  });
}
