// ===== v2 덱 동작: 화면 맞춤, 이동, 표지 글자 반응, 크롬 빛 =====
(() => {
  const deck = document.querySelector(".deck");
  const slides = [...deck.querySelectorAll(".slide")];
  let cur = -1;

  const fit = () => deck.style.setProperty("--s", Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener("resize", fit);
  fit();

  const tocI = slides.findIndex((s) => s.classList.contains("toc")); // 목차 장 (CONTENTS 버튼·C 키)

  // 최소 UI
  const arrow = `<svg viewBox="0 0 24 24"><path d="M3 12h18M14.5 5.5 21 12l-6.5 6.5"/></svg>`; // 오른쪽 화살표 (이전은 CSS로 뒤집음)
  const ui = document.createElement("div");
  ui.className = "ui";
  ui.innerHTML = `<button class="fs ct" title="목차로 (C)">CONTENTS</button><button class="fs" title="전체화면">FULL</button><button class="pv" title="이전 장">${arrow}</button><span class="no"></span><button class="nx" title="다음 장">${arrow}</button>`;
  deck.appendChild(ui);
  ui.querySelector(".pv").onclick = () => go(cur - 1);
  ui.querySelector(".nx").onclick = () => go(cur + 1);
  
  ui.querySelector(".ct").onclick = () => go(tocI);
  ui.querySelector(".fs:not(.ed):not(.ct)").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  addEventListener("keydown", (e) => {
    if (document.activeElement?.isContentEditable) return; // 편집 중에는 장 이동 안 함
    if (["ArrowRight", "PageDown", " "].includes(e.key)) go(cur + 1);
    if (["ArrowLeft", "PageUp"].includes(e.key)) go(cur - 1);
    if (e.code === "KeyC" && !e.ctrlKey && !e.metaKey && !e.altKey) go(tocI);
  });
  // #번호 또는 #이름(data-name, 예: #echoturtle) → 장 위치
  const hashIndex = () => {
    const h = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    const named = slides.findIndex((s) => s.dataset.name === h);
    if (named >= 0) return named;
    return Math.max(0, (parseInt(h) || 1) - 1);
  };
  addEventListener("hashchange", () => go(hashIndex()));

  // 좌우 가장자리(96px): 커서가 ← → 동그라미로 바뀌고, 클릭하면 이전/다음 장
  const ecur = document.createElement("div");
  ecur.className = "ecur";
  ecur.innerHTML = arrow;
  document.body.appendChild(ecur);
  const edgeDir = (e) => { // -1 이전, 1 다음, 0 해당 없음
    if (deck.classList.contains("mdl-on") || document.body.classList.contains("editing")) return 0;
    if (e.target.closest?.("a, button, .vplay, [data-open], [data-k], .edit-bar")) return 0;
    const r = deck.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return 0;
    const x = ((e.clientX - r.left) / r.width) * 1920;
    const d = x < 96 ? -1 : x > 1824 ? 1 : 0;
    return cur + d < 0 || cur + d >= slides.length ? 0 : d;
  };
  const edgeOff = () => document.documentElement.classList.remove("edge");
  const edgeMove = (e) => {
    const d = e.pointerType === "mouse" ? edgeDir(e) : 0;
    document.documentElement.classList.toggle("edge", d !== 0);
    if (!d) return;
    ecur.classList.toggle("prev", d < 0);
    ecur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  };
  addEventListener("pointermove", edgeMove);
  document.documentElement.addEventListener("pointerleave", edgeOff);
  addEventListener("keydown", edgeOff);
  addEventListener("click", (e) => {
    if (!String(getSelection()).trim()) { const d = edgeDir(e); if (d) go(cur + d); }
    edgeMove(e); // 첫 장·마지막 장에 닿으면 원래 커서로
  });

  // 영상 클릭 재생/일시정지
  deck.querySelectorAll("video").forEach((v) => {
    const f = v.parentElement; f.classList.add("vplay");
    f.addEventListener("click", (e) => { e.stopPropagation(); if (v.paused) { v.play().catch(() => {}); } else v.pause(); });
    v.addEventListener("play", () => f.classList.add("playing"));
    v.addEventListener("pause", () => f.classList.remove("playing"));
  });

  // 전환형 목록(구현 사항 시안 D·E): data-k 항목에 오버/클릭 → 같은 묶음의 data-p 화면 교체
  const swSet = (g, k) => {
    g.querySelectorAll("[data-k],[data-p]").forEach((el) => el.classList.toggle("act", (el.dataset.k || el.dataset.p) === k));
    g.querySelectorAll("[data-p]:not(.act) video").forEach((v) => { if (!v.paused || v.currentTime > 0) { v.pause(); v.load(); v.parentElement.classList.remove("playing"); } });
    g.querySelectorAll("[data-p].act video[autoplay]").forEach((v) => v.play().catch(() => {})); // GIF처럼 다시 재생
  };
  deck.querySelectorAll("[data-sw]").forEach((g) => {
    g.querySelectorAll("[data-k]").forEach((b) => {
      const on = () => swSet(g, b.dataset.k);
      if (!b.classList.contains("tb")) b.addEventListener("mouseenter", on);
      b.addEventListener("click", on); b.addEventListener("focus", on);
    });
  });
  // 상세 팝업: data-open 항목 클릭 → 같은 장의 팝업을 해당 탭으로 열기
  const closeMdl = () => { deck.querySelectorAll(".mdl.open").forEach((m) => m.classList.remove("open")); deck.classList.remove("mdl-on"); };
  deck.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => {
    const m = b.closest(".slide").querySelector(".mdl"); if (!m) return;
    swSet(m, b.dataset.open); m.classList.add("open"); deck.classList.add("mdl-on");
  }));
  deck.querySelectorAll(".mdl").forEach((m) => { m.querySelector(".bg").onclick = closeMdl; m.querySelector(".x").onclick = closeMdl; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeMdl(); });

  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    slides.forEach((s, k) => s.classList.toggle("on", k === i));
    cur = i;
    closeMdl();
    const s = slides[i];
    deck.classList.toggle("is-dark", s.classList.contains("dark"));
    ui.querySelector(".ct").hidden = i <= tocI; // 목차 뒤 장에서만 보임
    // 영상: 지금 장의 영상만 재생
    // 영상: 클릭해야 재생, 장을 떠나면 멈추고 썸네일로 되돌림
    deck.querySelectorAll("video").forEach((v) => { if (!s.contains(v) && (v.currentTime > 0 || !v.paused)) { v.pause(); v.load(); v.parentElement.classList.remove("playing"); } });
    ui.querySelector(".no").innerHTML = `<b>${String(i + 1).padStart(2, "0")}</b> / ${String(slides.length).padStart(2, "0")}`;
    if (location.hash !== "#" + (i + 1)) history.replaceState(null, "", "#" + (i + 1));
    // 표지 글자: 등장 애니메이션이 끝난 뒤 마우스 반응 켜기
    s.querySelectorAll(".word").forEach((w) => {
      w.classList.remove("ready");
      clearTimeout(w._t);
      w._t = setTimeout(() => w.classList.add("ready"), 1900);
    });
  }

  // 에코터틀 표지: 소나 링이 마우스를 따라가고, 사진이 살짝 반대로 움직임
  deck.querySelectorAll(".etc").forEach((sec) => {
    const photo = sec.querySelector(".etc-photo"), img = photo.querySelector("img");
    let tx = 1139, ty = 590, cx = tx, cy = ty, ox = 0, oy = 0, tox = 0, toy = 0;
    sec.addEventListener("mousemove", (e) => {
      const r = sec.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 1672, y = ((e.clientY - r.top) / r.height) * 941;
      if (x > 720) { tx = x; ty = y; }
      tox = -((x / 1672) - .5) * 24; toy = -((y / 941) - .5) * 16;
    });
    sec.addEventListener("mouseleave", () => { tx = 1139; ty = 590; tox = toy = 0; });
    (function tick() {
      if (sec.classList.contains("on")) {
        cx += (tx - cx) * .08; cy += (ty - cy) * .08; ox += (tox - ox) * .06; oy += (toy - oy) * .06;
        photo.style.setProperty("--mx", cx.toFixed(1) + "px"); photo.style.setProperty("--my", cy.toFixed(1) + "px");
        img.style.setProperty("--ox", ox.toFixed(2) + "px"); img.style.setProperty("--oy", oy.toFixed(2) + "px");
      }
      requestAnimationFrame(tick);
    })();
  });

  // "Portfolio" 글자를 한 글자씩 나누고, 가로폭에 꽉 맞게 크기 조정
  deck.querySelectorAll(".word").forEach((w) => {
    const text = w.textContent.trim();
    w.innerHTML = [...text].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("");
    const target = 1920 - 2 * 96 + 20;
    w.style.fontSize = "100px";
    const width = w.scrollWidth;
    w.style.fontSize = (100 * target) / width + "px";
  });

  // 마우스: 가까운 글자가 살짝 떠오름 + 검은 표지 빛 이동
  let mx = -9999, my = 0;
  deck.addEventListener("mousemove", (e) => {
    const r = deck.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 1920;
    my = ((e.clientY - r.top) / r.height) * 1080;
  });
  deck.addEventListener("mouseleave", () => (mx = -9999));
  let hx = 40;
  (function loop() {
    const s = slides[cur];
    if (s) {
      s.querySelectorAll(".word.ready span").forEach((sp) => {
        const b = sp.getBoundingClientRect(), r = deck.getBoundingClientRect();
        const cx = ((b.left + b.width / 2 - r.left) / r.width) * 1920;
        const d = Math.abs(cx - mx);
        const lift = my > 520 ? Math.max(0, 1 - d / 260) * -34 : 0; // 글자 줄 근처일 때만
        sp.style.setProperty("--ly", lift.toFixed(1) + "px");
      });
      const tx = mx < 0 ? 40 : (mx / 1920) * 100;
      hx += (tx - hx) * 0.06;
      s.style.setProperty("--hx", hx.toFixed(2) + "%");
    }
    requestAnimationFrame(loop);
  })();

  document.fonts.ready.then(() => {
    // 폰트가 늦게 오면 크기를 다시 잼
    deck.querySelectorAll(".word").forEach((w) => {
      w.style.fontSize = "100px";
      w.style.fontSize = (100 * (1920 - 2 * 96 + 20)) / w.scrollWidth + "px";
      // 크롬 빛 그라데이션이 글자마다 끊기지 않고 단어 전체에 이어지도록
      w.querySelectorAll("span").forEach((sp) => {
        sp.style.setProperty("--W", w.scrollWidth + "px");
        sp.style.setProperty("--ox", sp.offsetLeft + "px");
      });
    });
    go(hashIndex());
  });
  window.__deck = { go };
})();
