import "./creation.css";

const scene = `<svg class="making-art" viewBox="0 0 360 160" aria-hidden="true">
<defs><linearGradient id="screenInk" x2="1" y2="1"><stop stop-color="#8773ff"/><stop offset="1" stop-color="#362699"/></linearGradient></defs>
<g fill="#937aff"><path d="M50 15q0 12 12 12-12 0-12 12 0-12-12-12 12 0 12-12M318 99q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10"/><circle cx="158" cy="125" r="3"/><circle cx="194" cy="31" r="3"/></g>
<g transform="rotate(-7 91 82)"><g class="making-float">
<rect x="31" y="42" width="120" height="86" rx="16" fill="#31247d"/>
<rect x="31" y="37" width="120" height="86" rx="16" fill="url(#screenInk)" stroke="#a59aff" stroke-width="2"/>
<circle cx="91" cy="75" r="21" fill="white"/><path d="M86 65L102 75 86 85Z" fill="#6048dd"/>
<path d="M48 108H134" stroke="#ac9bff" stroke-width="4" stroke-linecap="round"/><path class="making-line" d="M48 108H134" stroke="#72f9dc" stroke-width="4" stroke-linecap="round"/>
</g></g>
<path class="making-flow" d="M156 80 Q180 56 210 80" fill="none" stroke="#7054e4" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 12"/>
<g transform="rotate(7 262 80)"><g class="making-paper">
<rect x="224" y="30" width="89" height="116" rx="11" fill="#ad9aff"/>
<rect x="214" y="22" width="89" height="116" rx="11" fill="white" stroke="#d9d1ff" stroke-width="2"/>
<rect x="227" y="37" width="40" height="9" rx="4" fill="#6346d4"/>
<path stroke="#ffdf83" stroke-width="11" d="M225 74H280"/>
<path stroke="#857cae" stroke-width="4" stroke-linecap="round" d="M229 60H287M229 74H274M229 88H282"/>
<path class="making-line" stroke="#6553cd" stroke-width="4" stroke-linecap="round" d="M229 102H288"/>
<g class="making-pencil"><path d="M240 104l4-15 46-46q10-1 11 11l-46 46Z" fill="#ffa742"/><path d="M244 89l11 11-15 4Z" fill="#393262"/><path d="M285 48l11 11" stroke="#fff" stroke-width="4"/></g>
</g></g></svg>`;

export function creation(hi, videoMode = true) {
  const panel = document.createElement("dialog"),
    chip = document.createElement("button");
  panel.className = "making";
  chip.className = "making-chip";
  chip.hidden = true;
  panel.setAttribute("aria-label", hi ? "अध्ययन सामग्री" : "Study material");
  panel.setAttribute("data-html2canvas-ignore", "");
  chip.setAttribute("data-html2canvas-ignore", "");
  panel.innerHTML = `<div class="making-sky"><button type="button" class="making-hide">${hi ? "छोटा करें" : "Minimize"} ﹣</button>${scene}</div>
 <div class="making-body"><strong></strong><div class="making-meter" aria-hidden="true"><i></i></div><div role="status"></div><small>${hi ? "काम पूरा होने तक यह टैब खुला रखें।" : "Keep this tab open until the work is done."}</small></div>`;
  const meter = panel.querySelector("i"),
    status = panel.querySelector('[role="status"]');
  let currentDetail = "";
  function update(title, detail = "", n = 0, total = 0) {
    panel.querySelector("strong").textContent = title;
    chip.textContent = title + (total ? " · " + n + "/" + total : "");
    currentDetail = detail;
    status.textContent = detail;
    meter.style.width = total && n > 1 ? (100 * (n - 1)) / total + "%" : "";
    meter.classList.toggle("moving", !total || n === 1);
  }
  panel.querySelector("button").onclick = () => panel.close();
  panel.onclose = () => {
    if (panel.isConnected) chip.hidden = false;
  };
  chip.onclick = () => {
    chip.hidden = true;
    panel.showModal();
  };
  document.body.append(panel, chip);
  update(
    videoMode
      ? hi
        ? "वीडियो पढ़ रहे हैं…"
        : "Reading your video…"
      : hi
        ? "PDF बना रहे हैं…"
        : "Preparing your PDF…",
  );
  panel.showModal();
  return {
    section(n, total, review = false) {
      update(
        review
          ? hi
            ? "विषय जाँच रहे हैं…"
            : "Checking topic coverage…"
          : hi
            ? "नोट्स बना रहे हैं…"
            : "Writing your notes…",
        (hi ? "भाग " : "Section ") + n + " / " + total,
        n,
        total,
      );
    },
    resume() {
      status.textContent = currentDetail;
    },
    wait(seconds, retry) {
      status.textContent =
        (retry
          ? hi
            ? "फिर कोशिश करेंगे · "
            : "Retrying automatically in "
          : hi
            ? "अगला अनुरोध · "
            : "Next request in ") +
        seconds +
        (hi ? " सेकंड" : "s");
    },
    page(n, total) {
      update(
        hi ? "PDF बना रहे हैं…" : "Preparing your PDF…",
        total ? (hi ? "पृष्ठ " : "Page ") + n + " / " + total : "",
        n,
        total,
      );
    },
    finish() {
      panel.close();
      panel.remove();
      chip.remove();
    },
  };
}
