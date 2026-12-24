// The same symptom index is used by all three atlases. Full text lives in the atlas JSON.
const drawingStudy = (() => {
  const entries = [
    ["IL-PRO-206", "NG-096", "暗い服の前で指が読めない", "指の後ろに明るい髪を置く"],
    ["IL-PRO-207", "NG-097", "伏せた顔が一帯の黒になる", "白い袖を両頬に沿わせる"],
    ["VM-PRO-124", "VM-AP-072", "画角が変わると身振りが切れる", "寄りと全身で肘の向きをそろえる"],
    ["IL-PRO-208", "NG-098", "同系色で髪が地と一体になる", "頬に返る毛先だけ光を強める"],
    ["VM-PRO-125", "VM-AP-073", "反りが単なる引きに見える", "顎下と胴の見え方を変える"],
    ["IL-PRO-209", "NG-099", "小さい二人を髪の色でしか見分けられない", "頭上の飾りと目の中の形を変える"],
    ["VM-PRO-130", "VM-AP-083", "人を足しても列が増えたように見えない", "奥へ順に足し、最後だけ下から入れる"],
    ["IL-PRO-210", "NG-100", "密な部屋で横顔を見失う", "前髪の奥に線の少ない面を置く"],
    ["VM-PRO-126", "VM-AP-074", "回転が二枚の左右反転に見える", "背もたれで胴を隠し、顔に続いて膝を戻す"],
    ["DT-PRO-205", "DAP-207", "撮影表示が動く人物に被る", "動く範囲を重ねてから四隅に表示を置く"],
    ["IL-PRO-211", "NG-101", "暗い顔で目が装飾に負ける", "左右の目で反射の形を変える"],
    ["DT-PRO-206", "DAP-208", "飾り文字が目を横切る", "瞳に重なる文字だけを消す"],
    ["IL-PRO-212", "NG-102", "手を大きくすると目線が消える", "二指の間に袖の色を見せる"],
    ["VM-PRO-127", "VM-AP-075", "脇の反応に目を奪われ、主役の返事を見失う", "周囲、口、頭と両手の順に動かす"],
    ["IL-PRO-213", "NG-103", "細密な床に足先が沈む", "床の斜線を減らし、影は残す"],
    ["VM-PRO-128", "VM-AP-076", "靴が左右に滑るだけに見える", "足幅を止めて底と甲を描き分ける"],
    ["IL-PRO-214", "NG-104", "白い目にすると表情が消える", "眉の向きと口の角を残す"],
    ["IL-PRO-215", "NG-105", "暗部で指と髪が貼り付く", "指と髪の境で暖色の縁を切る"],
    ["IL-PRO-216", "NG-106", "袖と髪の重なりで腕の向きが消える", "髪と袖が重なる部分の境を戻す"],
    ["VM-PRO-129", "VM-AP-077", "両手の決めと片脚上げが重なる", "両手がそろう姿勢を見せてから片脚へ移る"]
  ];
  const byId = new Map(entries.map(row => [row[0], row]));
  const mount = document.querySelector('#drawing-study');
  const list = document.createElement('nav');
  list.setAttribute('aria-label', '作画と動きの用途別索引');
  for (const [id, failure, problem, tip] of entries) {
    const area = { VM: 'video', IL: 'illust', DT: 'design' }[id.slice(0, 2)];
    const link = document.createElement('a');
    link.href = '/' + area + '/pro/?tech=' + id;
    for (const [tag, text] of [['strong', problem], ['span', tip], ['small', id + '　' + failure + ' ↗']]) {
      const part = document.createElement(tag);
      part.textContent = text;
      link.append(part);
    }
    list.append(link);
  }
  mount.append(list);
  const query = new URLSearchParams(location.search);
  if (query.get('guide') === 'drawing' || location.hash === '#drawing-study') mount.open = true;

  function openRequested(open) {
    const id = query.get('tech');
    if (!byId.has(id)) return;
    const input = document.querySelector('#searchInput');
    input.value = id;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    open(id);
  }

  function diagram(r, failure, good, esc) {
    const color = good ? '#91e8cd' : '#ffb59c';
    const title = good ? '別の題材で試す順序' : '避けたい失敗　' + failure.id;
    const line = (text, y, size, fill) =>
      '<text x="16" y="' + y + '" fill="' + fill + '" font-size="' + size + '">' + esc(text) + '</text>';
    let body = line(title, 23, 12, color);
    if (good) {
      r.motion_stages.forEach((stage, i) => {
        body += line((i + 1) + '　' + stage, 47 + i * 22, 14, '#fff');
      });
      const peak = Math.max(1, ...r.luma_delta);
      r.luma_delta.forEach((value, i) => {
        const h = Math.max(1, value * 38 / peak);
        body += '<rect x="' + (16 + i * 15.2) + '" y="' + (141 - h) + '" width="12" height="' + h + '" fill="' + color + '"/>';
      });
      body += line('代表20コマの輝度差　' + r.parameters['参照'], 163, 12, '#d2dae8');
    } else {
      const wrap = text => text.match(/.{1,21}/gu) || [];
      const lines = wrap(failure.title || failure.name);
      lines.forEach((text, i) => { body += line(text, 48 + 19 * i, 13, '#fff'); });
      wrap(failure.fix).forEach((text, i) => { body += line(text, 57 + 19 * (lines.length + i), 13, '#d2dae8'); });
    }
    return '<svg viewBox="0 0 320 180" role="img" aria-label="' + esc(title) + '"><rect width="320" height="180" fill="#111820"/>' + body + '</svg>';
  }
  return { has: id => byId.has(id), terms: id => byId.get(id)?.join(' ') || '', openRequested, diagram };
})();
