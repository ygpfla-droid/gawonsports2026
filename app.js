// ===================== 공통 상태 =====================
let allMatches = {};   // { key: matchObj }
let allArticles = {};  // { key: articleObj }
let currentGrade = "2학년";
let currentGroup = "A";
let currentStage = "예선";
let currentTab = "schedule";
let currentUser = null;

// ===================== Firebase 실시간 구독 =====================
db.ref("matches").on("value", snap => {
  allMatches = snap.val() || {};
  renderCurrentView();
});

db.ref("articles").on("value", snap => {
  allArticles = snap.val() || {};
  if (currentTab === "articles") renderArticles();
});

auth.onAuthStateChanged(user => {
  currentUser = user;
  renderAdminArea();
});

// ===================== 탭 전환 =====================
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll("nav.tabs button").forEach(b => b.classList.remove("active"));
  document.getElementById("tab-" + tab).classList.add("active");
  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  document.getElementById("page-" + tab).classList.remove("hidden");
  renderCurrentView();
}

function renderCurrentView() {
  if (currentTab === "schedule") renderSchedule();
  if (currentTab === "search") { /* 검색은 입력 시 렌더 */ }
  if (currentTab === "admin") renderAdminArea();
  if (currentTab === "articles") renderArticles();
}

// ===================== 경기 일정·결과 화면 =====================
function setGrade(g) {
  currentGrade = g;
  document.querySelectorAll(".grade-select button").forEach(b => b.classList.toggle("active", b.dataset.grade === g));
  renderSchedule();
}
function setGroup(g) {
  currentGroup = g;
  document.querySelectorAll(".group-select button").forEach(b => b.classList.toggle("active", b.dataset.group === g));
  renderSchedule();
}
function setStage(s) {
  currentStage = s;
  document.querySelectorAll(".stage-select button").forEach(b => b.classList.toggle("active", b.dataset.stage === s));
  const groupSelectEl = document.getElementById("group-select-box");
  groupSelectEl.style.display = (s === "예선") ? "flex" : "none";
  renderSchedule();
}

function matchList() {
  return Object.entries(allMatches)
    .map(([key, m]) => ({ key, ...m }))
    .filter(m => m.grade === currentGrade && m.stage === currentStage &&
      (currentStage !== "예선" || m.group === currentGroup));
}

function renderSchedule() {
  const list = matchList().sort((a, b) => (a.matchNo || 0) - (b.matchNo || 0));
  const tbody = document.getElementById("schedule-tbody");
  tbody.innerHTML = "";
  list.forEach(m => {
    const tr = document.createElement("tr");
    tr.className = "match-row";
    const finished = m.status === "finished";
    const win1 = finished && Number(m.score1) > Number(m.score2);
    const win2 = finished && Number(m.score2) > Number(m.score1);
    tr.innerHTML = `
      <td>${m.date}<br><span class="status">${m.period}교시</span></td>
      <td class="team ${win1 ? "win" : ""}">${m.team1}</td>
      <td class="score">${finished ? (m.score1 + " : " + m.score2) : "- : -"}<br><span class="status">${finished ? "종료" : "예정"}</span></td>
      <td class="team ${win2 ? "win" : ""}">${m.team2}</td>
    `;
    tbody.appendChild(tr);
  });

  // 순위표는 예선 상태일 때만
  const rankBox = document.getElementById("rank-box");
  if (currentStage === "예선") {
    rankBox.classList.remove("hidden");
    renderRank(list);
  } else {
    rankBox.classList.add("hidden");
  }
}

function renderRank(list) {
  const teams = {};
  list.forEach(m => {
    [m.team1, m.team2].forEach(t => {
      if (!teams[t]) teams[t] = { team: t, games: 0, win: 0, lose: 0, scoreFor: 0, scoreAgainst: 0 };
    });
    if (m.status === "finished") {
      const s1 = Number(m.score1), s2 = Number(m.score2);
      teams[m.team1].games++; teams[m.team2].games++;
      teams[m.team1].scoreFor += s1; teams[m.team1].scoreAgainst += s2;
      teams[m.team2].scoreFor += s2; teams[m.team2].scoreAgainst += s1;
      if (s1 > s2) { teams[m.team1].win++; teams[m.team2].lose++; }
      else if (s2 > s1) { teams[m.team2].win++; teams[m.team1].lose++; }
    }
  });
  const ranked = Object.values(teams).sort((a, b) => {
    if (b.win !== a.win) return b.win - a.win;
    const diffA = a.scoreFor - a.scoreAgainst, diffB = b.scoreFor - b.scoreAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.scoreFor - a.scoreFor;
  });
  const tbody = document.getElementById("rank-tbody");
  tbody.innerHTML = "";
  ranked.forEach((t, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="num">${i + 1}</td>
      <td class="team">${t.team}</td>
      <td>${t.games}</td>
      <td>${t.win}</td>
      <td>${t.lose}</td>
      <td>${t.scoreFor - t.scoreAgainst >= 0 ? "+" : ""}${t.scoreFor - t.scoreAgainst}</td>
      <td>${t.scoreFor}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ===================== 통합검색 =====================
function doSearch() {
  const q = document.getElementById("search-input").value.trim();
  const resultBox = document.getElementById("search-result");
  resultBox.innerHTML = "";
  if (!q) return;
  const found = Object.entries(allMatches)
    .map(([key, m]) => ({ key, ...m }))
    .filter(m => m.team1.includes(q) || m.team2.includes(q));
  if (found.length === 0) {
    resultBox.innerHTML = `<p style="color:#9aa0ac;font-size:13px;">"${q}" 이(가) 나오는 경기가 없습니다.</p>`;
    return;
  }
  const grouped = {};
  found.forEach(m => {
    const key = m.grade + " " + m.stage;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(m);
  });
  Object.entries(grouped).forEach(([label, items]) => {
    const div = document.createElement("div");
    div.className = "search-result-group";
    let rows = items.map(m => {
      const finished = m.status === "finished";
      return `<tr>
        <td>${m.date} ${m.period}교시</td>
        <td>${m.team1}</td>
        <td>${finished ? (m.score1 + ":" + m.score2) : "- : -"}</td>
        <td>${m.team2}</td>
      </tr>`;
    }).join("");
    div.innerHTML = `<h4>${label}</h4><table><tbody>${rows}</tbody></table>`;
    resultBox.appendChild(div);
  });
}

// ===================== 경기기사 =====================
function renderArticles() {
  const list = Object.entries(allArticles).map(([key, a]) => ({ key, ...a }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const box = document.getElementById("article-list");
  box.innerHTML = "";
  if (list.length === 0) {
    box.innerHTML = `<p style="color:#9aa0ac;font-size:13px;">아직 등록된 기사가 없습니다.</p>`;
    return;
  }
  list.forEach(a => {
    const div = document.createElement("div");
    div.className = "article-item";
    div.innerHTML = `
      <h3>${a.title}</h3>
      <div class="meta">${a.author || "익명"} · ${a.relatedMatch || ""}</div>
      <p>${(a.body || "").replace(/\n/g, "<br>")}</p>
      ${a.imageUrl ? `<img src="${a.imageUrl}" />` : ""}
    `;
    box.appendChild(div);
  });
}

function submitArticle(e) {
  e.preventDefault();
  const title = document.getElementById("article-title").value.trim();
  const author = document.getElementById("article-author").value.trim();
  const related = document.getElementById("article-related").value.trim();
  const body = document.getElementById("article-body").value.trim();
  const imageUrlInput = document.getElementById("article-image-url");
  const imageUrl = imageUrlInput ? imageUrlInput.value.trim() : "";

  if (!title || !body) {
    alert("제목과 본문을 입력해주세요.");
    return;
  }

  db.ref("articles").push({
    title,
    author,
    relatedMatch: related,
    body,
    imageUrl: imageUrl || null,
    createdAt: Date.now()
  });
  document.getElementById("article-form").reset();
  alert("기사가 등록되었습니다.");
}

// ===================== 관리자 =====================
function renderAdminArea() {
  const loginBox = document.getElementById("admin-login-box");
  const panelBox = document.getElementById("admin-panel-box");
  if (currentUser) {
    loginBox.classList.add("hidden");
    panelBox.classList.remove("hidden");
    renderAdminMatchList();
  } else {
    loginBox.classList.remove("hidden");
    panelBox.classList.add("hidden");
  }
}

function adminLogin(e) {
  e.preventDefault();
  const email = document.getElementById("admin-email").value.trim();
  const pw = document.getElementById("admin-password").value;
  auth.signInWithEmailAndPassword(email, pw)
    .catch(err => alert("로그인 실패: " + err.message));
}

function adminLogout() {
  auth.signOut();
}

function renderAdminMatchList() {
  const list = Object.entries(allMatches).map(([key, m]) => ({ key, ...m }))
    .sort((a, b) => (a.date + a.period).localeCompare(b.date + b.period));
  const box = document.getElementById("admin-match-list");
  box.innerHTML = "";
  list.forEach(m => {
    const div = document.createElement("div");
    div.className = "admin-match-item";
    div.innerHTML = `
      <div class="meta">${m.grade} ${m.stage} ${m.group !== "-" ? m.group + "조" : ""} · ${m.date} ${m.period}교시</div>
      <div class="row-flex">
        <input type="text" value="${m.team1}" id="team1-${m.key}" />
        <input type="number" value="${m.score1 ?? ""}" placeholder="점수" id="score1-${m.key}" />
        <span>:</span>
        <input type="number" value="${m.score2 ?? ""}" placeholder="점수" id="score2-${m.key}" />
        <input type="text" value="${m.team2}" id="team2-${m.key}" />
      </div>
      <div class="row-flex" style="margin-top:8px;">
        <select id="status-${m.key}">
          <option value="scheduled" ${m.status === "scheduled" ? "selected" : ""}>예정</option>
          <option value="finished" ${m.status === "finished" ? "selected" : ""}>종료</option>
        </select>
        <button class="btn" style="width:auto;padding:8px 14px;" onclick="saveMatch('${m.key}')">저장</button>
      </div>
    `;
    box.appendChild(div);
  });
}

function saveMatch(key) {
  const team1 = document.getElementById("team1-" + key).value.trim();
  const team2 = document.getElementById("team2-" + key).value.trim();
  const score1 = document.getElementById("score1-" + key).value;
  const score2 = document.getElementById("score2-" + key).value;
  const status = document.getElementById("status-" + key).value;
  db.ref("matches/" + key).update({
    team1, team2,
    score1: score1 === "" ? null : Number(score1),
    score2: score2 === "" ? null : Number(score2),
    status
  }).then(() => alert("저장되었습니다."));
}

// ===================== 초기 이벤트 바인딩 =====================
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".grade-select button").forEach(b =>
    b.addEventListener("click", () => setGrade(b.dataset.grade)));
  document.querySelectorAll(".group-select button").forEach(b =>
    b.addEventListener("click", () => setGroup(b.dataset.group)));
  document.querySelectorAll(".stage-select button").forEach(b =>
    b.addEventListener("click", () => setStage(b.dataset.stage)));
  document.getElementById("search-btn").addEventListener("click", doSearch);
  document.getElementById("search-input").addEventListener("keyup", e => { if (e.key === "Enter") doSearch(); });
  document.getElementById("admin-login-form").addEventListener("submit", adminLogin);
  document.getElementById("admin-logout-btn").addEventListener("click", adminLogout);
  document.getElementById("article-form").addEventListener("submit", submitArticle);
  renderSchedule();
});
