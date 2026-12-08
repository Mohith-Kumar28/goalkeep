import { createFileRoute } from '@tanstack/react-router'
import { requestIsAdmin } from '@/server/admin/auth'
import { saveMedia } from '@/server/cms/queries'
import { validateMediaUpload } from '@/server/cms/validate'

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  const chunks: Array<string> = []
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)))
  }
  return btoa(chunks.join(''))
}

function decodeAndMeasureBase64(raw: string): { base64: string; sizeBytes: number } | null {
  const stripped = raw.trim().replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '')
  if (!stripped) return null
  try {
    const binary = atob(stripped)
    return { base64: stripped, sizeBytes: binary.length }
  } catch {
    return null
  }
}

export const Route = createFileRoute('/api/admin/media')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await requestIsAdmin(request))) {
          return Response.json(
            { ok: false, error: 'Not signed in.' },
            { status: 401, headers: NO_STORE },
          )
        }

        const contentTypeHeader = request.headers.get('content-type') ?? ''
        let filename = ''
        let contentType = ''
        let sizeBytes = 0
        let dataBase64 = ''

        if (contentTypeHeader.includes('multipart/form-data')) {
          const formData = await request.formData()
          const file = formData.get('file')
          if (!(file instanceof File)) {
            return Response.json(
              { ok: false, errors: { file: 'Choose an image file to upload.' } },
              { status: 400, headers: NO_STORE },
            )
          }
          filename = file.name || 'upload'
          contentType = file.type
          const buffer = await file.arrayBuffer()
          const bytes = new Uint8Array(buffer)
          sizeBytes = bytes.byteLength
          dataBase64 = bytesToBase64(bytes)
        } else if (contentTypeHeader.includes('application/json')) {
          let payload: unknown
          try {
            payload = await request.json()
          } catch {
            return Response.json(
              { ok: false, errors: { _form: 'Invalid JSON body.' } },
              { status: 400, headers: NO_STORE },
            )
          }
          if (typeof payload !== 'object' || payload === null) {
            return Response.json(
              { ok: false, errors: { _form: 'Invalid upload payload.' } },
              { status: 400, headers: NO_STORE },
            )
          }
          const body = payload as Record<string, unknown>
          filename = typeof body.filename === 'string' ? body.filename : ''
          contentType = typeof body.contentType === 'string' ? body.contentType : ''
          const decoded =
            typeof body.dataBase64 === 'string' ? decodeAndMeasureBase64(body.dataBase64) : null
          if (!decoded) {
            return Response.json(
              { ok: false, errors: { dataBase64: 'Invalid base64 image data.' } },
              { status: 400, headers: NO_STORE },
            )
          }
          dataBase64 = decoded.base64
          sizeBytes = decoded.sizeBytes
        } else {
          return Response.json(
            { ok: false, errors: { _form: 'Send multipart/form-data or application/json.' } },
            { status: 415, headers: NO_STORE },
          )
        }

        const validated = validateMediaUpload({ filename, contentType, sizeBytes })
        if (!validated.ok) {
          return Response.json(
            { ok: false, errors: validated.errors },
            { status: 400, headers: NO_STORE },
          )
        }

        const id = crypto.randomUUID()
        const { env } = await import('cloudflare:workers')
        const saved = await saveMedia(env.DB, {
          id,
          filename: validated.value.filename,
          contentType: validated.value.contentType,
          sizeBytes: validated.value.sizeBytes,
          dataBase64,
        })

        return Response.json(
          {
            ok: true,
            id: saved.id,
            url: saved.url,
            filename: saved.filename,
            contentType: saved.contentType,
            sizeBytes: saved.sizeBytes,
          },
          { status: 201, headers: NO_STORE },
        )
      },
    },
  },
})
