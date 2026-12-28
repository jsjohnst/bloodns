"use strict";
/* Shell commands get a prompt, and every block gets a button that copies it. The prompts are drawn by the style sheet,
   so they are never copied. Lines that continue a command get "> ", as in a shell. */
function addPrompts(pre) {
  const lines = pre.textContent.replace(/\n$/, "").split("\n");
  let quote = "", goesOn = false, end = "";
  pre.replaceChildren(...lines.flatMap((line, i) => {
    const span = document.createElement("span");
    span.textContent = line;
    if (end) {
      span.className = "more";
      if (line.trim() === end) end = "";
      return i ? ["\n", span] : [span];
    }
    if (goesOn) span.className = "more";
    else if (line.trim() && !line.trim().startsWith("#")) span.className = "command";
    if (span.className) {
      for (let j = 0; j < line.length; j++) {
        const c = line[j];
        if (c === "\\" && quote !== "'") j++;
        else if (quote) { if (c === quote) quote = ""; }
        else if (c === "'" || c === '"') quote = c;
        else if (c === "#" && /\s/.test(line[j - 1] ?? " ")) break;
      }
      goesOn = !!quote || line.endsWith("\\");
      end = line.match(/<<\s*'?(\w+)/)?.[1] ?? "";
    }
    return i ? ["\n", span] : [span];
  }));
}
for (const pre of document.querySelectorAll(".language-sh pre, pre.sh, .page pre, pre.copy")) {
  const text = pre.textContent.replace(/\n$/, "");
  if (pre.matches(".language-sh pre, pre.sh")) addPrompts(pre);
  const box = document.createElement("div"), button = document.createElement("button");
  box.className = "pre";
  button.textContent = "Copy";
  button.onclick = async () => {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
    setTimeout(() => button.textContent = "Copy", 1500);
  };
  pre.replaceWith(box);
  box.append(pre, button);
}
