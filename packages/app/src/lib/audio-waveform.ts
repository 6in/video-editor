const DEFAULT_NUM_PEAKS = 500

/**
 * Extract normalized waveform peaks from an audio/video blob.
 * Uses Web Audio API to decode audio and compute per-bucket max amplitudes.
 * Returns array of values in 0-1 range (normalized to global max).
 */
export async function extractWaveformPeaks(
  blob: Blob,
  numPeaks: number = DEFAULT_NUM_PEAKS,
): Promise<number[]> {
  const audioContext = new AudioContext()

  try {
    const arrayBuffer = await blob.arrayBuffer()
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)

    const channelData = audioBuffer.getChannelData(0)
    const samplesPerPeak = Math.floor(channelData.length / numPeaks)
    if (samplesPerPeak === 0) return []

    const peaks: number[] = []
    for (let i = 0; i < numPeaks; i++) {
      const start = i * samplesPerPeak
      const end = Math.min(start + samplesPerPeak, channelData.length)
      let max = 0
      for (let j = start; j < end; j++) {
        const abs = Math.abs(channelData[j])
        if (abs > max) max = abs
      }
      peaks.push(max)
    }

    const globalMax = Math.max(...peaks, 0.001)
    return peaks.map(p => p / globalMax)
  } catch (err) {
    console.warn('⚠️ Waveform extraction failed:', err)
    return []
  } finally {
    await audioContext.close()
  }
}
