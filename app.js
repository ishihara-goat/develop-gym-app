// ── 設定値 ──────────────────────────────────────
const PAST_DAYS = 60; // 過去ブロックに表示する日数

// 統合表示する種目のエイリアス（旧名称のデータも同一種目として集計する）
const EXERCISE_ALIASES = {
  "Row / Seated Row": ["Row / Seated Row", "Row", "Seated Row"],
};

// ── デフォルト種目リスト ──────────────────────────
const DEFAULT_EXERCISES = [
  { name: "Multi-Press", category: "胸" },
  { name: "Dual Multi-Press", category: "胸" },
  { name: "Pectoral", category: "胸" },
  { name: "Lat Pull Down", category: "背中" },
  { name: "Vertical Row", category: "背中" },
  { name: "Lower Back", category: "背中" },
  { name: "Row / Seated Row", category: "背中" },
  { name: "Back Extension", category: "背中" },
  { name: "Deltoid", category: "背中" },
  { name: "Leg Extension", category: "脚" },
  { name: "Seated Leg Press", category: "脚" },
  { name: "Seated Leg Curl", category: "脚" },
  { name: "Adduction", category: "脚" },
  { name: "Abduction", category: "脚" },
  { name: "Abdominal", category: "腹" },
  { name: "Torso Rotation", category: "腹" },
  { name: "Situp Bench", category: "腹" },
  { name: "Running", category: "有酸素", type: "cardio" },
  { name: "Cycling", category: "有酸素", type: "cardio" },
];

// 部位リスト
const CATEGORIES = ["胸", "背中", "脚", "腕", "腹", "有酸素", "その他"];

// 部位プルダウンのHTML（共用）
function categorySelectHtml(id) {
  return `<select id="${id}">
    <option value="">-- 部位を選択（任意）--</option>
    ${CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("")}
  </select>`;
}

// 保存ボタンにイベント登録
document.getElementById("saveBtn").addEventListener("click", saveExercise);

// 入力中の種目データ（保存前の一時状態）
let current = { name: "", sets: [] };

// ── 種目プルダウン ──────────────────────────────

function getExerciseList() {
  return JSON.parse(localStorage.getItem("exerciseList") || "[]");
}

function saveExerciseList(list) {
  localStorage.setItem("exerciseList", JSON.stringify(list));
}

// 旧フォーマット（文字列配列）をオブジェクト配列に移行
function migrateExerciseList() {
  const raw = localStorage.getItem("exerciseList");
  if (!raw) return;
  const list = JSON.parse(raw);
  if (list.length > 0 && typeof list[0] === "string") {
    saveExerciseList(list.map(name => ({ name, category: "" })));
  }
}

// プルダウンを再描画（部位ごとにoptgroupで区切る）
function renderSelect() {
  const list = getExerciseList();
  const sel = document.getElementById("nameSelect");
  const prev = sel.value;

  const groups = new Map();
  list.forEach(e => {
    const cat = e.category || "その他";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(e);
  });

  let html = `<option value="">-- 種目を選ぶ --</option>`;
  groups.forEach((exercises, cat) => {
    html += `<optgroup label="${cat}">`;
    exercises.forEach(e => { html += `<option value="${e.name}">${e.name}</option>`; });
    html += `</optgroup>`;
  });
  html += `<option value="__new__">+ 新しい種目を追加</option>`;
  sel.innerHTML = html;

  if (prev && prev !== "__new__" && list.find(e => e.name === prev)) {
    sel.value = prev;
  }

  onSelectChange();
}

// 種目選択時：新規追加フォームの表示切り替え＋前回日付・Max表示＋最大重量を自動入力
function onSelectChange() {
  const val = document.getElementById("nameSelect").value;
  document.getElementById("inlineNewExerciseArea").style.display =
    val === "__new__" ? "block" : "none";

  if (val && val !== "__new__") {
    const cardio = _isCardio(val);
    document.getElementById("normalInputs").style.display = cardio ? "none" : "";
    document.getElementById("cardioInputs").style.display = cardio ? "" : "none";
    document.getElementById("limitCheckbox").style.display = cardio ? "none" : "";

    if (cardio) {
      document.getElementById("exerciseInfo").innerHTML = "";
    } else {
      const data = JSON.parse(localStorage.getItem("workout") || "[]");
      const limit = getLimit(val, data);
      document.getElementById("weight").value = limit || 10;
      document.getElementById("reps").value = 10;
      _renderExerciseInfo(val, data, limit);
    }
  } else {
    document.getElementById("exerciseInfo").innerHTML = "";
    document.getElementById("normalInputs").style.display = "";
    document.getElementById("cardioInputs").style.display = "none";
    document.getElementById("limitCheckbox").style.display = "";
  }
}

// 有酸素種目かどうかを判定する
function _isCardio(name) {
  const list = getExerciseList();
  const ex = list.find(e => e.name === name);
  return ex ? ex.type === "cardio" : false;
}

// セットブロックに前回日付・Max を表示する
function _renderExerciseInfo(name, data, limit) {
  const el = document.getElementById("exerciseInfo");
  const last = getLastDate(name, data);

  if (!last) {
    el.innerHTML = "";
    return;
  }

  const diff = daysBetween(last);
  const diffText = diff === 0 ? "今日" : `${diff}日前`;
  const unit = getUnit();
  const maxText = limit ? `${limit}${unit ? ` ${unit}` : ""}` : "-";
  el.innerHTML = `<span class="ex-meta">前回: ${formatDate(last)}（${diffText}）&emsp;Limit: ${maxText}</span>`;
}

// 種目を追加して選択状態にする（セットの記録・種目追加セクション共用）
function addExercise(name, category) {
  if (!name) return false;
  const list = getExerciseList();
  if (!list.find(e => e.name === name)) {
    list.push({ name, category });
    saveExerciseList(list);
  }
  renderSelect();
  renderExerciseTable();
  document.getElementById("nameSelect").value = name;
  onSelectChange();
  return true;
}

// セットの記録セクションのインライン追加
function addNewExerciseInline() {
  const name = document.getElementById("inlineName").value.trim();
  const category = document.getElementById("inlineCategory").value.trim();
  if (!addExercise(name, category)) return;
  document.getElementById("inlineName").value = "";
  document.getElementById("inlineCategory").value = "";
}

// 種目追加セクションから追加
function addNewExercise() {
  const name = document.getElementById("newName").value.trim();
  const category = document.getElementById("newCategory").value.trim();
  if (!addExercise(name, category)) return;
  document.getElementById("newName").value = "";
  document.getElementById("newCategory").value = "";
}

// プルダウンで選択中の種目名を返す（未選択・新規追加中は空文字）
function getSelectedName() {
  const val = document.getElementById("nameSelect").value;
  return (val === "" || val === "__new__") ? "" : val;
}

// ── 日付ユーティリティ ──────────────────────────

function getToday() {
  const d = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getNow() {
  const d = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 単位を取得・保存（空文字は空文字のまま返す）
function getUnit() {
  const u = localStorage.getItem("unit");
  return u !== null ? u : "kg";
}
function setUnit(u) { localStorage.setItem("unit", u); }

// 単位切り替え時に表示を再描画
function onUnitChange() {
  setUnit(document.getElementById("unitSelect").value);
  renderCurrent();
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

// セットを表示用文字列に変換（有酸素は時間/距離/レベル、通常は重量×回数。コメントがあれば末尾に付加）
function setLabel(s) {
  let label;
  if (s.duration !== undefined || s.distance !== undefined) {
    const parts = [];
    if (s.duration) parts.push(`${s.duration}分`);
    if (s.distance) parts.push(`${s.distance}km`);
    if (s.level) parts.push(`Lv.${s.level}`);
    label = parts.join(" / ") || "-";
  } else {
    const unit = getUnit();
    const unitStr = unit ? ` ${unit}` : "";
    const r = s.reps ? ` × ${s.reps}` : "";
    label = s.isMax ? `${s.weight}${unitStr}${r} (Limit)` : `${s.weight}${unitStr}${r}`;
  }
  return s.comment ? `${label}（${s.comment}）` : label;
}

// "YYYY-MM-DD" → "M/D" 形式に変換
function formatDate(dateStr) {
  if (!dateStr) return "-";
  const [, m, d] = dateStr.slice(0, 10).split("-");
  return `${Number(m)}/${Number(d)}`;
}

function daysBetween(dateStr) {
  const now = new Date(getToday());
  const past = new Date(dateStr.slice(0, 10));
  return Math.floor((now - past) / (1000 * 60 * 60 * 24));
}

// ── セット入力 ──────────────────────────────────

function addSet() {
  const name = getSelectedName();
  if (!name) return;

  current.name = name;

  const comment = document.getElementById("comment").value.trim();

  if (_isCardio(name)) {
    const duration = document.getElementById("duration").value;
    const distance = document.getElementById("distance").value;
    const level = document.getElementById("level").value;
    if (!duration && !distance && !level) return;
    current.sets.push({
      duration: duration ? Number(duration) : 0,
      distance: distance ? Number(distance) : 0,
      ...(level && { level: Number(level) }),
      ...(comment && { comment }),
    });
    document.getElementById("duration").value = "";
    document.getElementById("distance").value = "";
    document.getElementById("level").value = "";
  } else {
    const weight = document.getElementById("weight").value;
    const reps = document.getElementById("reps").value;
    const isMax = document.getElementById("isMax").checked;
    if (!weight) return;
    current.sets.push({
      weight: Number(weight),
      reps: reps ? Number(reps) : 0,
      isMax,
      ...(comment && { comment }),
    });
    document.getElementById("isMax").checked = false;
  }

  document.getElementById("comment").value = "";
  renderCurrent();
}

function renderCurrent() {
  const sets = current.sets.map(setLabel).join(", ");

  document.getElementById("current").innerHTML = current.name
    ? `<div class="exercise"><b>${current.name}</b><br>${sets}</div>`
    : "";
}

// ── 保存 ────────────────────────────────────────

function saveExercise() {
  if (!current.name || current.sets.length === 0) {
    alert("セットを追加してね");
    return;
  }

  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  data.push({ name: current.name, sets: current.sets, date: getNow() });
  localStorage.setItem("workout", JSON.stringify(data));

  current = { name: "", sets: [] };
  renderCurrent();
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

// ── 統計ヘルパー ────────────────────────────────

// エイリアスを含む種目名の配列を返す
function _resolveNames(name) {
  return EXERCISE_ALIASES[name] || [name];
}

// isMax フラグが立ったセットの中で最新のものの重量を返す（エイリアス込み）
function getLimit(name, data) {
  const names = _resolveNames(name);
  const records = data
    .filter(d => names.includes(d.name) && d.sets.some(s => s.isMax))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (records.length === 0) return 0;

  const maxSets = records[0].sets.filter(s => s.isMax);
  return maxSets[maxSets.length - 1].weight;
}

// 最後にトレーニングした日付を返す（エイリアス込み）
function getLastDate(name, data) {
  const names = _resolveNames(name);
  const entries = data.filter(d => names.includes(d.name));
  if (entries.length === 0) return null;
  return entries.reduce((latest, d) => d.date > latest ? d.date : latest, entries[0].date);
}

// ── 種目一覧テーブル ─────────────────────────────

function renderExerciseTable() {
  const list = getExerciseList();
  const data = JSON.parse(localStorage.getItem("workout") || "[]");

  // 記録のある種目だけ対象
  const withRecords = list.filter(e => data.some(d => d.name === e.name));

  if (withRecords.length === 0) {
    document.querySelector("#exerciseTable tbody").innerHTML =
      `<tr><td colspan="5" style="text-align:center;color:#aaa">記録なし</td></tr>`;
    return;
  }

  const groups = new Map();
  withRecords.forEach(e => {
    const cat = e.category || "その他";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(e);
  });

  let html = "";
  groups.forEach((exercises, cat) => {
    html += `<tr><td colspan="5" class="cat-header">${cat}</td></tr>`;
    exercises.forEach(e => {
      const limit = getLimit(e.name, data);
      const last = getLastDate(e.name, data);
      const totalSets = data.filter(d => _resolveNames(e.name).includes(d.name)).reduce((sum, d) => sum + d.sets.length, 0);
      html += `<tr data-exname="${e.name}">
        <td>${e.name}</td>
        <td>${totalSets}</td>
        <td>${formatDate(last)}</td>
        <td>${limit ? `${limit}${getUnit() ? ` ${getUnit()}` : ""}` : "-"}</td>
      </tr>`;
    });
  });

  document.querySelector("#exerciseTable tbody").innerHTML = html;
}

// 種目名のインライン編集フォームに切り替え
function startEditExerciseName(name) {
  const row = document.querySelector(`tr[data-exname="${name}"]`);
  if (!row) return;
  const list = getExerciseList();
  const e = list.find(ex => ex.name === name);
  const safeName = name.replace(/'/g, "\\'");
  row.style.overflow = "visible";
  row.innerHTML = `
    <td colspan="3" style="overflow:visible">
      <input id="editExName" value="${name}" style="width:100%;box-sizing:border-box">
    </td>
    <td colspan="2" style="overflow:visible">
      <div style="display:flex;justify-content:flex-end;gap:6px">
        <button onclick="saveExerciseName('${safeName}')">Save</button>
        <button onclick="renderExerciseTable()">Cancel</button>
      </div>
    </td>
  `;
}

// 種目名を変更してworkoutデータにも反映
function saveExerciseName(oldName) {
  const newName = document.getElementById("editExName").value.trim();
  if (!newName) { renderExerciseTable(); return; }

  const list = getExerciseList();
  const idx = list.findIndex(e => e.name === oldName);
  if (idx >= 0) list[idx].name = newName;
  saveExerciseList(list);

  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  data.forEach(d => { if (d.name === oldName) d.name = newName; });
  localStorage.setItem("workout", JSON.stringify(data));

  if (current.name === oldName) current.name = newName;

  renderSelect();
  renderExerciseTable();
  renderList();
  renderPastRecords();
}

// ── 記録一覧 ────────────────────────────────────

function renderList() {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const today = getToday();

  const todayEntries = data
    .map((d, i) => ({ ...d, _index: i }))
    .filter(d => d.date.slice(0, 10) === today);

  document.getElementById("list").innerHTML = todayEntries.map(d => {
    const cardio = _isCardio(d.name);
    const unit = getUnit();
    const sets = d.sets.map(setLabel).join(", ");
    const limit = getLimit(d.name, data);
    const last = getLastDate(d.name, data);
    const diff = last ? daysBetween(last) : 0;
    const metaHtml = cardio
      ? (last ? `<span class="ex-meta">前回:${formatDate(last)}${diff > 7 ? ` <span class="warn">⚠️${diff}日</span>` : ""}</span>` : "")
      : `<span class="ex-meta">Limit:${limit} 前回:${formatDate(last)}${diff > 7 ? ` <span class="warn">⚠️${diff}日</span>` : ""}</span>`;

    return `
      <div class="exercise" data-index="${d._index}">
        <div class="ex-header">
          <b>${d.name}</b>
          <div class="ex-btns">
            <button onclick="editRecord(${d._index})">Edit</button>
            <button onclick="deleteRecord(${d._index})">Del</button>
          </div>
        </div>
        <div class="ex-body">
          <span>${sets}</span>
          ${metaHtml}
        </div>
      </div>
    `;
  }).join("");
}

function deleteRecord(index) {
  if (!confirm("この記録を削除しますか？")) return;
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  data.splice(index, 1);
  localStorage.setItem("workout", JSON.stringify(data));
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

function editRecord(index) {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const record = data[index];
  const el = document.querySelector(`[data-index="${index}"]`);

  const setsHtml = record.sets.map((s, si) => `
    <div style="margin:4px 0">
      <div style="display:flex;align-items:center;gap:4px">
        <input type="number" value="${s.weight || ""}" id="ew-${index}-${si}" placeholder="重量" style="width:70px">
        <input type="number" value="${s.reps || ""}" id="er-${index}-${si}" placeholder="回数" style="width:70px">
        <label><input type="checkbox" id="em-${index}-${si}" ${s.isMax ? "checked" : ""}> limit</label>
      </div>
      <input type="text" value="${s.comment || ""}" id="ec-${index}-${si}" placeholder="コメント（任意）" style="margin-top:2px">
    </div>
  `).join("");

  el.innerHTML = `
    <b>${record.name}</b><br>
    ${setsHtml}
    <div class="btn-row">
      <button onclick="saveEdit(${index})">Save</button>
      <button onclick="renderList()">Undo</button>
    </div>
  `;
}

function saveEdit(index) {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const record = data[index];

  record.sets = record.sets.map((s, si) => {
    const r = document.getElementById(`er-${index}-${si}`).value;
    const c = document.getElementById(`ec-${index}-${si}`).value.trim();
    return {
      weight: Number(document.getElementById(`ew-${index}-${si}`).value),
      reps: r ? Number(r) : 0,
      isMax: document.getElementById(`em-${index}-${si}`).checked,
      ...(c && { comment: c }),
    };
  });

  localStorage.setItem("workout", JSON.stringify(data));
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

// ── CSV エクスポート / インポート ────────────────

// d.date から CSV 用の行データを生成するヘルパー（date/time を別カラム）
function _csvRows(data) {
  const rows = [];
  data.forEach((d, i) => {
    const datePart = d.date.slice(0, 10);
    const timePart = d.date.length > 10 ? d.date.slice(11, 16) : "";
    d.sets.forEach(s => {
      rows.push(`${i},${datePart},${timePart},${d.name},${s.weight},${s.unit || getUnit()},${s.reps || 0},${s.isMax}`);
    });
  });
  return rows;
}

function exportCSV() {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const rows = ["record_id,date,time,name,weight,unit,reps,isMax", ..._csvRows(data)];
  const ta = document.getElementById("csvOutput");
  ta.value = rows.join("\n");
  ta.style.display = "block";
}

// 今日分のみ CSV 出力する
function exportTodayCSV() {
  const today = getToday();
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const todayData = data.filter(d => d.date.slice(0, 10) === today);
  const rows = ["record_id,date,time,name,weight,unit,reps,isMax", ..._csvRows(todayData)];
  const ta = document.getElementById("csvTodayOutput");
  ta.value = rows.join("\n");
  ta.style.display = "block";
}

function resetExerciseList() {
  if (!confirm("種目リストを DEFAULT_EXERCISES の内容でリセットします。手動追加した種目は削除されます。よいですか？")) return;
  saveExerciseList([...DEFAULT_EXERCISES]);
  renderSelect();
  renderExerciseTable();
}

function clearWorkout() {
  if (!confirm("全ての記録を削除しますか？")) return;
  localStorage.removeItem("workout");
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

function importCSV() {
  const text = document.getElementById("csvInput").value.trim();
  if (!text) return;

  const lines = text.split("\n").slice(1);
  const map = new Map();

  lines.forEach(line => {
    const parts = line.split(",");
    // 8列(time付き新形式) / 7列(unit付き旧形式) / 6列 / 5列 に対応
    let record_id, date, name, weight, unit, reps, isMax;
    if (parts.length >= 8) {
      // 新形式: record_id,date,time,name,weight,unit,reps,isMax
      [record_id, date] = parts;
      const time = parts[2];
      date = time ? `${date}T${time}` : date;
      name = parts[3];
      weight = parts[4];
      unit = parts[5] || "kg";
      reps = Number(parts[6]);
      isMax = parts[7].trim() === "true";
    } else if (parts.length >= 7) {
      [record_id, date, name, weight] = parts;
      unit = parts[4] || "kg";
      reps = Number(parts[5]);
      isMax = parts[6].trim() === "true";
    } else if (parts.length === 6) {
      [record_id, date, name, weight] = parts;
      unit = "kg";
      reps = Number(parts[4]);
      isMax = parts[5].trim() === "true";
    } else {
      [record_id, date, name, weight] = parts;
      unit = "kg";
      reps = 0;
      isMax = parts[4].trim() === "true";
    }
    if (!record_id) return;
    if (!map.has(record_id)) map.set(record_id, { date, name, sets: [] });
    map.get(record_id).sets.push({ weight: Number(weight), unit, reps, isMax });
  });

  const data = Array.from(map.values());
  localStorage.setItem("workout", JSON.stringify(data));
  document.getElementById("csvInput").value = "";
  renderList();
  renderExerciseTable();
  renderPastRecords();
  alert(`${data.length}件の記録をインポートしました`);
}

// ── 過去の記録（日ごと） ─────────────────────────

// PAST_DAYS に連動した週数のハビットトラッカーを描画する
// 列=週（左が最新）、行=曜日、上部に週開始日を表示
function renderHabitTracker() {
  const el = document.getElementById("habitTracker");
  if (!el) return;

  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const workoutDays = new Set(data.map(d => d.date.slice(0, 10)));

  const todayStr = getToday();
  const today = new Date(todayStr);

  // 今週の日曜日を求める（getDay()が0=日曜なのでそのまま引く）
  const daysToSunday = today.getDay();
  const thisSunday = new Date(today);
  thisSunday.setDate(today.getDate() - daysToSunday);

  // PAST_DAYS をカバーする週数を計算
  const weeksBack = Math.ceil(Math.max(0, PAST_DAYS - daysToSunday) / 7);
  const NUM_WEEKS = weeksBack + 1;

  // 週の開始日リスト（インデックス0=最古週〈左〉、末尾=最新週〈右〉）
  const weekStarts = [];
  for (let w = NUM_WEEKS - 1; w >= 0; w--) {
    const ws = new Date(thisSunday);
    ws.setDate(thisSunday.getDate() - w * 7);
    weekStarts.push(ws);
  }

  // 日曜始まり・英語頭文字
  const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

  // ヘッダ行: 角セル + 週開始日ラベル（1列おきに表示）
  let html = '<div class="tracker-corner"></div>';
  weekStarts.forEach((ws, i) => {
    const label = i % 2 === 0 ? formatDate(ws.toISOString().slice(0, 10)) : "";
    html += `<div class="tracker-week-label">${label}</div>`;
  });

  // 曜日行 × 週列
  for (let day = 0; day < 7; day++) {
    html += `<div class="tracker-day-label">${DAY_LABELS[day]}</div>`;
    weekStarts.forEach(ws => {
      const d = new Date(ws);
      d.setDate(ws.getDate() + day);
      const dateStr = d.toISOString().slice(0, 10);
      const cls = dateStr > todayStr
        ? "tracker-cell tracker-future"
        : workoutDays.has(dateStr) ? "tracker-cell tracker-active" : "tracker-cell";
      html += `<div class="${cls}" title="${dateStr}"></div>`;
    });
  }

  el.innerHTML = `<div class="habit-tracker" style="grid-template-columns:auto repeat(${NUM_WEEKS},18px)">${html}</div>`;
}

// 時間帯ごとのハビットトラッカーを描画する
// 列=週（左が最古、右が最新）、行=時間帯（深/朝/昼/夜）
function renderTimeTracker() {
  const el = document.getElementById("timeTracker");
  if (!el) return;

  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const todayStr = getToday();
  const today = new Date(todayStr);

  const daysToSunday = today.getDay();
  const thisSunday = new Date(today);
  thisSunday.setDate(today.getDate() - daysToSunday);

  const weeksBack = Math.ceil(Math.max(0, PAST_DAYS - daysToSunday) / 7);
  const NUM_WEEKS = weeksBack + 1;

  // 週の開始日リスト（左=最古、右=最新）
  const weekStarts = [];
  for (let w = NUM_WEEKS - 1; w >= 0; w--) {
    const ws = new Date(thisSunday);
    ws.setDate(thisSunday.getDate() - w * 7);
    weekStarts.push(ws);
  }

  const TIME_BANDS = [
    { label: "深", start: 0, end: 6 },
    { label: "朝", start: 6, end: 12 },
    { label: "昼", start: 12, end: 18 },
    { label: "夜", start: 18, end: 24 },
  ];

  // weekKey → Set<bandIdx> を構築（ローカル時刻でバンド判定）
  const bandMap = new Map();
  data.forEach(d => {
    const hour = new Date(d.date).getHours();
    const bandIdx = TIME_BANDS.findIndex(b => hour >= b.start && hour < b.end);
    if (bandIdx < 0) return;

    const dateStr = d.date.slice(0, 10);
    const dateObj = new Date(dateStr);
    const sun = new Date(dateObj);
    sun.setDate(dateObj.getDate() - dateObj.getDay());
    const weekKey = sun.toISOString().slice(0, 10);

    if (!bandMap.has(weekKey)) bandMap.set(weekKey, new Set());
    bandMap.get(weekKey).add(bandIdx);
  });

  // ヘッダ行（1列おきに週開始日を表示）
  let html = '<div class="tracker-corner"></div>';
  weekStarts.forEach((ws, i) => {
    const label = i % 2 === 0 ? formatDate(ws.toISOString().slice(0, 10)) : "";
    html += `<div class="tracker-week-label">${label}</div>`;
  });

  // 時間帯行 × 週列
  TIME_BANDS.forEach((band, bandIdx) => {
    html += `<div class="tracker-day-label">${band.label}</div>`;
    weekStarts.forEach(ws => {
      const weekKey = ws.toISOString().slice(0, 10);
      const isFuture = weekKey > todayStr;
      const isActive = bandMap.has(weekKey) && bandMap.get(weekKey).has(bandIdx);
      const cls = isFuture
        ? "tracker-cell tracker-future"
        : isActive ? "tracker-cell tracker-active" : "tracker-cell";
      html += `<div class="${cls}"></div>`;
    });
  });

  el.innerHTML = `<div class="habit-tracker" style="grid-template-columns:auto repeat(${NUM_WEEKS},18px)">${html}</div>`;
}

// 過去1か月のトレーニング記録を日ごとにまとめて描画する
function renderPastRecords() {
  renderHabitTracker();
  renderTimeTracker();

  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const today = getToday();

  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - PAST_DAYS);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const byDate = new Map();
  data.forEach((d, i) => {
    const dateKey = d.date.slice(0, 10);
    if (dateKey === today || dateKey < cutoffStr) return;
    if (!byDate.has(dateKey)) byDate.set(dateKey, []);
    byDate.get(dateKey).push({ ...d, _index: i });
  });

  const dates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));

  if (dates.length === 0) {
    document.getElementById("pastList").innerHTML = "<p class=\"note\">過去の記録はありません</p>";
    return;
  }

  document.getElementById("pastList").innerHTML = dates.map(date => {
    const entries = byDate.get(date);
    const rows = entries.map(d => {
      // そのレコード内で最後の isMax セットのインデックスだけに (Lim) を付ける
      const limIdx = d.sets.reduce((last, s, i) => s.isMax ? i : last, -1);
      const sets = d.sets.map((s, i) => {
        if (s.duration !== undefined || s.distance !== undefined) {
          const parts = [];
          if (s.duration) parts.push(`${s.duration}分`);
          if (s.distance) parts.push(`${s.distance}km`);
          if (s.level) parts.push(`Lv.${s.level}`);
          return parts.join("/") || "-";
        }
        return i === limIdx ? `${s.weight}(Lim)` : s.weight;
      }).join(", ");
      return `<span class="past-item-name">${d.name}</span><span class="past-item-sets">${sets}</span>`;
    }).join("");
    return `<div class="past-day"><div class="past-date">${formatDate(date)}</div>${rows}</div>`;
  }).join("");
}

// ── 初期化 ──────────────────────────────────────

// 部位プルダウンにオプションを挿入
function initCategorySelects() {
  const opts = CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join("");
  ["inlineCategory", "newCategory"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.insertAdjacentHTML("beforeend", opts);
  });
}

// 種目追加セクションのプリセット選択肢を生成（DEFAULT_EXERCISESをoptgroupで）
function initPresetSelect() {
  const sel = document.getElementById("presetExerciseSelect");
  if (!sel) return;
  const groups = new Map();
  DEFAULT_EXERCISES.forEach(e => {
    const cat = e.category || "その他";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(e);
  });
  let html = "";
  groups.forEach((exercises, cat) => {
    html += `<optgroup label="${cat}">`;
    exercises.forEach(e => { html += `<option value="${e.name}">${e.name}</option>`; });
    html += `</optgroup>`;
  });
  sel.insertAdjacentHTML("beforeend", html);
}

// プリセット選択時に種目名・部位を自動入力
function onPresetSelect() {
  const val = document.getElementById("presetExerciseSelect").value;
  if (!val) return;
  const ex = DEFAULT_EXERCISES.find(e => e.name === val);
  if (!ex) return;
  document.getElementById("newName").value = ex.name;
  document.getElementById("newCategory").value = ex.category || "";
}

// DEFAULT_EXERCISESに定義された種目をexerciseListに常にマージ
function mergeDefaultExercises() {
  const list = getExerciseList();
  let changed = false;
  DEFAULT_EXERCISES.forEach(def => {
    if (!list.find(e => e.name === def.name)) {
      list.push(def);
      changed = true;
    }
  });
  if (changed) saveExerciseList(list);
}

// ── テーマ切り替え ───────────────────────────────

// ライト/ダークモードを切り替えて localStorage に保存する
function toggleTheme() {
  const next = document.body.dataset.theme === "dark" ? "light" : "dark";
  _applyTheme(next);
  localStorage.setItem("theme", next);
}

function _applyTheme(theme) {
  document.body.dataset.theme = theme;
  document.getElementById("themeToggle").textContent = theme === "dark" ? "☀️" : "🌙";
}

initCategorySelects();
initPresetSelect();
document.getElementById("unitSelect").value = getUnit();
migrateExerciseList();
mergeDefaultExercises();
_applyTheme(localStorage.getItem("theme") || "light");
renderSelect();
renderExerciseTable();
renderList();
renderPastRecords();
