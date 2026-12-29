export default defineAppConfig({
  ui: {
    colors: {
      primary: 'track',
      neutral: 'mist'
    },
    // The coloured text is too pale to read on its own background.
    alert: {
      slots: {
        title: 'text-highlighted'
      }
    }
  }
})
