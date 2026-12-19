import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type UserConfig } from 'vite';

type VitestUserConfig = UserConfig & {
  test: {
    include: string[];
    fileParallelism: boolean;
    setupFiles: string[];
  };
};

export default defineConfig(({
  plugins: [
    sveltekit({
      adapter: adapter(),
      preprocess: vitePreprocess(),
      alias: {
        $lib: 'src/lib'
      }
    })
  ],
  test: {
    include: ['src/**/*.{test,spec}.{js,ts}'],
    fileParallelism: false,
    setupFiles: ['src/lib/db/test-setup.ts']
  }
}) as VitestUserConfig);
