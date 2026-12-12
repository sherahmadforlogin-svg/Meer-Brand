import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpDir = path.resolve(rootDir, '.singlefile-tmp');

async function buildSingleHtml() {
  if (fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await build({
    root: rootDir,
    configFile: false,
    logLevel: 'silent',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tmpDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100000000,
      rollupOptions: {
        input: path.resolve(rootDir, 'src/main.tsx'),
        output: {
          format: 'iife',
          name: 'MeerBrandApp',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const files = fs.readdirSync(tmpDir);
  const jsFile = files.find((f) => f.endsWith('.js'));
  const cssFile = files.find((f) => f.endsWith('.css'));

  if (!jsFile) {
    throw new Error('Failed to produce single-file JS bundle');
  }

  const jsRaw = fs.readFileSync(path.join(tmpDir, jsFile), 'utf8');
  const cssRaw = cssFile ? fs.readFileSync(path.join(tmpDir, cssFile), 'utf8') : '';

  const safeCss = cssRaw.replace(/<\/style/gi, '<\\/style');
  const safeJs = jsRaw.replace(/<\/script/gi, '<\\/script');

  const svgIconPath = path.resolve(rootDir, 'public/icon.svg');
  const iconDataUri = fs.existsSync(svgIconPath)
    ? 'data:image/svg+xml,' + encodeURIComponent(fs.readFileSync(svgIconPath, 'utf8'))
    : '';

  const html = `<!doctype html>
<html lang="ur" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
    <meta name="theme-color" content="#532210" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <title>Meer Brand - کڑھائی کی دنیا</title>
    <meta name="description" content="Meer Brand Balochi machine and hand embroidery catalog, offline order book, and customer assistant by Nasrullah Baloch, Quetta." />
    ${iconDataUri ? `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />` : ''}
    <style id="__MEER_STYLES__">${safeCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script id="__MEER_OFFLINE_SEED__" type="application/json">{}</script>
    <script id="__MEER_BUNDLE__">${safeJs}</script>
  </body>
</html>
`;

  const publicOut = path.resolve(rootDir, 'public/meer-brand-offline.html');
  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, html, 'utf8');

  const distDir = path.resolve(rootDir, 'dist');
  if (fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'meer-brand-offline.html'), html, 'utf8');
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  const kb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  console.log(`Built single offline HTML: public/meer-brand-offline.html (${kb} KB)`);
}

buildSingleHtml().catch((err) => {
  console.error(err);
  process.exit(1);
});
