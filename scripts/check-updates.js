const fs = require('fs');

const OWNER = '7aGiven';
const REPO = 'Phigros_Resource';
const CHART_BRANCH = 'chart';
const INFO_BRANCH = 'info';
const DIFF_ORDER = ['EZ', 'HD', 'IN', 'AT'];

async function main() {
  const apiHost = 'api.github' + '.com';
  const rawHost = 'raw.githubusercontent' + '.com';

  // GitHub API用の認証ヘッダー（レート制限回避）
  const apiHeaders = { 'User-Agent': 'Phigros-Resource-Downloader' };
  if (process.env.GITHUB_TOKEN) {
    apiHeaders['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  // 1. infoブランチから info.tsv を取得
  const infoUrl = `https://${rawHost}/${OWNER}/${REPO}/${INFO_BRANCH}/info.tsv`;
  const infoRes = await fetch(infoUrl, {
    headers: { 'User-Agent': 'Phigros-Resource-Downloader' }
  });

  const infoMap = new Map();
  if (infoRes.ok) {
    const tsvText = await infoRes.text();
    for (const line of tsvText.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split('\t');
      const baseId = cols[0]?.trim();
      if (baseId) {
        infoMap.set(baseId, {
          name: cols[1]?.trim() || '',
          composer: cols[2]?.trim() || '',
          illustrator: cols[3]?.trim() || '',
          charters: {
            EZ: cols[4]?.trim() || 'Unknown',
            HD: cols[5]?.trim() || 'Unknown',
            IN: cols[6]?.trim() || 'Unknown',
            AT: cols[7]?.trim() || 'Unknown'
          }
        });
      }
    }
    console.log(`info.tsv 読み込み完了: ${infoMap.size} 件`);
  } else {
    console.warn('info.tsv の取得に失敗:', infoRes.status);
  }

  // 2. infoブランチから difficulty.tsv（スペル揺れ diffculty.tsv にも対応）を取得
  let diffRes = await fetch(`https://${rawHost}/${OWNER}/${REPO}/${INFO_BRANCH}/difficulty.tsv`, {
    headers: { 'User-Agent': 'Phigros-Resource-Downloader' }
  });
  if (!diffRes.ok) {
    diffRes = await fetch(`https://${rawHost}/${OWNER}/${REPO}/${INFO_BRANCH}/diffculty.tsv`, {
      headers: { 'User-Agent': 'Phigros-Resource-Downloader' }
    });
  }

  const diffMap = new Map();
  if (diffRes.ok) {
    const diffText = await diffRes.text();
    for (const line of diffText.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split('\t');
      const baseId = cols[0]?.trim();
      if (baseId) {
        diffMap.set(baseId, {
          EZ: cols[1]?.trim() || '',
          HD: cols[2]?.trim() || '',
          IN: cols[3]?.trim() || '',
          AT: cols[4]?.trim() || ''
        });
      }
    }
    console.log(`difficulty.tsv 読み込み完了: ${diffMap.size} 件`);
  } else {
    console.warn('difficulty.tsv の取得に失敗:', diffRes.status);
  }

  // 3. chartブランチから全フォルダ・難易度一覧を取得
  const treeUrl = `https://${apiHost}/repos/${OWNER}/${REPO}/git/trees/${CHART_BRANCH}?recursive=1`;
  const treeRes = await fetch(treeUrl, { headers: apiHeaders });
  const data = await treeRes.json();

  if (!data.tree) {
    console.error('ツリー取得失敗:', data);
    process.exit(1);
  }

  const songMap = new Map();

  for (const item of data.tree) {
    const match = item.path.match(/^([^/]+)\/(EZ|HD|IN|AT)\.json$/);
    if (match) {
      const [, songId, diff] = match;

      if (!songMap.has(songId)) {
        const baseId = songId.replace(/\.\d+$/, '');
        const meta = infoMap.get(baseId);
        const levels = diffMap.get(baseId) || {};

        const parts = songId.split('.');
        const fallbackName = parts[0] || songId;
        const fallbackComposer = parts.length >= 3 ? parts.slice(1, -1).join('.') : (parts[1] || 'Unknown');

        songMap.set(songId, {
          id: songId,
          name: meta?.name || fallbackName,
          composer: meta?.composer || fallbackComposer,
          illustrator: meta?.illustrator || 'Unknown',
          charters: meta?.charters || {},
          levels: levels,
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
  console.log(`songs.json 更新完了: 全 ${updatedList.length} 曲`);
}

main();
