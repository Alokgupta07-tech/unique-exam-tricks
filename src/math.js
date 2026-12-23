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
    // Some plain-text tutor replies double-escape TeX commands. Leave
    // array/matrix row separators and ordinary non-math prose untouched.
    preProcess(math) {
      if (/\\begin\s*\{/.test(math)) return math;
      return math.replace(
        /(^|[^\\])\\\\(?=((?:d|t)?frac|times|div|text|mathrm|mathbf|sqrt|cdot|left|right|approx|leq|geq|neq|pi|theta|alpha|beta|gamma|Delta|mu|sin|cos|tan|log|ln|sum|int|infty|pm|vec|hat|circ|overline|boxed|quad)\b)/g,
        "$1\\",
      );
    },
    throwOnError: false,
    trust: false,
    maxExpand: 300,
    maxSize: 12,
    ignoredClasses: ["student", "katex"],
  });
}
