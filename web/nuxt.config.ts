// The Go server also serves the built pages, so the API is on the same origin.
const API_URL = 'http://127.0.0.1:8080/api'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui'
  ],

  // Everything is behind a login, so there is nothing to render on a server.
  ssr: false,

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
        { name: 'robots', content: 'noindex' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  // Pages fade, and what both pages share moves. Nuxt skips it for reduced motion.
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

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
