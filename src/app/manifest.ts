import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Squad Study',
    short_name: 'Squad Study',
    description: 'Focus Together or Study Together',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b0f17',
    theme_color: '#10b981',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
