const bookings = new Map()
async function handle(request) {
  const status = code => new Response(null, { status: code })
  if (new URL(request.url).pathname !== '/book') return status(404)
  const rows = () => [...bookings.values()]
  if (request.method === 'GET') {
    return Response.json(rows().sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1)))
  }
  if (request.method !== 'POST') return status(405)
  const data = await request.json().catch(() => null)
  const { id, room, start, end } = data ?? {}
  if (![id, room].every(s => typeof s === 'string' && s.trim()) ||
      ![start, end].every(Number.isInteger) ||
      start < 0 || end > 1440 || start >= end) return status(400)
  const old = bookings.get(id)
  if (old) return status(old.room === room && old.start === start && old.end === end ? 200 : 409)
  if (rows().some(b => b.room === room && start < b.end && b.start < end)) return status(409)
  bookings.set(id, { id, room, start, end })
  return status(201)
}
