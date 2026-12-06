const fs = require('fs');

const OWNER = '7aGiven';
const REPO = 'Phigros_Resource';
const CHART_BRANCH = 'chart';

// 難易度の表示順を固定
const DIFF_ORDER = ['EZ', 'HD', 'IN', 'AT'];

async function main() {
  let songs = [];
  if (fs.existsSync('songs.json')) {
    songs = JSON.parse(fs.readFileSync('songs.json', 'utf8'));
  }
  const songMap = new Map(songs.map(s => [s.id, s]));

  // GitHub Trees API で chart ブランチの全ファイル一覧を取得
  const treeUrl = `https://github.com{OWNER}/${REPO}/git/trees/${CHART_BRANCH}?recursive=1`;
  const res = await fetch(treeUrl, {
    headers: { 'User-Agent': 'Phigros-Resource-Downloader' }
  });
  const data = await res.json();

  if (!data.tree) {
    console.error('ツリー取得失敗:', data);
    process.exit(1);
  }

  for (const item of data.tree) {
    // "{ID}/{EZ|HD|IN|AT}.json" に一致するパスを抽出
    const match = item.path.match(/^([^/]+)\/(EZ|HD|IN|AT)\.json$/);
    if (match) {
      const [, songId, diff] = match;

      if (!songMap.has(songId)) {
        // ID "(曲名).(作曲者).0" から曲名と作曲者を分離
        const parts = songId.split('.');
        const name = parts[0] || songId;
        // 末尾の "0" を除いた中間部分を作曲者名として結合
        const composer = parts.length >= 3 ? parts.slice(1, -1).join('.') : (parts[1] || 'Unknown');

        songMap.set(songId, {
          id: songId,
          name: name,
          composer: composer,
          difficulties: []
        });
      }

      const entry = songMap.get(songId);
      if (!entry.difficulties.includes(diff)) {
        entry.difficulties.push(diff);
        entry.difficulties.sort((a, b) => DIFF_ORDER.indexOf(a) - DIFF_ORDER.indexOf(b));
      }
    }
  }

  // 曲名順（アルファベット・五十音順）にソートして保存
  const updatedList = Array.from(songMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync('songs.json', JSON.stringify(updatedList, null, 2));
  console.log(`更新完了: 全 ${updatedList.length} 曲`);
}

main();

