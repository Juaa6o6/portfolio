// ===== 편집 모드 =====
// E 키(또는 오른쪽 위 EDIT 버튼)로 켜고 끔. 켜면 글자를 클릭해서 바로 고칠 수 있음.
// Ctrl+S 또는 [저장]을 누르면 원본 HTML에서 고친 글자만 바꿔 파일에 저장 (tools/serve.py 필요).
// ※ deck.js보다 먼저 불러와야 함: deck.js가 글자를 쪼개기 전의 원래 구조를 기억해 둠.
(() => {
  const FILE = location.pathname.replace(/^\//, ""); // 예: v2/index.html
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

  // 글자를 직접 가진 가장 바깥 요소들을 문서 순서대로 모음 (원본과 같은 규칙으로 다시 찾을 수 있게)
  function collect(root) {
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (c.tagName === "SCRIPT" || c.tagName === "STYLE") continue;
        if (hasText(c)) out.push(c);
        else walk(c);
      }
    };
    walk(root);
    return out;
  }

  const deck = document.querySelector(".deck");
  const items = collect(deck);
  items.forEach((el, i) => (el.dataset.eidx = i));
  const edited = new Set();
  let on = false;

  const bar = document.createElement("div");
  bar.className = "edit-bar";
  bar.innerHTML = `<b>편집 모드</b><span>글자를 클릭해 고치세요</span><span class="st"></span>
    <button class="sv">저장 (Ctrl+S)</button><button class="ex">끝내기 (Esc)</button>`;
  document.body.appendChild(bar);
  const st = bar.querySelector(".st");

  const css = document.createElement("style");
  css.textContent = `
    .edit-bar{position:fixed;left:50%;bottom:18px;transform:translate(-50%,140%);z-index:999;display:flex;gap:14px;align-items:center;
      background:#111;color:#fff;font:500 14px Paperozi,system-ui;padding:10px 12px 10px 18px;border-radius:99px;box-shadow:0 10px 40px rgba(0,0,0,.3);transition:transform .4s cubic-bezier(.2,.8,.2,1)}
    body.editing .edit-bar{transform:translate(-50%,0)}
    .edit-bar span{color:#aaa}.edit-bar .st{color:#7dd3a0;min-width:80px}
    .edit-bar button{background:#fff;color:#111;border-radius:99px;padding:7px 14px;font-weight:700}
    .edit-bar .ex{background:#333;color:#fff}
    body.editing [data-eidx]{outline:1px dashed rgba(64,140,255,.55);outline-offset:4px;cursor:text}
    body.editing [data-eidx]:hover{outline:2px solid #408cff}
    body.editing [data-eidx].edited{outline:2px solid #f5a524}
    body.editing [data-eidx]:focus{outline:2px solid #408cff;background:rgba(64,140,255,.08)}`;
  document.head.appendChild(css);

  function toggle(v = !on) {
    on = v;
    document.body.classList.toggle("editing", on);
    items.forEach((el) => (on ? el.setAttribute("contenteditable", "true") : el.removeAttribute("contenteditable")));
    if (!on) document.activeElement?.blur();
    st.textContent = edited.size ? `고친 곳 ${edited.size}` : "";
  }
  // Enter는 줄바꿈(<br>)으로: 기본 동작은 <div>를 만들어 레이아웃을 깨뜨림
  items.forEach((el) => el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && on) { e.preventDefault(); document.execCommand("insertLineBreak"); }
  }));
  items.forEach((el) => el.addEventListener("input", () => {
    edited.add(el);
    el.classList.add("edited");
    st.textContent = `고친 곳 ${edited.size} · 저장 안 됨`;
  }));

  async function save() {
    if (!edited.size) return (st.textContent = "고친 곳 없음");
    st.textContent = "저장 중…";
    try {
      const src = await (await fetch(location.pathname, { cache: "no-store" })).text();
      const doc = new DOMParser().parseFromString(src, "text/html");
      const orig = collect(doc.querySelector(".deck"));
      if (orig.length !== items.length) throw new Error("원본 구조가 달라졌어요. 새로고침 후 다시 고쳐 주세요.");
      edited.forEach((el) => {
        const o = orig[+el.dataset.eidx];
        if (el.classList.contains("word")) o.textContent = el.textContent; // 쪼개진 글자는 글자만
        else {
          const c = el.cloneNode(true);
          c.querySelectorAll("[contenteditable]").forEach((x) => x.removeAttribute("contenteditable"));
          o.innerHTML = c.innerHTML;
        }
      });
      const html = "<!doctype html>\n" + doc.documentElement.outerHTML + "\n";
      const r = await fetch("/__save?file=" + encodeURIComponent(FILE), { method: "PUT", body: html });
      if (!r.ok) throw new Error(r.status + " " + r.statusText);
      edited.forEach((el) => el.classList.remove("edited"));
      edited.clear();
      st.textContent = "저장됨 ✓";
    } catch (e) {
      st.textContent = "저장 실패: " + e.message;
    }
  }

  bar.querySelector(".sv").onclick = save;
  bar.querySelector(".ex").onclick = () => toggle(false);
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && on) { e.preventDefault(); save(); return; }
    if (e.key === "Escape" && on) { toggle(false); return; }
    if (e.key.toLowerCase() === "e" && !document.activeElement?.isContentEditable && !e.ctrlKey && !e.metaKey) toggle();
  });
  addEventListener("beforeunload", (e) => { if (edited.size) e.preventDefault(); });
  window.__edit = { toggle, save };
  if (new URLSearchParams(location.search).has("edit")) addEventListener("load", () => toggle(true));
})();
