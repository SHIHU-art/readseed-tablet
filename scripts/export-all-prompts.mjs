import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ILLUST_ROOT = path.resolve('public', 'illustrations');
const DOCS_DIR = path.resolve('docs');

const STYLE_ZH =
  '现代儿童绘本水粉插画，柔和温暖的水粉与干笔粉蜡颗粒肌理，细腻深棕色手绘勾线，圆眼红脸颊可爱角色，姜黄、珊瑚红、鼠尾草绿、橄榄绿与柔和奶油白留白配色，4:3横版构图，严格不要任何文字、字母、数字或水印。';
const STYLE_EN =
  "Modern whimsical editorial children's picture book illustration, flat-yet-textured gouache and dry-brush chalk/crayon grain, delicate dark-brown ink outlines, adorable big expressive eyes, rosy blushed cheeks, warm mustard-yellow, coral-red, sage-teal, olive-green, and airy cream-white palette, 4:3 landscape composition, strictly NO text, NO letters, NO numbers, NO watermarks.";

function getTwelveSlotRanges(total) {
  if (total === 12) return Array.from({ length: 12 }, (_, i) => [i, i]);
  if (total === 16) {
    return [
      [0, 0], [1, 1], [2, 3],
      [4, 4], [5, 5], [6, 7],
      [8, 8], [9, 9], [10, 11],
      [12, 12], [13, 13], [14, 15],
    ];
  }
  if (total === 20) {
    return [
      [0, 0], [1, 2], [3, 4],
      [5, 5], [6, 7], [8, 9],
      [10, 10], [11, 12], [13, 14],
      [15, 15], [16, 17], [18, 19],
    ];
  }
  const slotCount = Math.min(12, Math.max(1, total));
  return Array.from({ length: slotCount }, (_, i) => {
    const start = Math.floor((i * total) / slotCount);
    const end = Math.floor(((i + 1) * total) / slotCount) - 1;
    return [start, Math.max(start, end)];
  });
}

async function loadRawStories() {
  const tmpFile = path.resolve('scripts', '.export-prompts-bundle.mjs');
  await build({
    stdin: {
      contents: `
        export { STORIES_L1 } from './src/data/storiesL1.ts';
        export { STORIES_L2 } from './src/data/storiesL2.ts';
        export { STORIES_L3 } from './src/data/storiesL3.ts';
        export { BUILTIN_BOOK_MANIFESTS } from './src/data/builtinBooks.ts';
      `,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    outfile: tmpFile,
    format: 'esm',
    platform: 'node',
    external: ['idb', 'jszip'],
  });
  try {
    const mod = await import(`${pathToFileURL(tmpFile).href}?t=${Date.now()}`);
    return mod.BUILTIN_BOOK_MANIFESTS;
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }
}

function csvEscape(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

async function fileExists(p) {
  try {
    const st = await fs.stat(p);
    return st.size > 2000;
  } catch {
    return false;
  }
}

async function main() {
  const books = await loadRawStories();
  await fs.mkdir(DOCS_DIR, { recursive: true });

  const csvRows = [
    [
      '书籍文件夹编号',
      '级别',
      '题材',
      '中文书名',
      '英文书名',
      '幕号',
      '保存文件名',
      '完整保存路径',
      '状态',
      '对应英文句子',
      '对应中文剧情',
      '中文生图提示词（即梦/豆包/可灵）',
      'English Prompt (MJ/NanoBanana/Flux)',
    ].map(csvEscape).join(','),
  ];

  const folderLegendLines = [
    'ReadSeed (读籽) 50 本精选绘本 —— 插画文件夹编号速查表',
    '========================================================================',
    '使用说明：',
    '1. 参考画风原图：docs\\art-style-reference.jpg（每次生图建议垫这张图保持画风统一）',
    '2. 每本书固定 12 幕，请将生成的图片命名为 scene1.jpg ~ scene12.jpg（PNG也可以）放入对应文件夹',
    '3. 放好后双击项目根目录的【一键接入新插画.bat】，软件会自动转格式、压缩并自动升级该书的幕数！',
    '========================================================================',
    '',
  ];

  const mdLines = [
    '# ReadSeed 全库 50 本书 · 600 幕完整生图提示词总表',
    '',
    '> **画风参考原图**：`D:\\work\\AI_PRO\\Reading_Book\\docs\\art-style-reference.jpg`',
    '> **目标文件夹根目录**：`D:\\work\\AI_PRO\\Reading_Book\\public\\illustrations\\<书籍文件夹编号>\\`',
    '> **保存命名规则**：每本书固定 12 幕，按编号保存为 `scene1.jpg` ~ `scene12.jpg`（保存 `.png` 也可以，双击根目录 `一键接入新插画.bat` 会自动转为平板高清 `.jpg` 并同步生效）。',
    '',
    '### 通用画风参考词（已自动拼入下方每条提示词中）',
    `- **中文通用画风**：${STYLE_ZH}`,
    `- **English Style**：${STYLE_EN}`,
    '',
    '---',
    '',
  ];

  let totalSlots = 0;
  let totalDone = 0;

  for (const book of books) {
    const bookDir = path.join(ILLUST_ROOT, book.id);
    await fs.mkdir(bookDir, { recursive: true });

    const allSentences = book.pages.flatMap((p) => p.sentences);
    const ranges = getTwelveSlotRanges(allSentences.length);
    let bookDone = 0;
    const bookSlotEntries = [];

    for (let i = 0; i < ranges.length; i++) {
      const slotNum = i + 1;
      const [startIdx, endIdx] = ranges[i];
      const slice = allSentences.slice(startIdx, endIdx + 1);
      const enText = slice.map((s) => s.en).join(' ');
      const zhText = slice.map((s) => s.zh).join(' ');
      const fileName = `scene${slotNum}.jpg`;
      const fullPath = path.join(bookDir, fileName);
      const exists = await fileExists(fullPath);

      totalSlots += 1;
      if (exists) {
        totalDone += 1;
        bookDone += 1;
      }

      const promptZh = `绘本《${book.titleZh}》第${slotNum}幕画面：${zhText}。${STYLE_ZH}`;
      const promptEn = `Children's storybook scene ${slotNum} of "${book.title}": ${enText} ${STYLE_EN}`;

      bookSlotEntries.push({
        slotNum,
        fileName,
        relPath: `public\\illustrations\\${book.id}\\${fileName}`,
        exists,
        enText,
        zhText,
        promptZh,
        promptEn,
      });

      csvRows.push(
        [
          book.id,
          `L${book.level}`,
          book.category,
          book.titleZh,
          book.title,
          `第${slotNum}幕`,
          fileName,
          `public\\illustrations\\${book.id}\\${fileName}`,
          exists ? '已有' : '待补画',
          enText,
          zhText,
          promptZh,
          promptEn,
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    const padId = book.id.padEnd(16, ' ');
    const prog = `${String(bookDone).padStart(2, ' ')}/${ranges.length}`;
    folderLegendLines.push(
      `[${prog}]  ${padId}  L${book.level} | ${book.category.padEnd(6, '　')} | ${book.titleZh} (${book.title})`
    );

    mdLines.push(
      `## [${book.id}] L${book.level} · ${book.category} · ${book.titleZh}（${book.title}） — 进度 ${bookDone}/${ranges.length}`
    );
    mdLines.push(`> 文件夹：\`public\\illustrations\\${book.id}\\\``);
    mdLines.push('');
    for (const entry of bookSlotEntries) {
      const icon = entry.exists ? '✅ 已有' : '⬜ 待补画';
      mdLines.push(`- **${entry.fileName}**（第 ${entry.slotNum} 幕 · ${icon}）`);
      mdLines.push(`  - 剧情：${entry.zhText} / *${entry.enText}*`);
      if (!entry.exists) {
        mdLines.push(`  - **中文提示词**：\`${entry.promptZh}\``);
        mdLines.push(`  - **English Prompt**：\`${entry.promptEn}\``);
      }
    }
    mdLines.push('');
  }

  folderLegendLines.push('');
  folderLegendLines.push(`总进度：${totalDone} / ${totalSlots} 张已就位，剩余 ${totalSlots - totalDone} 张待补画。`);

  await fs.writeFile(
    path.join(ILLUST_ROOT, '文件夹编号速查表.txt'),
    '\uFEFF' + folderLegendLines.join('\r\n'),
    'utf-8'
  );
  await fs.writeFile(
    path.join(DOCS_DIR, '全库50本书_600幕完整提示词总表.csv'),
    '\uFEFF' + csvRows.join('\r\n'),
    'utf-8'
  );
  await fs.writeFile(
    path.join(DOCS_DIR, '全库50本书_600幕完整提示词总表.md'),
    mdLines.join('\n'),
    'utf-8'
  );

  console.log(
    `Created/verified ${books.length} book folders | Art progress: ${totalDone}/${totalSlots} | Exported CSV + MD + folder legend.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
