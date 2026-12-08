'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

// 在 vm 沙箱里加载 pinyin.js，模拟浏览器 self 全局
function loadPinyin() {
  const sandbox = { Intl, console };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(root, 'static', 'pinyin.js'), 'utf8');
  vm.runInContext(code, sandbox);
  return sandbox.PinyinLib;
}

test('拼音库已正确暴露 convert/toPinyin', () => {
  const P = loadPinyin();
  assert.equal(typeof P.convert, 'function');
  assert.equal(typeof P.toPinyin, 'function');
});

test('常用歌手/歌名全拼与首字母正确', () => {
  const P = loadPinyin();
  assert.equal(P.convert('周杰伦').full, 'zhoujielun');
  assert.equal(P.convert('周杰伦').initials, 'zjl');
  assert.equal(P.convert('晴天').full, 'qingtian');
  assert.equal(P.convert('晴天').initials, 'qt');
  assert.equal(P.convert('林俊杰').full, 'linjunjie');
  assert.equal(P.convert('林俊杰').initials, 'ljj');
});

test('英文保持原样', () => {
  const P = loadPinyin();
  assert.equal(P.convert('Nekomata Master').full, 'nekomata master');
});

test('搜索匹配逻辑：全拼/首字母/汉字/跨字段组合', () => {
  const P = loadPinyin();
  // 与 index.html 里 search() 同构的最小实现
  const songs = [
    { title: '晴天', artist: '周杰伦', album: '叶惠美' },
    { title: '江南', artist: '林俊杰', album: '第二天堂' },
    { title: 'squall', artist: 'Nekomata Master', album: 'COLORS' },
  ];
  const indexed = songs.map((s) => {
    const ti = P.convert(s.title), ar = P.convert(s.artist), al = P.convert(s.album);
    return {
      title: s.title.toLowerCase(), artist: s.artist.toLowerCase(), album: s.album.toLowerCase(),
      pyFull: ti.full + ' ' + ar.full + ' ' + al.full,
      pyInit: ti.initials + ' ' + ar.initials + ' ' + al.initials,
    };
  });
  function search(raw) {
    const q = (raw || '').trim().toLowerCase();
    if (!q) return indexed;
    const terms = q.split(/\s+/).filter(Boolean);
    return indexed.filter((x) => terms.every((t) =>
      x.title.includes(t) || x.artist.includes(t) || x.album.includes(t) ||
      x.pyFull.includes(t) || x.pyInit.includes(t)));
  }
  assert.equal(search('晴天').length, 1);
  assert.equal(search('qingtian').length, 1);
  assert.equal(search('qt').length, 1);
  assert.equal(search('zjl').length, 1);
  assert.equal(search('周杰伦').length, 1);
  assert.equal(search('zhoujielun qingtian').length, 1); // 跨字段组合
  assert.equal(search('squall nekomata').length, 1);
  assert.equal(search('不存在的歌').length, 0);
});

test('plugin.json 关键字段齐全', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'plugin.json'), 'utf8'));
  assert.equal(m.entryPath, 'pinyin-search');
  assert.ok(m.permissions.includes('songs.read'));
  assert.ok(m.download_url && m.download_url.includes('pinyin-search'));
});
