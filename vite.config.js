import { sveltekit } from '@sveltejs/kit/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { scramjetPath } from '@mercuryworkshop/scramjet/path';
import { controllerPath } from '@mercuryworkshop/scramjet-controller/path';

const config = {
  plugins: [
    sveltekit(),
    viteStaticCopy({ targets: [
      { src: scramjetPath + '/*', dest: 'scramjet' },
      { src: controllerPath + '/*', dest: 'controller' }
    ] }),
    // basicSsl()
  ],
  server: { host: true, port: 3000 }
};

export default config;
