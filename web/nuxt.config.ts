// The Go server also serves the built pages, so the API is on the same origin.
const API_URL = 'http://127.0.0.1:8080/api'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui'
  ],

  // Everything is behind a login, so there is nothing to render on a server.
  ssr: false,

  // The pictures of the studio are many small files, so they have their own folders.
  imports: {
    dirs: ['utils/studio', 'utils/studio/designs']
  },

  devtools: {
    enabled: true
  },

  app: {
    head: {
      title: 'Splits',
      htmlAttrs: {
        lang: 'en'
      },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'robots', content: 'noindex' },
        // The browser's own page behind mine is also dark then, so nothing flashes white.
        { name: 'color-scheme', content: 'light dark' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  // Only what the list and an activity share moves. Nuxt skips it for reduced motion.
  experimental: {
    viewTransition: true
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    // Only for `pnpm dev`.
    devProxy: {
      '/api': { target: API_URL }
    }
  },

  vite: {
    build: {
      // The map library is one file of 1 MB. It is only loaded for an activity with a route.
      chunkSizeWarningLimit: 1100
    }
  },

  hooks: {
    // Nuxt 4.7.1 still uses the old name of this Vite option, and Vite warns about it.
    'vite:extendConfig': (config) => {
      const { css, dev } = config
      if (css !== undefined && css.devSourcemap !== undefined) {
        Object.assign(config, { dev: { ...dev, sourcemap: { css: css.devSourcemap } } })
        delete css.devSourcemap
      }
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
