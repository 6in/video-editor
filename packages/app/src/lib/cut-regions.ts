export interface CutRegion {
  start: number
  end: number
}

export interface KeepSegment {
  start: number
  end: number
}

/** Merge overlapping cut regions and return sorted keep segments (complement of cuts) */
export function getKeepSegments(cutRegions: CutRegion[], duration: number): KeepSegment[] {
  if (cutRegions.length === 0) return [{ start: 0, end: duration }]

  // Sort and merge overlapping cuts
  const sorted = [...cutRegions].sort((a, b) => a.start - b.start)
  const merged: CutRegion[] = [{ ...sorted[0] }]
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1]
    if (sorted[i].start <= last.end) {
      last.end = Math.max(last.end, sorted[i].end)
    } else {
      merged.push({ ...sorted[i] })
    }
  }

  // Build keep segments as complement of merged cuts
  const segments: KeepSegment[] = []
  let cursor = 0
  for (const cut of merged) {
    if (cursor < cut.start) {
      segments.push({ start: cursor, end: cut.start })
    }
    cursor = cut.end
  }
  if (cursor < duration) {
    segments.push({ start: cursor, end: duration })
  }
  return segments
}

/** Check if a given time falls within any cut region */
export function isInCutRegion(time: number, cutRegions: CutRegion[]): boolean {
  return cutRegions.some(r => time >= r.start && time < r.end)
}

/** Find the next non-cut time at or after the given time. Returns time if not in a cut region. */
export function getNextNonCutTime(time: number, cutRegions: CutRegion[]): number {
  const sorted = [...cutRegions].sort((a, b) => a.start - b.start)
  let t = time
  for (const r of sorted) {
    if (t >= r.start && t < r.end) {
      t = r.end
    }
  }
  return t
}

/**
 * Convert original video time to effective time (post-cut timeline).
 * Returns -1 if the time falls inside a cut region.
 */
export function getEffectiveTime(originalTime: number, cutRegions: CutRegion[], duration: number): number {
  const segments = getKeepSegments(cutRegions, duration)

  let elapsed = 0
  for (const seg of segments) {
    if (originalTime < seg.start) {
      // Time is in a cut region before this segment
      return -1
    }
    if (originalTime >= seg.start && originalTime <= seg.end) {
      return elapsed + (originalTime - seg.start)
    }
    elapsed += seg.end - seg.start
  }
  return -1
}

/**
 * Convert effective time (post-cut) back to original video time.
 */
export function getOriginalTime(effectiveTime: number, cutRegions: CutRegion[], duration: number): number {
  const segments = getKeepSegments(cutRegions, duration)

  let elapsed = 0
  for (const seg of segments) {
    const segDuration = seg.end - seg.start
    if (effectiveTime <= elapsed + segDuration) {
      return seg.start + (effectiveTime - elapsed)
    }
    elapsed += segDuration
  }
  // Past the end
  const lastSeg = segments[segments.length - 1]
  return lastSeg ? lastSeg.end : duration
}
