import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = `${root}src/assets/brand/app-icon.png`;
const outputs = [
  { file: 'public/icons/icon-512.png', size: 512 },
  { file: 'public/icons/icon-192.png', size: 192 },
  { file: 'public/icons/apple-touch-icon.png', size: 180 },
];
const faviconSizes = [16, 32, 48];

const resize = ({ dataUrl, size }) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      let canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      while (canvas.width / 2 >= size) {
        const half = document.createElement('canvas');
        half.width = canvas.width / 2;
        half.height = canvas.height / 2;
        const context = half.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(canvas, 0, 0, half.width, half.height);
        canvas = half;
      }
      const final = document.createElement('canvas');
      final.width = size;
      final.height = size;
      const context = final.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(canvas, 0, 0, size, size);
      resolve(final.toDataURL('image/png').split(',')[1]);
    };
    image.onerror = () => reject(new Error('Falha ao ler o ícone.'));
    image.src = dataUrl;
  });

const buildIco = (images) => {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2);
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
};

const browser = await chromium.launch();

try {
  const page = await browser.newPage();
  const dataUrl = `data:image/png;base64,${(await readFile(source)).toString('base64')}`;
  const png = async (size) => Buffer.from(await page.evaluate(resize, { dataUrl, size }), 'base64');

  await mkdir(`${root}public/icons`, { recursive: true });
  for (const { file, size } of outputs) {
    await writeFile(`${root}${file}`, await png(size));
    console.log(file);
  }

  const favicons = [];
  for (const size of faviconSizes) favicons.push({ size, png: await png(size) });
  await writeFile(`${root}public/favicon.ico`, buildIco(favicons));
  console.log('public/favicon.ico');
} finally {
  await browser.close();
}
