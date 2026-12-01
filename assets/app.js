/* 콩 비서실 현황판 — data.json 을 읽어 화면을 그린다. */
(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const num = (n) => (typeof n === "number" ? n.toLocaleString("ko-KR") : "—");

  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function shortDate(iso) {
    if (!iso) return "";
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return `${Number(m[2])}.${Number(m[3])}`;
  }

  function timeLabel(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}.${dd} ${hh}:${mi}`;
  }

  function tint(hex, alpha) {
    const h = String(hex || "#FFCF4A").replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const r = parseInt(full.slice(0, 2), 16) || 255;
    const g = parseInt(full.slice(2, 4), 16) || 207;
    const b = parseInt(full.slice(4, 6), 16) || 74;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function renderStats(d) {
    const t = d.totals || {};
    const sc = d.search_console || {};
    const cards = [
      {
        label: "운영 채널",
        value: num(t.channels),
        unit: "곳",
        note: `블로그스팟 ${t.blogspot_channels}곳 · 카트픽 ${t.tistory_channels}곳`,
        highlight: false,
      },
      {
        label: "블로그스팟 공개 글",
        value: num(t.blogspot_posts),
        unit: "편",
        note: `카트픽 ${num(t.tistory_posts)}편 포함 전체 ${num(t.all_posts)}편`,
        highlight: true,
      },
      {
        label: "색인 대기",
        value: num(sc.pending),
        unit: "건",
        note: sc.next_run_label ? `다음 요청 ${esc(sc.next_run_label)}` : "서치콘솔 색인 요청",
        highlight: false,
      },
      {
        label: "마지막 갱신",
        value: timeLabel(d.generated_at),
        unit: "",
        note: "RSS·사이트맵 실시간 조회",
        highlight: false,
      },
    ];

    $("#stats").innerHTML = cards
      .map(
        (c) => `
      <article class="stat${c.highlight ? " highlight" : ""}">
        <div class="label">${esc(c.label)}</div>
        <div class="value">${esc(c.value)}${c.unit ? `<span class="unit">${esc(c.unit)}</span>` : ""}</div>
        <div class="note">${c.note}</div>
      </article>`
      )
      .join("");
  }

  function blogCard(b) {
    const latest = b.latest;
    const latestHtml = latest
      ? `<a class="latest" href="${esc(latest.url)}" target="_blank" rel="noopener">
           <span class="date">${esc(shortDate(latest.published))}</span>${esc(latest.title)}
         </a>`
      : `<div class="latest">아직 글이 없습니다</div>`;
    const today = b.today_count > 0
      ? `<span class="today">오늘 ${b.today_count}편 발행</span>`
      : `<span class="today none">오늘 발행 없음</span>`;

    return `
      <article class="blog-card" style="--accent:${esc(b.theme)}; --tint:${tint(b.theme, 0.13)}">
        <div class="card-top">
          <div class="emoji-chip" aria-hidden="true">${esc(b.emoji)}</div>
          <div class="name-wrap">
            <div class="name">${esc(b.name)}</div>
            <div class="name-sub">${esc(b.short)} · ${esc(b.desc)}</div>
          </div>
          <div class="posts">
            <b>${num(b.total)}</b>
            <span>편</span>
          </div>
        </div>
        ${latestHtml}
        <div class="card-foot">
          ${today}
          <a class="go" href="${esc(b.url)}" target="_blank" rel="noopener">바로가기</a>
        </div>
      </article>`;
  }

  function renderBlogs(d) {
    const blogs = d.blogs || [];
    $("#blog-grid").innerHTML = blogs.map(blogCard).join("");
    const total = (d.totals || {}).blogspot_posts;
    $("#blog-count").textContent = `${num(total)}편 · ${blogs.filter((b) => b.ok).length}/${blogs.length} 정상`;
  }

  function wideCard(item, isSns) {
    const latest = item.latest;
    const titleLine = isSns
      ? `<a class="latest" href="${esc(item.url)}" target="_blank" rel="noopener">
           <span class="date">프로필</span>사자구닷컴 공식 계정 열기</a>`
      : latest
        ? `<a class="latest" href="${esc(latest.url)}" target="_blank" rel="noopener">
             <span class="date">${esc(shortDate(latest.published))}</span>${esc(latest.title)}
           </a>`
        : `<div class="latest">최신 글을 불러오지 못했습니다</div>`;

    const count = isSns ? "" : `<div class="posts"><b>${num(item.total)}</b><span>편</span></div>`;

    const foot = isSns
      ? `<span class="today none">SNS</span>`
      : `<span class="today none">티스토리</span>`;

    return `
      <article class="blog-card" style="--accent:${esc(item.theme)}; --tint:${tint(item.theme, 0.14)}">
        <div class="card-top">
          <div class="emoji-chip" aria-hidden="true">${esc(item.emoji)}</div>
          <div class="name-wrap">
            <div class="name">${esc(item.name)}</div>
            <div class="name-sub">${esc(isSns ? item.handle : item.note || "")}</div>
          </div>
          ${count}
        </div>
        ${titleLine}
        <div class="card-foot">
          ${foot}
          <a class="go" href="${esc(item.url)}" target="_blank" rel="noopener">바로가기</a>
        </div>
      </article>`;
  }

  function renderTistory(d) {
    const list = d.tistory || [];
    $("#tistory-grid").innerHTML = list.map((t) => wideCard(t, false)).join("");
    $("#tistory-count").textContent = `${num((d.totals || {}).tistory_posts)}편`;
  }

  function renderSns(d) {
    const grid = $("#sns-grid");
    if (!grid) return;
    grid.innerHTML = (d.sns || []).map((s) => wideCard(s, true)).join("");
  }

  function renderSearchConsole(d) {
    const sc = d.search_console || {};
    $("#sc-badge").textContent = sc.next_run_label ? `다음 ${sc.next_run_label}` : "색인 요청";
    $("#search-console").innerHTML = `
      <div class="sc-grid">
        <div class="sc-cell"><div class="k">대기 중</div><div class="v">${num(sc.pending)}<small>건</small></div></div>
        <div class="sc-cell"><div class="k">하루 한도</div><div class="v">${num(sc.daily_limit)}<small>건</small></div></div>
        <div class="sc-cell"><div class="k">예상 소요</div><div class="v">${sc.pending && sc.daily_limit ? Math.ceil(sc.pending / sc.daily_limit) : "—"}<small>일</small></div></div>
      </div>
      <div class="sc-note">${esc(sc.note || "")}</div>
      <div class="sc-meta">
        <span>지난 실행 ${esc(sc.last_run || "—")}</span>
        <span>결과 ${esc(sc.last_result || "—")}</span>
      </div>`;
  }

  function hhmm(iso) {
    if (!iso) return "—";
    const m = String(iso).match(/T(\d{2}):(\d{2})/);
    if (m) return `${m[1]}:${m[2]}`;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function todayItem(p, state) {
    const chip = `<span class="t-ch" style="--accent:${esc(p.theme || "#f2b21f")}">${esc(p.emoji || "")} ${esc(p.short || p.channel || "")}</span>`;
    const title = p.url
      ? `<a class="t-title" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>`
      : `<span class="t-title">${esc(p.title)}</span>`;
    const late = p.late ? `<span class="t-late">예약 시각 지남</span>` : "";
    const time = state === "done" ? hhmm(p.published_at) : hhmm(p.scheduled_at);
    const mark = state === "done" ? "✓" : "•";
    return `
      <li class="today-item ${state}">
        <span class="t-time">${esc(time)}</span>
        <div class="t-body">
          <div class="t-top">${chip}${late}</div>
          ${title}
        </div>
        <span class="t-mark" aria-hidden="true">${mark}</span>
      </li>`;
  }

  function renderToday(d) {
    const t = d.today || {};
    const c = t.counts || {};
    const published = t.published || [];
    const pending = t.pending || [];

    const dateEl = $("#today-date");
    if (dateEl) dateEl.textContent = t.label ? `${t.label} · Asia/Seoul 기준` : "";

    $("#today-badge").textContent = `완료 ${num(c.published || 0)} · 대기 ${num(c.pending || 0)}`;
    $("#pending-count").textContent = num(c.pending || 0);
    $("#done-count").textContent = num(c.published || 0);

    $("#pending-list").innerHTML = pending.length
      ? pending.map((p) => todayItem(p, "pending")).join("")
      : `<li class="today-empty">오늘 발행대기 글이 없습니다</li>`;

    $("#done-list").innerHTML = published.length
      ? published.map((p) => todayItem(p, "done")).join("")
      : `<li class="today-empty">오늘 발행완료 글이 아직 없습니다</li>`;

    const note = $("#today-note");
    if (note) {
      const sch = t.schedule || {};
      const doneChannels = c.channels_published || 0;
      const parts = [`오늘 ${num(doneChannels)}/${num(c.channels || 0)}곳에서 발행`];
      if (sch.verified_at) parts.push(`예약 글 확인 ${timeLabel(sch.verified_at)} (블로거 관리자 게시 예정)`);
      note.textContent = parts.join(" · ");
    }
  }

  function renderUpcoming(d) {
    const list = d.upcoming || [];
    $("#upcoming").innerHTML = list
      .map(
        (u) => `
      <li>
        <span class="when">${esc(u.when)}</span>
        <div>
          <div class="what">${esc(u.what)}${
            u.tag ? ` <span class="tag">${esc(u.tag)}</span>` : ""
          }</div>
          <div class="detail">${esc(u.detail || "")}</div>
        </div>
      </li>`
      )
      .join("");
  }

  function render(d) {
    renderStats(d);
    renderToday(d);
    renderBlogs(d);
    renderTistory(d);
    renderSns(d);
    renderSearchConsole(d);
    renderUpcoming(d);
    $("#stamp").textContent = `마지막 갱신 ${timeLabel(d.generated_at)} · RSS 실조회`;
    document.title = `${(d.site && d.site.title) || "콩 비서실 현황판"} · ${timeLabel(d.generated_at)}`;
  }

  function fail(err) {
    console.error(err);
    $("#stamp").textContent = "데이터를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.";
    if (!$("#blog-grid").children.length) {
      $("#blog-grid").innerHTML = `<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>`;
    }
  }

  function load(button) {
    if (button) button.classList.add("spinning");
    fetch(`data.json?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(render)
      .catch(fail)
      .finally(() => {
        if (button) setTimeout(() => button.classList.remove("spinning"), 400);
      });
  }

  /* ── 잠금 화면 ─────────────────────────────────
     첫 접속에 비밀번호를 받고, 통과하면 1시간 쿠키로 유지한다.
     잠금을 풀기 전에는 본문을 감추고 data.json 도 읽지 않는다. */
  const AUTH_COOKIE = "kong_office_auth";
  const PASSCODE = "1212";
  const AUTH_MAX_AGE = 3600;

  function hasAuth() {
    return document.cookie
      .split(";")
      .some((c) => c.trim() === `${AUTH_COOKIE}=1`);
  }

  function grantAuth() {
    document.cookie = `${AUTH_COOKIE}=1; max-age=${AUTH_MAX_AGE}; path=/; SameSite=Lax`;
  }

  function unlock() {
    const gate = $("#lock");
    const app = $("#app");
    if (gate) gate.hidden = true;
    if (app) app.hidden = false;
    load(null);
  }

  function initLock() {
    const gate = $("#lock");
    const app = $("#app");
    const form = $("#lock-form");
    const input = $("#lock-input");
    const msg = $("#lock-msg");

    if (!gate || !form || !input) {
      if (app) app.hidden = false;
      load(null);
      return;
    }

    if (hasAuth()) {
      unlock();
      return;
    }

    gate.hidden = false;
    if (app) app.hidden = true;
    setTimeout(() => input.focus(), 60);

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if ((input.value || "").trim() === PASSCODE) {
        grantAuth();
        if (msg) msg.textContent = "";
        input.value = "";
        unlock();
        return;
      }
      if (msg) msg.textContent = "비밀번호가 맞지 않습니다.";
      const card = gate.querySelector(".lock-card");
      if (card) {
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
      }
      input.value = "";
      input.focus();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const btn = $("#refresh");
    if (btn) btn.addEventListener("click", () => load(btn));

    initLock();

    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  });
})();
