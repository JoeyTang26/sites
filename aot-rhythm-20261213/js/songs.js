// Song catalog: the 46-track Attack on Titan playlist + a built-in demo.

const RAW = [
  // [title_jp, title_cn, artist, era, kind]
  ['紅蓮の弓矢', '红莲的弓矢', 'Linked Horizon', 'S1', 'OP1'],
  ['美しき残酷な世界', '美丽而残酷的世界', '日笠陽子', 'S1', 'ED1'],
  ['自由の翼', '自由之翼', 'Linked Horizon', 'S1', 'OP2'],
  ['great escape', '大逃亡', 'cinema staff', 'S1', 'ED2'],
  ['心臓を捧げよ！', '献出心脏！', 'Linked Horizon', 'S2', 'OP'],
  ['夕暮れの鳥', '黄昏之鸟', '神聖かまってちゃん', 'S2', 'ED'],
  ['Red Swan', '红天鹅', 'YOSHIKI feat. HYDE', 'S3', 'OP1'],
  ['暁の鎮魂歌', '拂晓的镇魂歌', 'Linked Horizon', 'S3', 'ED1'],
  ['憧憬と屍の道', '憧憬与尸骸之路', 'Linked Horizon', 'S3', 'OP2'],
  ['Name of Love', '爱之名', 'cinema staff', 'S3', 'ED2'],
  ['僕の戦争', '我的战争', '神聖かまってちゃん', 'TFS', 'OP1'],
  ['衝撃', '冲击', '安藤裕子', 'TFS', 'ED1'],
  ['The Rumbling', '地鸣', 'SiM', 'TFS', 'OP2'],
  ['悪魔の子', '恶魔之子', 'ヒグチアイ', 'TFS', 'ED2'],
  ['UNDER THE TREE', '树下', 'SiM', 'FINALE', '前篇主题歌'],
  ['最後の巨人', '最后的巨人', 'Linked Horizon', 'FINALE', 'OP'],
  ['いってらっしゃい', '一路走好', 'ヒグチアイ', 'FINALE', 'ED'],
  ['二千年... 若しくは... 二万年後の君へ・・・', '两千年…或是…两万年后的你…', 'Linked Horizon', 'FINALE', '后篇主题歌'],
  ['紅蓮の座標 [劇場版Size]', '红莲的坐标', 'Linked Horizon', 'MOVIE', '剧场版前篇 OP'],
  ['YAMANAIAME', '不止之雨', '澤野弘之', 'MOVIE', '剧场版前篇 ED'],
  ['自由の代償 [劇場版Size]', '自由的代价', 'Linked Horizon', 'MOVIE', '剧场版后篇 OP'],
  ['theDOGS', '群犬', '澤野弘之', 'MOVIE', '剧场版后篇 ED'],
  ['Barricades <MOVIEver.>', '壁垒（剧场版）', '澤野弘之', 'MOVIE', '觉醒的咆哮 主题歌'],
  ['AOT2013-2019', '—', '澤野弘之', 'MOVIE', 'CHRONICLE ED'],
  ['attack ON titan', '进击的巨人', '澤野弘之 feat. MIKA KOBAYASHI', 'INSERT', 'S1 OST'],
  ['The Reluctant Heroes', '不情愿的英雄', '澤野弘之 feat. mpi', 'INSERT', 'S1 OST'],
  ['DOA', '—', '澤野弘之 feat. AIMEE BLACKSCHLEGER', 'INSERT', 'S1 OST'],
  ['Vogel im Käfig', '笼中之鸟', '澤野弘之 feat. Cyua', 'INSERT', 'S1 OST'],
  ['Bauklötze', '积木', '澤野弘之 feat. MIKA KOBAYASHI', 'INSERT', 'S1 OST'],
  ['Call your name', '呼唤你的名字', '澤野弘之 feat. mpi & CASG', 'INSERT', 'S1 OST'],
  ['So ist es immer', '一直如此', '澤野弘之', 'INSERT', '剧场版单曲'],
  ['Barricades', '壁垒', '澤野弘之', 'INSERT', 'S2 OST'],
  ['YouSeeBIGGIRL/T:T', '—', '澤野弘之', 'INSERT', 'S2 OST'],
  ['Call of Silence', '沉默的呼唤', '澤野弘之 feat. SennaRin', 'INSERT', 'S2 OST'],
  ['Zero Eclipse', '零之蚀', '澤野弘之 feat. Laco', 'INSERT', 'S3 OST'],
  ['Apple Seed', '苹果种子', '澤野弘之 feat. mpi', 'INSERT', 'S3 OST'],
  ['Ashes on the Fire', '火中之灰', 'KOHTA YAMAMOTO', 'INSERT', '最终季 OST'],
  ['Splinter Wolf', '裂狼', 'KOHTA YAMAMOTO feat. cumi', 'INSERT', '最终季 OST'],
  ['Nightmare', '噩梦', 'KOHTA YAMAMOTO', 'INSERT', '最终季 OST'],
  ['Helpless World', '无助的世界', '梶裕貴', 'CHAR', '角色歌 01'],
  ['No matter where you are', '无论你在何方', '石川由依', 'CHAR', '角色歌 02'],
  ['Far away', '远方', '井上麻里奈', 'CHAR', '角色歌 03'],
  ['Rusty Honesty', '生锈的诚实', '谷山紀章', 'CHAR', '角色歌 04'],
  ['Alternative Drive', '另一种驱动', '橋詰知久 & 細谷佳正', 'CHAR', '角色歌 05'],
  ['Dark Side Of The Moon', '月之暗面', '神谷浩史', 'CHAR', '角色歌 06'],
  ['Hope Of Mankind', '人类的希望', '小野大輔', 'CHAR', '角色歌 07'],
  ["counter・attack-m'aenkaind", '反击人类', '澤野弘之', 'INSERT', 'S1 OST'],
  ['Call your name <Gv>', '呼唤你的名字（Gv）', '澤野弘之 feat. R!N & Gemie', 'INSERT', 'S3 OST'],
];

// ids that come from user folders rather than the numbered playlist
const EXTRA_IDS = { 46: 'ex90', 47: 'ex98' };

export const ERAS = {
  DEMO: '试玩',
  S1: 'Season 1',
  S2: 'Season 2',
  S3: 'Season 3',
  TFS: 'The Final Season',
  FINALE: '完结篇',
  MOVIE: '剧场版',
  INSERT: '剧中歌',
  CHAR: '角色歌',
};

export const SONGS = [
  {
    id: 'demo',
    title: 'Walls of Sound',
    cn: '城墙之声（内置试玩曲）',
    artist: 'AOT Rhythm · synth',
    era: 'DEMO',
    kind: 'DEMO',
    demo: true,
    src: 'assets/demo.mp3',
  },
  ...RAW.map((r, i) => ({
    id: EXTRA_IDS[i] || 'aot' + String(i + 1).padStart(2, '0'),
    title: r[0],
    cn: r[1],
    artist: r[2],
    era: r[3],
    kind: r[4],
    demo: false,
  })),
];

export const ERA_ORDER = ['DEMO', 'S1', 'S2', 'S3', 'TFS', 'FINALE', 'MOVIE', 'INSERT', 'CHAR'];
