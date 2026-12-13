function route(edges, start, end, closed) {
  if (closed.includes(start)) return null
  const best = new Map([[start, { minutes: 0, path: [start] }]])
  for (let i = 0; i < edges.length; ++i) {
    let changed = false
    for (const [a, b, cost] of edges) {
      if (!best.has(a) || closed.includes(b)) continue
      const minutes = best.get(a).minutes + cost
      const path = [...best.get(a).path, b]
      const old = best.get(b)
      if (!old || minutes < old.minutes ||
          (minutes === old.minutes && path.join('') < old.path.join(''))) {
        best.set(b, { minutes, path })
        changed = true
      }
    }
    if (!changed) break
  }
  return best.get(end) ?? null
}
