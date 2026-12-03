/* 자산랜드 sync: GitHub 비공개 Gist로 기기 간 데이터 이어쓰기 */
(function () {
  const A = window.A, SK = 'assetland.sync', DESC = 'assetland-data', FILE = 'assetland.json';
  const cfg = () => { try { return JSON.parse(localStorage.getItem(SK)) || {}; } catch (e) { return {}; } };
  const setCfg = (c) => { try { localStorage.setItem(SK, JSON.stringify(c)); } catch (e) {} };
  const S = (A.sync = { status: '', cfg, busy: false });

  const api = async (path, opt = {}) => {
    const r = await fetch('https://api.github.com' + path, { ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg().token, 'Content-Type': 'application/json' } });
    if (!r.ok) throw new Error(r.status === 401 ? '토큰이 올바르지 않아요' : r.status === 403 || r.status === 404 ? '권한이 없어요 (gist 권한 확인)' : '오류 ' + r.status);
    return r.json();
  };
  const body = () => JSON.stringify({ description: DESC, files: { [FILE]: { content: JSON.stringify(A.state) } } });

  async function findGist() {
    const c = cfg(); if (c.gist) return c.gist;
    const list = await api('/gists?per_page=100');
    const g = list.find((x) => x.description === DESC && x.files && x.files[FILE]);
    if (g) { setCfg({ ...c, gist: g.id }); return g.id; }
    return null;
  }
  async function readRemote(id) {
    const g = await api('/gists/' + id), f = g.files && g.files[FILE]; if (!f) return null;
    const txt = f.truncated ? await fetch(f.raw_url).then((r) => r.text()) : f.content;
    return JSON.parse(txt);
  }
  async function push() {
    if (!cfg().token) return;
    let id = await findGist();
    if (id) await api('/gists/' + id, { method: 'PATCH', body: body() });
    else { const g = await api('/gists', { method: 'POST', body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: JSON.stringify(A.state) } } }) }); setCfg({ ...cfg(), gist: g.id }); }
    S.status = '☁ 저장됨 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }
  const adopt = (remote) => { A._noStamp = true; A.reset(remote); A._noStamp = false; };

  // 시작/수동 동기화: 더 최근 것을 따른다. 반환: 화면을 다시 그려야 하면 true
  S.run = async (askIfDiff) => {
    if (!cfg().token || S.busy) return false;
    S.busy = true; let changed = false;
    try {
      const id = await findGist(), remote = id ? await readRemote(id) : null;
      const lt = A.state.savedAt || '', rt = (remote && remote.savedAt) || '';
      if (remote && rt > lt) {
        if (!askIfDiff || !lt || confirm('클라우드에 더 최근 데이터가 있어요. 불러올까요?\n(취소하면 이 기기 데이터가 클라우드를 덮어써요)')) { adopt(remote); changed = true; S.status = '☁ 클라우드 데이터를 불러왔어요'; }
        else { await push(); }
      } else if (!remote || lt > rt) await push();
      else S.status = '☁ 최신 상태예요';
    } catch (e) { S.status = '☁ 동기화 실패: ' + e.message; }
    S.busy = false; return changed;
  };
  S.connect = async (token) => {
    setCfg({ token: token.trim() }); S.status = '연결 중…';
    const ch = await S.run(true); A.render(); return ch;
  };
  S.disconnect = () => { setCfg({}); S.status = ''; A.render(); };

  let t; A.onSaved = () => { if (!cfg().token) return; clearTimeout(t); t = setTimeout(async () => { try { await push(); } catch (e) { S.status = '☁ 동기화 실패: ' + e.message; } const el = document.querySelector('.syncst'); if (el) el.textContent = S.status; }, 2000); };
})();
