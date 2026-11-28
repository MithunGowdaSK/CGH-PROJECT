import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { zipSync } from 'three/addons/libs/fflate.module.js';

const projectFiles = [
  'index.html',
  'package.json',
  'package-lock.json',
  'vite.config.js',
  'README.md',
  '.gitignore',
];
const projectFolders = ['src', 'public', 'test', 'scripts'];
const name = 'MagnetoSphere-Lab.zip';

async function packProject(root, buildDirectory) {
  const files = {};
  async function addFile(absolute, relative) {
    const bytes = await readFile(absolute);
    const packed = /\.(jpg|png|webp|woff)$/i.test(relative);
    files['magnetosphere-lab/' + relative] = [new Uint8Array(bytes), { level: packed ? 0 : 6 }];
  }
  async function addTree(directory, relative) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === 'downloads') continue;
      const source = path.join(directory, entry.name);
      const destination = relative + '/' + entry.name;
      if (entry.isDirectory()) await addTree(source, destination);
      else if (entry.isFile()) await addFile(source, destination);
    }
  }
  for (const file of projectFiles) await addFile(path.join(root, file), file);
  for (const directory of projectFolders) await addTree(path.join(root, directory), directory);
  if (buildDirectory) {
    // An extracted prebuilt site can still offer its complete editable source.
    const sourceZip = zipSync(files);
    await addTree(buildDirectory, 'dist');
    files['magnetosphere-lab/dist/downloads/' + name] = [sourceZip, { level: 0 }];
  }
  return zipSync(files);
}

export function projectDownload() {
  let root;
  return {
    name: 'download-complete-project',
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      server.middlewares.use('/downloads/' + name, async (_req, res, next) => {
        try {
          const zip = await packProject(root);
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
          res.end(Buffer.from(zip));
        } catch (error) {
          next(error);
        }
      });
    },
    async writeBundle(options) {
      const directory = path.resolve(root, options.dir);
      const zip = await packProject(root, directory);
      const downloads = path.join(directory, 'downloads');
      await mkdir(downloads, { recursive: true });
      await writeFile(path.join(downloads, name), zip);
    },
  };
}
