import { createFileRoute } from '@tanstack/react-router'
import { getMedia } from '@/server/cms/queries'

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export const Route = createFileRoute('/api/media/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = params.id.trim()
        if (!id || id.length > 100) {
          return new Response('Not found', { status: 404 })
        }

        const { env } = await import('cloudflare:workers')
        const media = await getMedia(env.DB, id)
        if (!media) {
          return new Response('Not found', { status: 404 })
        }

        const bytes = base64ToBytes(media.dataBase64)
        const headers: Record<string, string> = {
          'Content-Type': media.contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        }
        if (media.contentType === 'image/svg+xml') {
          headers['Content-Security-Policy'] = 'sandbox'
        }

        return new Response(bytes, { status: 200, headers })
      },
    },
  },
})
