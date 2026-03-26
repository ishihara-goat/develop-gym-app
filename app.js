// ── デフォルト種目リスト ──────────────────────────
const DEFAULT_EXERCISES = [
  { name: "Multi-Press", category: "胸" },
  { name: "Dual Multi-Press", category: "胸" },
  { name: "Pectoral", category: "胸" },
  { name: "Lat Pull Down", category: "背中" },
  { name: "Seated Row", category: "背中" },
  { name: "Vertical Row", category: "背中" },
  { name: "lower back", category: "背中" },
  { name: "Row", category: "背中" },
  { name: "Deltoid", category: "背中" },
  { name: "スクワット", category: "脚" },
  { name: "レッグプレス", category: "脚" },
  { name: "レッグカール", category: "脚" },
  { name: "Leg Extension", category: "脚" },
  { name: "カーフレイズ", category: "脚" },
  { name: "Seated Leg Press", category: "脚" },
  { name: "Seated Leg Curl", category: "脚" },
  { name: "Adduction", category: "脚" },
  { name: "Abduction", category: "脚" },
  { name: "Abdominal", category: "腹" },
  { name: "Torso Rotation", category: "腹" },
];

// 部位リスト
const CATEGORIES = ["胸", "背中", "脚", "腕", "腹", "その他"];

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
  } else if (list.length > 0) {
    sel.value = list[0].name;
  }

  onSelectChange();
}

// 種目選択時：新規追加フォームの表示切り替え＋最大重量を自動入力
function onSelectChange() {
  const val = document.getElementById("nameSelect").value;
  document.getElementById("inlineNewExerciseArea").style.display =
    val === "__new__" ? "block" : "none";

  if (val && val !== "__new__") {
    const data = JSON.parse(localStorage.getItem("workout") || "[]");
    const max = getMax(val, data);
    document.getElementById("weight").value = max || 10;
    document.getElementById("reps").value = 10;
  }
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
  return new Date().toISOString().slice(0, 10);
}

function getNow() {
  return new Date().toISOString();
}

// 単位を取得・保存
function getUnit() { return localStorage.getItem("unit") || "kg"; }
function setUnit(u) { localStorage.setItem("unit", u); }

// 単位切り替え時に表示を再描画
function onUnitChange() {
  setUnit(document.getElementById("unitSelect").value);
  renderCurrent();
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

// セットを "重量単位×回数" 形式に変換（回数なしなら省略、maxなら末尾にm）
function setLabel(s) {
  const unit = getUnit();
  const r = s.reps ? ` × ${s.reps}` : "";
  return s.isMax ? `${s.weight} ${unit}${r}m` : `${s.weight} ${unit}${r}`;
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
  const weight = document.getElementById("weight").value;
  const reps = document.getElementById("reps").value;
  const isMax = document.getElementById("isMax").checked;

  if (!name || !weight) return;

  current.name = name;
  current.sets.push({ weight: Number(weight), reps: reps ? Number(reps) : 0, isMax });

  document.getElementById("isMax").checked = false;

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

function getMax(name, data) {
  let max = 0;
  data.forEach(d => {
    if (d.name === name) {
      d.sets.forEach(s => { if (s.weight > max) max = s.weight; });
    }
  });
  return max;
}

function getLastDate(name, data) {
  const entries = data.filter(d => d.name === name);
  if (entries.length === 0) return null;
  return entries.reduce((max, d) => d.date > max ? d.date : max, entries[0].date);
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
      const max = getMax(e.name, data);
      const last = getLastDate(e.name, data);
      const totalSets = data.filter(d => d.name === e.name).reduce((sum, d) => sum + d.sets.length, 0);
      html += `<tr data-exname="${e.name}">
        <td>${e.name}</td>
        <td>${max ? `${max} ${getUnit()}` : "-"}</td>
        <td>${formatDate(last)}</td>
        <td>${totalSets}</td>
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
    const sets = d.sets.map(s => s.weight).join(", ") + getUnit();
    const max = getMax(d.name, data);
    const last = getLastDate(d.name, data);
    const diff = last ? daysBetween(last) : 0;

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
          <span class="ex-meta">Max:${max} 前回:${formatDate(last)}${diff > 7 ? ` <span class="warn">⚠️${diff}日</span>` : ""}</span>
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
    <div style="display:flex;align-items:center;gap:4px;margin:2px 0">
      <input type="number" value="${s.weight}" id="ew-${index}-${si}" placeholder="重量" style="width:70px">
      <input type="number" value="${s.reps || ""}" id="er-${index}-${si}" placeholder="回数" style="width:70px">
      <label><input type="checkbox" id="em-${index}-${si}" ${s.isMax ? "checked" : ""}> max</label>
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
    return {
      weight: Number(document.getElementById(`ew-${index}-${si}`).value),
      reps: r ? Number(r) : 0,
      isMax: document.getElementById(`em-${index}-${si}`).checked
    };
  });

  localStorage.setItem("workout", JSON.stringify(data));
  renderList();
  renderExerciseTable();
  renderPastRecords();
}

// ── CSV エクスポート / インポート ────────────────

function exportCSV() {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const rows = ["record_id,date,name,weight,unit,reps,isMax"];

  data.forEach((d, i) => {
    d.sets.forEach(s => {
      rows.push(`${i},${d.date},${d.name},${s.weight},${s.unit || "kg"},${s.reps || 0},${s.isMax}`);
    });
  });

  const ta = document.getElementById("csvOutput");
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
    const [record_id, date, name, weight] = parts;
    // 7列(unit付き新形式) / 6列(repsあり旧形式) / 5列(repsなし旧形式) に対応
    let unit, reps, isMax;
    if (parts.length >= 7) {
      unit = parts[4] || "kg";
      reps = Number(parts[5]);
      isMax = parts[6].trim() === "true";
    } else if (parts.length === 6) {
      unit = "kg";
      reps = Number(parts[4]);
      isMax = parts[5].trim() === "true";
    } else {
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

function renderPastRecords() {
  const data = JSON.parse(localStorage.getItem("workout") || "[]");
  const today = getToday();

  const byDate = new Map();
  data.forEach((d, i) => {
    const dateKey = d.date.slice(0, 10);
    if (dateKey === today) return;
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
      const sets = d.sets.map(s => s.weight).join(", ");
      return `<div class="exercise"><b>${d.name}</b>: ${sets}</div>`;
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

initCategorySelects();
initPresetSelect();
document.getElementById("unitSelect").value = getUnit();
migrateExerciseList();
mergeDefaultExercises();
renderSelect();
renderExerciseTable();
renderList();
renderPastRecords();
