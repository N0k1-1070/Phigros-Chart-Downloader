const fs = require('fs');

const OWNER = '7aGiven';
const REPO = 'Phigros_Resource';
const CHART_BRANCH = 'chart';
const DIFF_ORDER = ['EZ', 'HD', 'IN', 'AT'];

async function main() {
  let songs = [];
  if (fs.existsSync('songs.json')) {
    songs = JSON.parse(fs.readFileSync('songs.json', 'utf8'));
  }
  const songMap = new Map(songs.map(s => [s.id, s]));

  // URLが自動短縮されないよう分割して結合
  const apiHost = 'api.github' + '.com';
  const treeUrl = `https://${apiHost}/repos/${OWNER}/${REPO}/git/trees/${CHART_BRANCH}?recursive=1`;

  const res = await fetch(treeUrl, {
    headers: { 'User-Agent': 'Phigros-Resource-Downloader' }
  });

  if (!res.ok) {
    console.error('APIリクエスト失敗:', res.status, await res.text());
    process.exit(1);
  }

  const data = await res.json();

  if (!data.tree) {
    console.error('ツリー取得失敗:', data);
    process.exit(1);
  }

  for (const item of data.tree) {
    const match = item.path.match(/^([^/]+)\/(EZ|HD|IN|AT)\.json$/);
    if (match) {
      const [, songId, diff] = match;

      if (!songMap.has(songId)) {
        const parts = songId.split('.');
        const name = parts[0] || songId;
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

  const updatedList = Array.from(songMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync('songs.json', JSON.stringify(updatedList, null, 2));
  console.log(`更新完了: 全 ${updatedList.length} 曲`);
}

main();
