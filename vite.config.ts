import { defineConfig, transformWithEsbuild, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const RESUME_FILE = 'Resume.txt'

/**
 * The Resume lives at the repository root (per project requirements).
 * This plugin serves it at /Resume.txt during dev and copies it into
 * dist/ at build time so the deployed site can fetch it at runtime.
 */
function serveRootResume(): Plugin {
  return {
    name: 'serve-root-resume',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === `/${RESUME_FILE}`) {
          const file = resolve(__dirname, RESUME_FILE)
          if (existsSync(file)) {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end(readFileSync(file))
            return
          }
        }
        next()
      })
    },
    closeBundle() {
      const src = resolve(__dirname, RESUME_FILE)
      if (existsSync(src)) {
        copyFileSync(src, resolve(__dirname, 'dist', RESUME_FILE))
      }
    },
  }
}

interface SiteDesigns {
  default: string
  options: { id: string; theme: string }[]
}

/** Writes src/designs/boot.ts into index.html, with the file names of this build. */
function bootDesign(): Plugin {
  const root = (path: string) => resolve(__dirname, path)
  const from = (folder: string) => (source: string) => root(source).startsWith(root(folder))
  return {
    name: 'boot-design',
    transformIndexHtml: {
      order: 'post',
      async handler(html, { bundle = {} }) {
        const { designs } = JSON.parse(
          readFileSync(root('src/config/site.config.json'), 'utf8'),
        ) as { designs: SiteDesigns }
        const files = Object.values(bundle)

        const entries = designs.options.map(({ id, theme }) => {
          const kit = files.find(
            (file) =>
              file.type === 'chunk' && file.facadeModuleId === root(`src/designs/${id}/index.ts`),
          )
          const assets = files.filter(
            (file) => file.type === 'asset' && file.originalFileNames.some(from(`src/designs/${id}/`)),
          )
          return {
            id,
            theme,
            js: kit?.type === 'chunk' ? [kit.fileName, ...kit.imports] : [],
            css: assets.map((file) => file.fileName).filter((name) => name.endsWith('.css')),
            // The faces a design marks `eager`; the others are named -ext or -400.
            fonts: assets
              .map((file) => file.fileName)
              .filter((name) => /\.woff2$/.test(name) && !/-ext-|courier-prime-400/.test(name)),
          }
        })
        entries.sort((a, b) => Number(b.id === designs.default) - Number(a.id === designs.default))

        const { code } = await transformWithEsbuild(
          readFileSync(root('src/designs/boot.ts'), 'utf8'),
          'boot.ts',
          { define: { __DESIGNS__: JSON.stringify(entries) }, minify: true, sourcemap: false },
        )
        return html.replace('<!-- boot -->', () => `<script>(()=>{${code.trim()}})()</script>`)
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), serveRootResume(), bootDesign()],
  // Lets a script carry a small WebAssembly module inside itself (`?inline`).
  assetsInclude: ['**/*.wasm'],
  build: { target: 'es2022' },
})
