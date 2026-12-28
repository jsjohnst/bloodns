"use strict";
const $ = id => document.getElementById(id);
const main = $("main");
const link = (href, text) => Object.assign(document.createElement("a"), { href, textContent: text });
const item = (...nodes) => { const li = document.createElement("li"); li.append(...nodes); return li; };

/* On a phone the list of pages starts closed. */
if (matchMedia("(max-width: 56rem)").matches) document.querySelector(".side details").open = false;

/* Links to headings, and the list of them beside the page. */
const headings = [...main.querySelectorAll("h2[id]")];
if (headings.length > 1) {
  const list = document.createElement("ul"), title = document.createElement("p");
  title.textContent = "On this page";
  list.append(...headings.map(h => item(link("#" + h.id, h.textContent))));
  $("here").append(title, list);
  $("here").hidden = false;
}
for (const h of main.querySelectorAll("h2[id], h3[id]")) {
  const a = link("#" + h.id, "#");
  a.className = "anchor";
  a.setAttribute("aria-label", "Link to " + h.textContent);
  h.append(a);
}

/* Screenshots follow the color scheme. */
const dark = matchMedia("(prefers-color-scheme: dark)");
const matchShots = () => { for (const img of main.querySelectorAll('img[src$=".webp"]')) img.src = img.src.replace(/(-dark)?\.webp$/, dark.matches ? "-dark.webp" : ".webp"); };
matchShots();
dark.onchange = matchShots;

for (const pre of main.querySelectorAll("pre")) {
  const box = document.createElement("div"), button = document.createElement("button");
  box.className = "pre";
  button.textContent = "Copy";
  button.onclick = async () => {
    await navigator.clipboard.writeText(pre.innerText.replace(/\n$/, ""));
    button.textContent = "Copied";
    setTimeout(() => button.textContent = "Copy", 1500);
  };
  pre.replaceWith(box);
  box.append(pre, button);
}

/* Search: every word must be in a section. Headings count for more. */
let sections = null;
async function loadSections() {
  const pages = await (await fetch($("search").dataset.index)).json();
  sections = pages.flatMap(p => p.text.split("§").map((part, i) => {
    const [heading, text] = i ? part.split("¶") : ["", part];
    const id = heading.trim().toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-");
    return { page: p.title, heading: heading.trim(), text: text || "", url: p.url + (id ? "#" + id : "") };
  }));
}
$("search").onfocus = () => { if (!sections) loadSections().then(search, () => {}); };
function search() {
  const words = $("search").value.toLowerCase().split(/\s+/).filter(Boolean);
  $("found").hidden = !words.length;
  $("pages").hidden = !!words.length;
  if (!words.length || !sections) return;
  const found = [];
  for (const s of sections) {
    const title = (s.page + " " + s.heading).toLowerCase(), text = s.text.toLowerCase();
    if (!words.every(w => title.includes(w) || text.includes(w))) continue;
    found.push([words.reduce((n, w) => n + (title.includes(w) ? 10 : 0) + Math.min(text.split(w).length - 1, 5), 0), s]);
  }
  found.sort((a, b) => b[0] - a[0]);
  $("found").replaceChildren(...found.slice(0, 12).map(([, s]) => {
    const a = link(s.url, s.heading || s.page);
    if (s.heading) a.append(Object.assign(document.createElement("small"), { textContent: s.page }));
    return item(a);
  }));
  if (!found.length) $("found").append(item("Nothing found"));
}
$("search").oninput = search;
