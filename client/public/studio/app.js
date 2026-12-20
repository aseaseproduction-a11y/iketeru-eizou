"use strict";
const { videos, stats, rows, frames, design, motion } = window.ik,
  $ = id => document.getElementById(id);
const E = x =>
  String(x ?? "").replace(
    /[&<>"']/g,
    a =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        a
      ]
  );
const P = new URLSearchParams(location.search),
  all = new Map(rows.map(x => [x.id, x])),
  byD = id => design.find(d => d.id === id),
  norm = t => String(t).normalize("NFKC").toLowerCase();
const opt = (v, t) => '<option value="' + E(v) + '">' + E(t) + "</option>";
// Only a predefined operation code can enter via the URL fragment.
const operations = new Map([
  [
    "edge",
    [
      "輪郭の外に見出しを置く",
      "主役を動かさず、見出しだけを輪郭の外へ移す。",
      "文字を縮めないと収まらない場合は、独立した文字面に切り替える。",
      "開始・中間・終了時に、主役と見出しの重なりがないか比べる。",
    ],
  ],
  [
    "band",
    [
      "日時と場所を下端にまとめる",
      "日付・会場など支給済みの開催情報を下端に集め、同じ基準線にそろえる。",
      "情報が一つだけの場合や、字幕・操作部品とぶつかる場合は下端に集めない。",
      "最小の掲載幅で日時と場所を一緒に拾えるか確かめる。",
    ],
  ],
  [
    "plane",
    [
      "場面の中の面を使う",
      "場面に元からある無地の面へ題名だけを移す。支給の条件文は水平のまま固定する。",
      "面が傾きすぎる場合や、背景の意味が変わる場合は見送る。",
      "題名の全字が動きの途中でも面から外れないか確かめる。",
    ],
  ],
  [
    "back",
    [
      "文字の背面だけを整える",
      "見出しの背面にだけ単色の面を敷く。写真、文字の位置と大きさは固定する。",
      "商品や表情が隠れる場合は面を取り除き、別案で文字位置を試す。",
      "背景の明暗が切り替わる瞬間に、全文と保護部位が同時に見えるか確認する。",
    ],
  ],
  [
    "air",
    [
      "主役の周囲を空ける",
      "主役の大きさを固定し、任意の装飾だけを輪郭から離す。必須要素は残す。",
      "狭い枠で注記が押し出される場合や、余白が主役と説明を分断する場合は見送る。",
      "縮小時に主役を識別できるか、意味のある近接が保たれるかを比べる。",
    ],
  ],
  [
    "tone",
    [
      "必須文字だけ明暗差を広げる",
      "写真と背景色を保ち、必須文字の明るさだけを背景から離す。",
      "文字の下に明暗が混在してどちらの文字色でも一部が消える場合は面を分ける。",
      "最小幅で価格・条件・固有名詞の一字ずつを原稿と照合する。",
    ],
  ],
  [
    "axis",
    [
      "読み始めの位置をそろえる",
      "同じ情報群に属する見出しと補足の左端をそろえる。文字のサイズ、間隔、原稿を保つ。",
      "左右の独立した列や、数値の桁を読む表では一律に左へそろえない。",
      "表示幅を変えても同じ群の読み始めがそろい、別の群と混ざらないかを確認する。",
    ],
  ],
  [
    "scale",
    [
      "見出しと本文に強弱をつける",
      "本文と注記の大きさを固定し、見出しの太さだけを一段強める。",
      "見出しが折り返す、あるいは必須条件より強い印象を与えて誤認を招く場合は戻す。",
      "縮小した状態で見出し、本文、注記の順と改行位置を原案と比べる。",
    ],
  ],
  [
    "quiet",
    [
      "細部の少ない場所を使う",
      "支給素材を九分割して細部の少ない場所を探し、題名だけを移す。参照作の位置は流用しない。",
      "顔、商品、ロゴ、動く対象の通り道と重なる場合は移動しない。",
      "背景の変化が最大のフレームと最小表示幅で全文を読めるか確認する。",
    ],
  ],
  [
    "cta",
    [
      "主操作だけを塗りにする",
      "優先する操作を依頼者と確認し、主ボタンだけを塗りに、補助ボタンを枠線にする。文言・順序・寸法と押せる範囲は同じに保つ。",
      "同等に提示すべき選択肢では差を付けない。補助ボタンの文字や輪郭が背景に沈む場合は戻す。",
      "最小幅で、主操作を一つ特定できるか、補助操作も読めて押せるかを別々に確認する。",
    ],
  ],
]);
for (const [code, item] of operations)
  $("operation").add(new Option(item[0], code));
function operationFromLink() {
  const code = new URLSearchParams(location.hash.slice(1)).get("op");
  return operations.has(code) ? code : "";
}
let trialId = operationFromLink();
function displayTrial() {
  $("operation").value = trialId;
  $("trial").hidden = !trialId;
  const r = operations.get(trialId);
  if (r) {
    $("act").textContent = r[1];
    $("stop").textContent = "見送る条件　" + r[2];
    $("check").textContent = "比べ方　" + r[3];
  }
}
function setTrial(code) {
  trialId = operations.has(code) ? code : "";
  displayTrial();
  if (trialId) {
    $("design").value = "";
    $("motion").value = $("fm").value || "";
  } else if (active) {
    $("design").value =
      byD($("fd").value)?.id ||
      design.find(d => d.group === active.d[0]?.[0])?.id ||
      "";
    $("motion").value = $("fm").value || ordered(active)[0] || "";
  }
  history.replaceState(
    null,
    "",
    location.pathname + location.search + (trialId ? "#op=" + trialId : "")
  );
  compose();
}
$("operation").onchange = e => setTrial(e.target.value);
$("resetOp").onclick = () => setTrial("");
$("editBrief").onclick = () => {
  if (!active) {
    msg("絞り込みを解除してシーンを選んでください");
    return;
  }
  $("job").focus({ preventScroll: true });
  $("build").scrollIntoView({ block: "start" });
};
displayTrial();
const dopt = design.map(d => opt(d.id, d.name + " ／ " + d.example)).join(""),
  mopt = Object.entries(motion)
    .map(([id, v]) => opt(id, v.name))
    .join("");
$("fd").innerHTML = opt("", "イケてるデザイン　全作例") + dopt;
$("fm").innerHTML = opt("", "モーション図鑑　全技法") + mopt;
$("design").innerHTML = opt("", "操作を追加しない") + dopt;
$("motion").innerHTML = opt("", "動きを追加しない") + mopt;
const time = s =>
  s == null
    ? "区間なし"
    : String(Math.floor(s / 60)).padStart(2, "0") +
      ":" +
      (s % 60).toFixed(2).padStart(5, "0").replace(/\.00$/, "");
const span = x =>
    x.a == null ? "タイトルのみ" : time(x.a) + " – " + time(x.b),
  kind = x =>
    x.a == null ? "映像" : /_c\d+$/.test(x.id) ? "カット" : "シーン";
const pos = [
  "左上",
  "上中央",
  "右上",
  "左中央",
  "中央",
  "右中央",
  "左下",
  "下中央",
  "右下",
];
const ok = h => h && ["present", "term", "queue"].includes(h[0]);
const ordered = x =>
  Object.keys(x.m)
    .filter(k => ok(x.m[k]))
    .sort(
      (a, b) =>
        ["present", "queue", "term"].indexOf(x.m[a][0]) -
        ["present", "queue", "term"].indexOf(x.m[b][0])
    );
const image = x => frames[x.id]?.grid,
  hasReview = x => Object.values(x.m).some(a => a[0] === "present");
const rating = x =>
  Number(x.d.length > 0 && hasReview(x)) * 220 +
  Number(Boolean(image(x))) * 50 +
  Number(hasReview(x)) * 30 +
  Number(x.d.length > 0) * 6 +
  Number(x.related.length > 0) * 2 +
  Number(x.a != null) * 3 +
  Number(x.id === "rON_9zSnU2k_c1") * 200;
// Live scene search covers more videos than the bundled, offline index.
function receiveScene() {
  const id = P.get("s"),
    v = P.get("v"),
    a = Number(P.get("t")),
    b = Number(P.get("end"));
  if (
    !id ||
    !v ||
    !P.has("t") ||
    !P.has("end") ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(v) ||
    !id.startsWith(v + "_s") ||
    !/^\d{1,8}$/.test(id.slice(v.length + 2)) ||
    !(
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      a >= 0 &&
      a < b &&
      b <= 604800
    )
  )
    return;
  const old = all.get(id);
  if (old && old.v === v && old.a === a && old.b === b) return;
  if (!Object.hasOwn(videos, v)) {
    if (["__proto__", "constructor", "prototype"].includes(v)) return;
    videos[v] = { title: "映像 " + v };
  }
  let info = null;
  try {
    const last = JSON.parse(sessionStorage.getItem("ik-studio-scene"));
    if (
      last?.id === id &&
      last.v === v &&
      Number(last.a) === a &&
      Number(last.b) === b
    )
      info = last;
  } catch {}
  const row = {
    id,
    v,
    a,
    b,
    live: true,
    text: String(
      info?.text ||
        "シーン検索から引き継いだ区間。構図と動きは手動で選択できます。"
    ),
    sound: String(info?.sound || ""),
    tags: Array.isArray(info?.tags) ? info.tags.map(String) : [],
    d: [],
    m: {},
    related: [],
  };
  if (info) {
    const text = [row.text, ...row.tags].join(" ");
    const patterns = [
      "余白|空間|コピー|見出し|タイトル|ロゴ|テロップ|背景|タイポ|キャッチ",
      "日時|日付|イベント|告知|写真と文字|近接|上下|セット",
      "寄り|クローズ|拡大|接写|アップ|ズーム|マクロ|大写し|質感|迫力",
      "ラベル|引出|グラフ|注釈|矢印|指示線|線画|吹き出し",
      "歌詞|字幕|文章|一文字|タイポ|キネティック|テキスト|メッセージ|文字|ナレーション",
      "価格|数値|数字|料金|金額|売上|カウント|統計|パーセント",
      "ボタン|操作|CTA|アプリ|クリック|タップ|ウェブ",
      "パネル|カード|スプリット|UI|枠|画面分割|帯|分割|矩形|情報群|グリッド",
      "工程|手順|ステップ|矢印|手続|フロー|順番",
      "強調|差し色|アクセント|色変|モノクロ|一色|ハイライト|コントラスト|反転",
      "料金|価格|割引|金額",
      "淡い|白背景|明るい背景",
      "白文字|白抜き|逆光|白テロップ",
    ];
    patterns.forEach((pat, i) => {
      const hit = text.match(new RegExp(pat, "i"));
      if (hit) row.d.push([i + 1, hit[0]]);
    });
    const haystack = norm(text + " " + row.sound);
    for (const [mid, mo] of Object.entries(motion)) {
      const hit = mo.terms.find(
        word => word.length >= 3 && haystack.includes(norm(word))
      );
      if (hit) row.m[mid] = ["term", hit];
    }
  }
  if (old) rows.splice(rows.indexOf(old), 1);
  const placeholder = all.get(v + "_library");
  if (placeholder) {
    rows.splice(rows.indexOf(placeholder), 1);
    all.delete(placeholder.id);
  }
  for (const x of rows) {
    if (x.v !== v) continue;
    x.related = x.related.filter(k => k !== id);
    if (/_c\d+$/.test(x.id) && Math.min(b, x.b) > Math.max(a, x.a)) {
      x.related.push(id);
      row.related.push(x.id);
    }
  }
  all.set(id, row);
  rows.push(row);
}
receiveScene();
for (const x of rows) {
  const titles = x.d.flatMap(([i]) =>
    design.filter(d => d.group === i).flatMap(d => [d.name, d.example, d.tags])
  );
  x.idx = norm(
    [
      x.v,
      x.id,
      videos[x.v].title,
      x.text,
      x.sound,
      ...x.tags,
      ...titles,
      ...ordered(x).map(k => motion[k].name),
    ].join(" ")
  );
}
function stored(k) {
  try {
    return JSON.parse(localStorage.getItem("ik53-" + k) || "[]");
  } catch {
    return [];
  }
}
function storeData(k, v) {
  try {
    localStorage.setItem("ik53-" + k, JSON.stringify(v));
    return true;
  } catch {
    msg("端末への保存ができません");
    return false;
  }
}
let fav = new Set(stored("fav")),
  notes = stored("notes"),
  active = null,
  mode = ["pair", "review", "fav"].includes(P.get("mode")) ? P.get("mode") : "",
  page = 0,
  matches = [],
  pin = P.get("v") || "",
  timer,
  topic = "",
  chosen = "";
function msg(t) {
  clearTimeout(timer);
  $("msg").hidden = false;
  $("msg").textContent = t;
  timer = setTimeout(() => ($("msg").hidden = true), 3200);
}
function statsLine() {
  const total = Object.keys(frames).length;
  document.querySelector('#modes [value="frames"]').hidden = total === 0;
  document.querySelector('#modes [value="stable"]').hidden = !Object.values(
    frames
  ).some(f => f.temporal.usable);
  $("stats").innerHTML =
    stats.gallery.toLocaleString() +
    "本の映像　／　区間付き " +
    stats.galleryIndexed.toLocaleString() +
    "本<br>" +
    stats.scenes.toLocaleString() +
    "シーン ＋ " +
    stats.cuts.toLocaleString() +
    "カット　／　このタブで計測 " +
    Object.values(frames).filter(f => f.grid).length +
    "件";
}
function setModes() {
  document
    .querySelectorAll("#modes button")
    .forEach(b => b.setAttribute("aria-pressed", mode === b.value));
}
function search(target) {
  const d = byD($("fd").value),
    m = $("fm").value,
    q = norm($("q").value.trim()).split(/\s+/).filter(Boolean);
  matches = rows.filter(
    x =>
      (!pin || x.v === pin) &&
      (!d || x.d.some(t => t[0] === d.group)) &&
      (!m || ok(x.m[m])) &&
      (!mode ||
        {
          stable: !!frames[x.id]?.temporal?.usable,
          review: hasReview(x),
          frames: !!image(x),
          pair: x.related.length > 0,
          fav: fav.has(x.id),
        }[mode]) &&
      q.every(w => x.idx.includes(w))
  );
  const score = x => rating(x) + (m && x.m[m]?.[0] === "present" ? 500 : 0);
  matches.sort((a, b) => (pin ? a.a - b.a : score(b) - score(a)));
  const t = P.has("t") && pin ? Number(P.get("t")) : null;
  if (target && !all.has(target)) {
    active = null;
    matches = [];
    setModes();
    list();
    $("build").hidden = true;
    $("detail").innerHTML =
      "<h2>区間を確認できませんでした</h2><p>シーン検索から開き直すか、条件を解除してください。</p>";
    return;
  }
  let dest =
    matches.find(x => x.id === target) ||
    (t !== null
      ? matches.find(x => x.a !== null && x.a <= t && t < x.b)
      : null) ||
    matches[0];
  page = Math.max(0, Math.floor(matches.indexOf(dest) / 18));
  setModes();

  if (!dest) {
    active = null;
    $("detail").innerHTML =
      "<h2>一致する区間がありません</h2><p>条件を解除して別の題材を試してください。未検出の技法は制作指示で任意に選択できます。</p>";
    $("build").hidden = true;
    list();
    return;
  }
  select(dest.id);
}
function list() {
  $("count").textContent =
    matches.length.toLocaleString() +
    " 件の記録　" +
    (matches.length ? page + 1 : 0) +
    " / " +
    Math.ceil(matches.length / 18);
  $("prev").disabled = page === 0;
  $("next").disabled = (page + 1) * 18 >= matches.length;
  $("results").innerHTML = matches
    .slice(page * 18, page * 18 + 18)
    .map(
      x =>
        '<button data-s="' +
        E(x.id) +
        '" class="item ' +
        (active === x ? "current" : "") +
        '">' +
        (image(x)
          ? '<img alt="" src="' + frames[x.id].images[1] + '">'
          : '<span class="stub">' + kind(x) + "</span>") +
        "<div><small>" +
        (fav.has(x.id) ? "★ " : "") +
        span(x) +
        "</small><strong>" +
        E(videos[x.v].title) +
        "</strong><em>" +
        E(x.text || "区間の分析なし") +
        "</em></div></button>"
    )
    .join("");
}
function evidence(t) {
  if (!t) return "任意で選んだ応用案。実例での使用は未確認。";
  if (t[0] === "present") return "既存検品で確認。" + t[3] + " " + t[4];
  if (t[0] === "queue") return "イケ動の日次候補。動きの確認前。";
  if (t[0] === "term") return "記述に「" + t[1] + "」。使用は未確認。";
  return t[0] === "absent" ? "既存検品で不採用。" : "既存検品では判定保留。";
}
function media(x) {
  let f = frames[x.id];
  const choose =
    '<div class="localFile"><label>手元の動画で文字の置き場所を調べる<input type="file" accept="video/*" id="measure"></label><small>' +
    (x.a == null ? "冒頭の区間を使用。" : "同じ時間軸の動画を選択。") +
    ' 最大7秒間の6点をこのタブ内で計測。動画や画像は送信・保存しません。</small><div id="progress" role="status"></div></div>';
  if (!f?.grid)
    return (
      (x.a == null
        ? '<p class="warn">秒数の登録がないため、構図と動きは手動で選べます。</p>'
        : "") + choose
    );
  const t = f.temporal;
  const box = t?.box || [0, 0, 480, 270],
    i = t?.pick ?? f.quiet,
    usable = !!t?.usable;
  const region =
    "left:" +
    (box[0] + ((i % 3) * (box[2] - box[0])) / 3) / 4.8 +
    "%;top:" +
    (box[1] + (Math.floor(i / 3) * (box[3] - box[1])) / 3) / 2.7 +
    "%;width:" +
    (box[2] - box[0]) / 14.4 +
    "%;height:" +
    (box[3] - box[1]) / 8.1 +
    "%";
  return (
    choose +
    '<div class="hero"><div><div class="stillbox"><img id="still" src="' +
    frames[x.id].images[1] +
    '" alt="選択した手元の動画のサンプル">' +
    (usable ? '<span id="zone" style="' + region + '" hidden></span>' : "") +
    '</div><div class="film">' +
    f.seconds
      .map(
        (s, i) =>
          '<button data-frame="' +
          "abc"[i] +
          '" aria-pressed="' +
          (i === 1) +
          '"><img alt="" src="' +
          f.images[i] +
          '">約 ' +
          time(s) +
          "</button>"
      )
      .join("") +
    "</div>" +
    (usable
      ? '<label class="showZone"><input type="checkbox" id="guide"> 候補位置を画像に重ねる</label>'
      : "") +
    "</div><div><small>" +
    f.samples +
    "時点を比較　／　輪郭の画素率の最大値</small><h3>" +
    (usable
      ? pos[i] +
        "に" +
        (t.polarity[i] === "dark" ? "濃い" : "明るい") +
        "文字を試す"
      : "文字の位置は保留") +
    '</h3><div class="grid">' +
    (t?.peakEdge || f.grid)
      .map(
        (v, n) =>
          '<span class="' +
          (n === i && usable ? "quiet" : "") +
          '">' +
          v.toFixed(1) +
          "%</span>"
      )
      .join("") +
    '</div><p class="muted">' +
    (usable
      ? "候補の推定明暗比は最低 " +
        t.contrast[i].toFixed(1) +
        " 倍。顔・商品・既存の文字との重なりは目視で確認。"
      : "動き・細部・明暗差の条件がそろいません。表示を遅らせるか別の面に。") +
    '</p><div class="swatches">' +
    f.colors
      .map(c => '<span style="background:' + c + '" title="' + c + '"></span>')
      .join("") +
    '</div><p class="muted">中央サンプルの代表色　／　約 ' +
    time(f.seconds[1]) +
    "</p></div></div>"
  );
}
function select(id) {
  let x = all.get(id);
  if (!x) return;
  if (active !== x) {
    $("why").value = "";
    $("outcome").selectedIndex = 0;
  }
  active = x;
  list();
  $("build").hidden = false;
  let v = videos[x.v],
    f = frames[id],
    mi = ordered(x),
    route =
      "/?video=" +
      encodeURIComponent(x.v) +
      (x.a == null ? "" : "&t=" + Math.floor(x.a));
  let ds = byD($("fd").value) || design.find(d => d.group === x.d[0]?.[0]),
    ms = $("fm").value || mi[0] || "";
  $("design").value = trialId ? "" : ds?.id || "";
  $("motion").value = trialId ? $("fm").value : ms;
  $("detail").innerHTML =
    "<small>" +
    kind(x) +
    "　/　" +
    span(x) +
    "　" +
    E(id) +
    '</small><h2 class="headline">' +
    E(v.title) +
    '</h2><div class="tools">' +
    (v.archive
      ? "<span>旧索引のみ</span>"
      : '<a target="_blank" rel="noreferrer" href="' +
        route +
        '">映像を開く ↗</a>') +
    '<button id="same">この映像の全区間</button></div>' +
    media(x) +
    '<p class="introtext"><small>既存の記述　</small>' +
    E(x.text) +
    '</p><div id="cards"></div><div class="metadata"><p class="muted">関連候補　／　クリックで制作指示に反映</p><div class="tags">' +
    x.d
      .map(([n, w]) => {
        let a = design.find(t => t.group === n);
        return '<button data-d="' + a.id + '">' + E(a.name) + "</button>";
      })
      .join("") +
    mi
      .map(k => '<button data-m="' + k + '">' + E(motion[k].name) + "</button>")
      .join("") +
    "</div>" +
    (x.related.length
      ? '<p class="muted">同じ映像で時間が重なる区間</p><div class="tags">' +
        x.related
          .map(
            k =>
              '<button data-jump="' +
              k +
              '">' +
              kind(all.get(k)) +
              " " +
              span(all.get(k)) +
              "</button>"
          )
          .join("") +
        "</div>"
      : "") +
    "<details><summary>出典と判定の限界</summary><p>" +
    E(x.sound ? "音の索引記述　" + x.sound : "音の分析記述なし") +
    "</p><p>区間は" +
    (x.a == null
      ? "未登録"
      : x.live
        ? "シーン検索から引き継いだ時刻（リンク指定）"
        : kind(x) === "カット"
          ? "モーション図鑑の公開区間"
          : "映像サイトのシーン索引") +
    "。構図は関連語から選んだ応用候補。" +
    (f?.grid
      ? "手元の動画を黒帯も含めて9領域に分け、隣接画素の明暗差から輪郭を推定。各領域でサンプル間の輝度変化、輪郭率、白または黒の文字との推定明暗比を比較。全フレームの安全性を保証しません。時刻は抽出対象の概算で、フレーム確定値ではありません。"
      : "") +
    "重複する区間を同じ技法の証明には使いません。</p></details></div>";
  if ($("guide"))
    $("guide").onchange = () => ($("zone").hidden = !$("guide").checked);
  $("same").onclick = () => {
    clearAll();
    pin = x.v;
    $("q").placeholder = "この映像内を検索";
    search(x.id);
  };
  if ($("measure"))
    $("measure").onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.disabled = true;
      $("progress").textContent = "動画の6時点を確認しています…";
      try {
        const result = await sampleClip(file, x);
        if (active !== x || !e.target.isConnected) return;
        frames[x.id] = result;
        statsLine();
        const d = $("design").value,
          m = $("motion").value;
        select(x.id);
        $("design").value = d;
        $("motion").value = m;
        compose();
      } catch (err) {
        if (e.target.isConnected) {
          $("progress").textContent =
            err.message === "range"
              ? "この区間を含む長さの動画を選んでください。"
              : "動画を読み取れませんでした。別の形式でお試しください。";
          e.target.disabled = false;
          e.target.value = "";
        }
      }
    };
  compose();
  const url = new URLSearchParams({ s: x.id });
  if (pin) url.set("v", pin);
  if (x.live) {
    url.set("v", x.v);
    url.set("t", String(x.a));
    url.set("end", String(x.b));
  }
  if ($("fd").value) url.set("d", $("fd").value);
  if ($("fm").value) url.set("m", $("fm").value);
  if (mode && mode !== "frames" && mode !== "stable") url.set("mode", mode);
  history.replaceState(
    null,
    "",
    "/studio/?" + url + (trialId ? "#op=" + trialId : "")
  );
}
function compose() {
  if (!active) return;
  let x = active,
    d = byD($("design").value),
    mid = $("motion").value,
    m = motion[mid],
    f = frames[x.id],
    t = x.m[mid],
    word = x.d.find(a => a[0] === d?.group)?.[1],
    keep = $("keep").value.trim();
  const can = $("crop").value === "part" && !!keep;
  const blocked = d?.group === 3 && !can,
    negative = ["absent", "unclear"].includes(t?.[0]);
  const protect = can
    ? "許可範囲で部分掲載可。「" + keep + "」は切らない。"
    : ($("crop").value === "whole"
        ? "必ず全形を保つ。"
        : "掲載範囲か保護部位を確認するまで切り取りを保留。") +
      (keep ? " 保護対象　" + keep : "");
  $("cards").innerHTML =
    '<div class="cols"><div class="card"><small>01　イケデ</small>' +
    (d
      ? "<h3>" +
        E(d.name) +
        "</h3><p>" +
        E(d.why) +
        '</p><p class="reason">' +
        (word
          ? "関連語「" + E(word) + "」。同じ構図かは要確認。"
          : "任意の比較作例") +
        '</p><a href="/design/' +
        (d.id.startsWith("dt-") ? "techniques/" + d.id + "/" : "#" + d.id) +
        '">' +
        E(d.example) +
        "を開く ↗</a>"
      : "<p>上で選んだ操作、または下で指定した作例を使用。</p>") +
    '</div><div class="card"><small>02　イケ動</small>' +
    (m
      ? "<h3>" +
        E(m.name) +
        "</h3><p>" +
        E(m.check) +
        '</p><p class="reason">' +
        E(evidence(t)) +
        '</p><a href="/motion?tech=' +
        mid +
        '">動きとレシピを見る ↗</a>'
      : "<p>動きは未特定。下から技法を追加できます。</p>") +
    "</div></div>";
  const trial = operations.get(trialId);
  const brief = [
    "依頼　" +
      ($("job").value.trim() ||
        "目的、原稿、寸法、尺、素材の支給を確認後に制作する。"),
    "固定　" +
      protect +
      " 支給原稿と数値を保持。参考の素材・ロゴ・文言を転用しない。",
    trial
      ? "構図の比較　" +
        trial[1] +
        " 見送る条件　" +
        trial[2] +
        " 比べ方　" +
        trial[3]
      : d && !blocked
        ? "構図　" + d.why + " 見送り例　" + d.limit
        : "構図　現状を維持。",
    m && !negative
      ? "動きの提案　" + m.name + "。" + m.check + " 除外条件　" + m.limit
      : trial
        ? "動き　原案の動きを固定する。"
        : "動き　追加しない。",
    d && !blocked && m && !negative
      ? "静止画の作例からの着想　" + d.idea + " 題材は置き換える。"
      : "",
    trial
      ? ""
      : f?.temporal?.usable
        ? "選択した手元の動画の" +
          f.samples +
          "時点で候補になった" +
          pos[f.temporal.pick] +
          "に" +
          (f.temporal.polarity[f.temporal.pick] === "dark"
            ? "濃い"
            : "明るい") +
          "文字を試す。支給素材でも先頭・中間・末尾で主役と重ならないことを確認。重なれば位置か表示時間を変える。"
        : f?.grid
          ? "文字位置は保留。動きと文字を別の時間に分けるか、独立した文字面を比較する。"
          : "",
    "出力　写真、文字、装飾を独立した編集可能なレイヤーに分ける。原案と一操作だけ変えた案を比較し、主役の欠け・必須文字の判読・動きの必要性を確認する。効果がなければ原案を残す。",
  ]
    .filter(Boolean)
    .join("\n\n");
  $("brief").textContent = brief;
  $("risk").textContent =
    (blocked ? "切り取り技法を指示から除外しました。" : "") +
    (negative ? "既存検品で確認できなかった動きは除外しました。" : "");
  topic = blocked ? null : d?.id || null;
  chosen = negative ? null : mid || null;
  $("mark").textContent = fav.has(x.id) ? "★ 保存済み" : "☆ この区間を保存";
  $("notes").innerHTML = notes
    .filter(n => n.id === x.id)
    .map(n => '<p class="note">' + E(n.outcome + "　" + n.reason) + "</p>")
    .join("");
}
function clearAll() {
  pin = "";
  mode = "";
  $("q").value = "";
  $("q").placeholder = "映像名・字幕・構図・技法で検索";
  $("fd").value = "";
  $("fm").value = "";
}
$("clear").onclick = () => {
  clearAll();
  search();
};
for (const id of ["q", "fd", "fm"]) $(id).oninput = () => search();
$("modes").onclick = e => {
  if (e.target.tagName === "BUTTON") {
    mode = e.target.value;
    search();
  }
};
for (let id of ["prev", "next"])
  $(id).onclick = () => {
    page += id === "prev" ? -1 : 1;
    list();
    $("results").scrollTo(0, 0);
  };
$("results").onclick = e => {
  let b = e.target.closest("[data-s]");
  if (b) {
    select(b.dataset.s);
    $("focus").scrollIntoView({ block: "start" });
  }
};
$("detail").onclick = e => {
  let b = e.target.closest("button");
  if (!b) return;
  let { d, m, frame, jump } = b.dataset;
  if (d && trialId) setTrial("");
  if (d) $("design").value = d;
  if (m) $("motion").value = m;
  if (d || m) compose();
  if (jump) {
    clearAll();
    pin = active.v;
    search(jump);
  }
  if (frame) {
    $("still").src = frames[active.id].images["abc".indexOf(frame)];
    document
      .querySelectorAll("[data-frame]")
      .forEach(z => z.setAttribute("aria-pressed", z === b));
  }
};
for (let id of ["motion", "design", "crop", "keep", "job"])
  $(id).oninput = () => {
    if (id === "design" && trialId) {
      const selected = $("design").value,
        motion = $("motion").value;
      setTrial("");
      $("design").value = selected;
      $("motion").value = motion;
    }
    if (id === "job" && $("crop").value === "part") {
      $("crop").value = "unknown";
      $("keep").value = "";
    }
    compose();
  };
$("mark").onclick = () => {
  let k = active.id;
  fav.has(k) ? fav.delete(k) : fav.add(k);
  storeData("fav", [...fav]);
  if (mode === "fav") search();
  else {
    list();
    compose();
  }
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("brief").textContent);
    msg("制作指示をコピーしました");
  } catch {
    let r = document.createRange();
    r.selectNodeContents($("brief"));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    msg("選択部分をコピーしてください");
  }
};
function dl(name, v) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(v, null, 2)], { type: "application/json" })
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function meta() {
  return {
    id: active.id,
    video: active.v,
    start: active.a,
    end: active.b,
    design: topic,
    motion: chosen,
    operation: trialId || null,
    evidence: active.m[chosen]?.[0] || "unconfirmed",
  };
}
$("json").onclick = () =>
  dl("ikede-" + active.id, {
    ...meta(),
    version: "5.5-web",
    imageMetrics: frames[active.id]
      ? { ...frames[active.id], images: undefined }
      : null,
    brief: $("brief").textContent,
  });
$("note").onclick = () => {
  if (!$("why").value.trim()) return msg("理由を記入してください");
  const r = {
    ...meta(),
    at: new Date().toISOString(),
    reason: $("why").value.trim(),
    outcome: $("outcome").value,
  };
  if (storeData("notes", [...notes, r])) {
    notes.push(r);
    $("why").value = "";
    compose();
    msg("この端末に記録しました");
  }
};
$("export").onclick = () => dl("ikede-notes", notes);
$("fd").value = byD(P.get("d"))?.id || "";
$("fm").value = Object.hasOwn(motion, P.get("m")) ? P.get("m") : "";
if (
  $("fm").value &&
  !rows.some(x => ok(x.m[$("fm").value])) &&
  !$("fd").value &&
  !pin
) {
  const target = $("fm").value;
  $("fm").value = "";
  statsLine();
  search(P.get("s"));
  if (active) {
    $("motion").value = target;
    compose();
    $("risk").textContent =
      "この技法の参考区間は未登録です。応用案として選択しました。";
    msg("参考区間がないため、応用案として選択しました。");
  }
} else {
  statsLine();
  search(P.get("s"));
}
