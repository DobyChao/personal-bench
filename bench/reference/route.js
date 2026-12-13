function route(edges, start, end, closed) {
  const done = new Set(closed)
  const queue = [{ minutes: 0, path: [start] }]
  while (queue.length) {
    queue.sort((a, b) => a.minutes - b.minutes || a.path.join('').localeCompare(b.path.join('')))
    const trip = queue.shift()
    const here = trip.path.at(-1)
    if (done.has(here)) continue
    if (here === end) return trip
    done.add(here)
    for (const [from, to, cost] of edges) {
      if (from === here && !done.has(to)) queue.push({ minutes: trip.minutes + cost, path: [...trip.path, to] })
    }
  }
  return null
}
