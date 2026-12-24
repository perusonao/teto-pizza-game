import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { TEST_HOOKS_ENABLED, testHooksPlugin } from './tools/testHooksPlugin.ts'

/**
 * `public/manifest.webmanifest` is copied as is (Vite never rewrites it) and names the GitHub Pages sub-path, so the root
 * build rewrites `start_url` / `scope` in its own output. Throws if either is missing, so a manifest change cannot slip by.
 */
function rootManifestPlugin(): Plugin {
  let manifestPath = ''
  return {
    name: 'teto-root-manifest',
    apply: 'build',
    configResolved(config) {
      manifestPath = resolve(config.root, config.build.outDir, 'manifest.webmanifest')
    },
    closeBundle() {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>
      for (const key of ['start_url', 'scope']) {
        if (typeof manifest[key] !== 'string') throw new Error(`[teto-root-manifest] ${key} is missing`)
        manifest[key] = '/'
      }
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Native app build (Capacitor, M1 of #571): `vite build --mode app`. Relative base (the WebView serves the bundle from
  // its own origin, not from /teto-pizza-game/) and a separate output directory, so the browser build and its Preview are untouched.
  const isApp = mode === 'app'
  // Browser build served from a domain root (pizza.sonaogames.com, Cloudflare Pages): `vite build --mode web-root`.
  // Same as the normal browser build (output `dist`, `MODE` is not "app") except for the base.
  const isWebRoot = mode === 'web-root'
  return {
    base: isApp ? './' : isWebRoot ? '/' : '/teto-pizza-game/',
    ...(isApp ? { build: { outDir: 'dist-app' } } : {}),
    plugins: [
      react(),
      ...(isWebRoot ? [rootManifestPlugin()] : []),
      ...(TEST_HOOKS_ENABLED ? [testHooksPlugin()] : []),
    ],
  }
})
