export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter: number

  constructor(status: number, code: string, retryAfter = 0) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

interface Csrf { headerName: string; token: string }
let csrfRequest: Promise<Csrf> | undefined

export function resetCsrf() { csrfRequest = undefined }

async function responseError(response: Response) {
  const problem: unknown = await response.json().catch(() => null)
  const code = problem && typeof problem === 'object' && 'code' in problem && typeof problem.code === 'string'
    ? problem.code : 'request_failed'
  const retry = Number(response.headers.get('Retry-After'))
  return new ApiError(response.status, code, Number.isFinite(retry) ? retry * 1000 : 0)
}

function csrf() {
  csrfRequest ??= fetch('/api/v1/auth/csrf', { cache: 'no-store', credentials: 'same-origin' })
    .then(async response => {
      if (!response.ok) throw await responseError(response)
      return await response.json() as Csrf
    }).catch((error: unknown) => {
      resetCsrf()
      throw error
    })
  return csrfRequest
}

export async function api<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  data?: unknown
  signal?: AbortSignal
} = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers = new Headers({ Accept: 'application/json' })
  let body: BodyInit | null = null
  if (method !== 'GET') {
    const token = await csrf()
    headers.set(token.headerName, token.token)
    if (options.data instanceof URLSearchParams) body = options.data
    else if (options.data !== undefined) {
      body = JSON.stringify(options.data)
      headers.set('Content-Type', 'application/json')
    }
  }
  const response = await fetch('/api/v1' + path, { method, headers, body, credentials: 'same-origin', signal: options.signal ?? null })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) resetCsrf()
    throw await responseError(response)
  }
  return response.status === 204 ? undefined as T : await response.json() as T
}
