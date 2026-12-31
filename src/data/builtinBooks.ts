import { deleteBook, getAllBooks, getBook, saveBookWithAssets } from '../services/db';
import { buildBookZipBlob } from '../services/zipPackage';
import { publicAssetUrl } from '../utils/publicUrl';
import { STORIES_L1 } from './storiesL1';
import { STORIES_L2 } from './storiesL2';
import { STORIES_L3 } from './storiesL3';
import { applyAvailableCinemaScenes } from './cinemaExpander';
import type { BookManifest, BookRecord } from '../types/models';

export const BUILTIN_SCHEMA_VERSION = 7;

const STORY_L4_BAMBOO_BRIDGE: BookManifest = {
  id: 'story_004',
  title: 'The Young Inventor of Bamboo Bridge',
  titleZh: '竹桥小发明家',
  level: 4,
  gradeLabel: '五六年级 · 独立',
  category: '中国经典',
  author: '都江堰治水灵感 · ReadSeed 原创',
  description: '灵感源自两千年前都江堰竹笼治水智慧，讲述少年林如何顺应自然水流造出稳固竹桥。',
  cover: '/illustrations/story_004/scene1.jpg',
  pages: [
    {
      pageNumber: 1,
      image: '/illustrations/story_004/scene1.jpg',
      sceneVisual: { backdrop: 'mountain_valley', subjects: ['mountain', 'water', 'boy'], captionZh: '薄雾山谷溪岸边，暴雨常冲垮汀步石；少年林静心观察水流如何绕过河石' },
      sentences: [
        { id: 's1', en: 'In a misty emerald valley near the Sichuan mountains, a swift river divided two peaceful villages.', zh: '在靠近四川群山的薄雾翠谷里，一条湍急河流隔开了两个宁静村庄。' },
        { id: 's2', en: 'Whenever heavy summer rain arrived, the low wooden stepping stones disappeared underwater.', zh: '每当夏季大雨来临，低矮的木质汀步石就会被河水淹没。' },
        { id: 's3', en: 'Twelve-year-old Lin crouched quietly on the pebbled riverbank observing how currents curved around stones.', zh: '十二岁的林蹲在鹅卵石河岸边，静静观察水流如何顺势绕过圆石。' },
        { id: 's4', en: 'He remembered an ancient story about Dujiangyan engineers who tamed mighty rivers with woven bamboo baskets!', zh: '他想起了古老的都江堰智慧——古代工程师曾用编织竹笼装满卵石来疏导江河！' },
      ],
    },
    {
      pageNumber: 2,
      image: '/illustrations/story_004/scene2.jpg',
      sceneVisual: { backdrop: 'cozy_room', subjects: ['bridge', 'book', 'pebbles'], captionZh: '木工作台摊开竹桥设计草图，林决定编织透水石笼作为稳固桥墩而非硬堵水流' },
      sentences: [
        { id: 's5', en: 'Back at his sunlit workbench, Lin sketched a graceful arched bridge in his handmade notebook.', zh: '回到洒满阳光的木工作台，林在手工笔记本里画出优雅的拱形竹桥草图。' },
        { id: 's6', en: 'Solid concrete walls fight the roaring flood and often crack, Lin explained to the villagers.', zh: '“实心硬墙跟洪水硬碰硬，很容易被冲裂。”林向乡亲们解释道。' },
        { id: 's7', en: 'Instead, flexible bamboo baskets filled with heavy river pebbles let excess water pass gently through!', zh: '“而装满厚重鹅卵石的柔韧竹笼，既沉稳牢靠，又能让多余水流柔和穿过！”' },
        { id: 's8', en: 'Inspired by his clever blueprint, neighbors gathered strong green bamboo poles and smooth river stones.', zh: '被他的巧妙蓝图打动，邻居们纷纷收集来结实青竹竿与光滑河石。' },
      ],
    },
    {
      pageNumber: 3,
      image: '/illustrations/story_004/scene3.jpg',
      sceneVisual: { backdrop: 'mountain_valley', subjects: ['bridge', 'boy', 'family'], captionZh: '乡亲们齐心协力编织竹笼、架设拱形竹步道，一座兼具柔韧与力量的竹桥落成' },
      sentences: [
        { id: 's9', en: 'Working side by side along the cool riverbank, young and old wove sturdy cylindrical bamboo cages.', zh: '在清凉的河岸边，老老少少齐心协力编织出一个个坚固圆筒竹笼。' },
        { id: 's10', en: 'They packed the baskets tightly with gray pebbles to form rock-solid yet breathable bridge pillars.', zh: '大家把灰鹅卵石紧密填进竹笼，筑成稳如磐石又能透水的桥墩。' },
        { id: 's11', en: 'Across those pillars, carpenters arched a curved woven-bamboo walkway high above the rushing waves.', zh: '在桥墩之上，木匠们架起一道高出浪面的拱形竹编人行步道。' },
        { id: 's12', en: 'Soon the true test arrived—dark thunderclouds rolled over the valley and poured heavy rain all night!', zh: '很快真正的考验降临——乌云翻滚，一场倾盆暴雨下了整整一夜！' },
      ],
    },
    {
      pageNumber: 4,
      image: '/illustrations/story_004/scene4.jpg',
      sceneVisual: { backdrop: 'morning_meadow', subjects: ['bridge', 'rainbow', 'boy', 'sun'], captionZh: '雨过天晴彩虹高挂，新竹桥在洪水中安然无恙，孩子们每天都能安全走过河去上学' },
      sentences: [
        { id: 's13', en: 'At dawn, the roaring river flowed smoothly between the stone-filled bamboo baskets without toppling a pole!', zh: '黎明时分，奔涌的河水从石笼桥墩间顺畅流过，一根竹竿也没晃动！' },
        { id: 's14', en: 'A gentle pastel rainbow arched across the sunlit valley as smiling children walked safely to school.', zh: '柔和的彩虹横跨阳光山谷，微笑的孩子们安全地走过竹桥去上学。' },
        { id: 's15', en: 'Everyone cheered for Lin, yet he pointed to the sparkling current and smiled wisely.', zh: '大家齐声为林欢呼喝彩，他却指着闪亮江水露出充满智慧的微笑。' },
        { id: 's16', en: 'True science works in harmony with nature rather than fighting stubbornly against it!', zh: '真正的科学是顺应并与自然和谐共处，而不是盲目与自然对抗！' },
      ],
    },
  ],
};

// Curated 50-book Masterpiece Library — automatically expands any book to 5–12 cinema scenes as HD art slots are added on disk!
export const BUILTIN_BOOK_MANIFESTS: BookManifest[] = [
  ...STORIES_L1,
  ...STORIES_L2,
  ...STORIES_L3,
  STORY_L4_BAMBOO_BRIDGE,
].map(applyAvailableCinemaScenes);

// Dedicated sample story exported as a .zip package
export const SAMPLE_ZIP_BOOK_MANIFEST: BookManifest = {
  id: 'story_005_tea_garden',
  title: "Grandpa's Tea Garden",
  titleZh: '爷爷的茶园',
  level: 2,
  gradeLabel: '二年级 · 入门',
  category: '中国经典',
  author: 'ReadSeed 示例绘本包',
  description: '标准 .zip 外部导入示例绘本：含水彩高清配图与自然童声 MP3，跟着爷爷在春日山坡采摘嫩绿茶芽。',
  cover: 'cover.jpg',
  pages: [
    {
      pageNumber: 1,
      image: 'images/scene1.jpg',
      sentences: [
        { id: 'p1_s1', en: 'Grandpa wakes up early in spring.', zh: '春天里，爷爷每天起得很早。', audio: 'audio/p1_s1.mp3' },
        { id: 'p1_s2', en: 'He grows fresh green tea on a sunny hill.', zh: '他在向阳的山坡上种着新鲜的绿茶。', audio: 'audio/p1_s2.mp3' },
        { id: 'p2_s1', en: 'We carry a small bamboo basket together.', zh: '我们一起背着一只小竹篮。', audio: 'audio/p2_s1.mp3' },
      ],
    },
    {
      pageNumber: 2,
      image: 'images/scene2.jpg',
      sentences: [
        { id: 'p2_s2', en: 'I carefully pick tender green leaves from the trees.', zh: '我仔细地从茶树上采摘嫩绿的茶叶。', audio: 'audio/p2_s2.mp3' },
        { id: 'p3_s1', en: 'Grandpa gives me a warm cup of tea.', zh: '爷爷递给我一杯暖暖的茶。', audio: 'audio/p3_s1.mp3' },
        { id: 'p3_s2', en: 'The aroma is sweet, and the morning air feels cool.', zh: '茶香甘甜，清晨的空气格外清爽。', audio: 'audio/p3_s2.mp3' },
      ],
    },
  ],
};

export async function seedBuiltinBooksIfNeeded(): Promise<void> {
  const validBuiltinIds = new Set(BUILTIN_BOOK_MANIFESTS.map((m) => m.id));
  const existingBooks = await getAllBooks();

  // Remove discarded old builtin stories cleanly when upgrading library curation
  for (const oldBook of existingBooks) {
    if (oldBook.source === 'builtin' && !validBuiltinIds.has(oldBook.id)) {
      await deleteBook(oldBook.id);
    }
  }

  const now = Date.now();
  for (let i = 0; i < BUILTIN_BOOK_MANIFESTS.length; i += 1) {
    const manifest = BUILTIN_BOOK_MANIFESTS[i];
    const existing = await getBook(manifest.id);
    const pagesChanged =
      !existing ||
      existing.pages.length !== manifest.pages.length ||
      existing.cover !== manifest.cover ||
      existing.pages.some((p, idx) => p.image !== manifest.pages[idx]?.image);
    if (
      !existing ||
      (existing.source === 'builtin' &&
        ((existing.builtinVersion || 1) < BUILTIN_SCHEMA_VERSION || pagesChanged))
    ) {
      const record: BookRecord = {
        ...manifest,
        source: 'builtin',
        importedAt: existing?.importedAt || now + i,
        pageCount: manifest.pages.length,
        builtinVersion: BUILTIN_SCHEMA_VERSION,
      };
      await saveBookWithAssets(record, []);
    }
  }
}

async function fetchPublicBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(publicAssetUrl(url));
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function createSampleImportZipBlob(): Promise<Blob> {
  const assets: Array<{ path: string; blob: Blob }> = [];

  const scene1Blob = await fetchPublicBlob('/illustrations/story_005_tea_garden/scene1.jpg');
  const scene2Blob = await fetchPublicBlob('/illustrations/story_005_tea_garden/scene2.jpg');

  if (scene1Blob) {
    assets.push({ path: 'cover.jpg', blob: scene1Blob });
    assets.push({ path: 'images/scene1.jpg', blob: scene1Blob });
  }
  if (scene2Blob) {
    assets.push({ path: 'images/scene2.jpg', blob: scene2Blob });
  }

  for (const page of SAMPLE_ZIP_BOOK_MANIFEST.pages) {
    for (const s of page.sentences) {
      if (s.audio) {
        const audioBlob = await fetchPublicBlob(`/audio/ana/story_005_tea_garden/${s.id}.mp3`);
        if (audioBlob) {
          assets.push({ path: s.audio, blob: audioBlob });
        }
      }
    }
  }

  return buildBookZipBlob(SAMPLE_ZIP_BOOK_MANIFEST, assets);
}
