import preprocess from "svelte-preprocess";
import adapter from "@sveltejs/adapter-auto";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  kit: {
    // adapter-auto already includes the Vercel adapter in this lockfile.
    // It detects Vercel during deployment and generates the platform output.
    adapter: adapter()
  },

  preprocess: [
    preprocess({
      postcss: true,
    }),
  ],
};

export default config;
