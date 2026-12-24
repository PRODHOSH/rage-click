// Link previews need a full address. Set SITE_URL if you host it somewhere else.
const site = (process.env.SITE_URL || 'https://rage-click.pages.dev').replace(/\/$/, '')

export default {
  base: './',
  build: { chunkSizeWarningLimit: 5000, assetsInlineLimit: 0 },
  preview: { port: 5179, strictPort: true, host: '127.0.0.1' },
  plugins: [{
    name: 'share-image',
    transformIndexHtml: (html) => html.replace('content="./art/share.jpg"', `content="${site}/art/share.jpg"`),
  }],
}
