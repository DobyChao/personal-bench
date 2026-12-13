import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import type { Media } from './mediaTypes'
import './media.css'

const maxBytes = 8 * 1024 ** 2
const formats = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']
const isVideo = (file: File) => file.type.startsWith('video/')

function readData(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('无法读取媒体文件'))
    reader.readAsDataURL(file)
  })
}

async function picture(file: File) {
  const head = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))
  if (
    !(
      (file.type === 'image/png' && head.startsWith('\x89PNG\r\n\x1a\n')) ||
      (file.type === 'image/jpeg' && head.startsWith('\xff\xd8\xff')) ||
      (file.type === 'image/webp' && head.startsWith('RIFF') && head.endsWith('WEBP'))
    )
  )
    throw Error('图片格式与内容不匹配')
  const image = await createImageBitmap(file)
  try {
    if (image.width * image.height > 16_000_000) throw Error('每张图片最多 1600 万像素')
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('无法转换为 PNG'))), 'image/png')
    })
  } finally {
    image.close()
  }
}

async function collect(files: File[]): Promise<Media> {
  if (!files.length || files.length > 24 || files.some((f) => !formats.includes(f.type) || !f.size))
    throw Error('请选择 1 至 24 张 PNG、JPEG、WebP 图片，或单个 MP4、WebM 视频')
  const video = files.some(isVideo)
  if (video && files.length !== 1) throw Error('每件作品只能收录一段视频，不能与图片混选')
  if (files.reduce((n, f) => n + f.size, 0) > maxBytes) throw Error('所选文件总量超过 8 MiB')
  let remaining = maxBytes
  const items = []
  for (const file of files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))) {
    const blob = video ? file : await picture(file)
    remaining -= blob.size
    if (remaining < 0) throw Error('转为 PNG 后的总量超过 8 MiB，请缩小图片尺寸或减少张数')
    items.push(await readData(blob))
  }
  return { type: video ? 'video' : items.length === 1 ? 'image' : 'sequence', items }
}

export function MediaPicker({
  value,
  onChange,
}: {
  value: Media | null
  onChange: (media: Media | null) => void
}) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const reset = (reason = '') => {
    onChange(null)
    if (input.current) input.current.value = ''
    setError(reason)
  }
  return (
    <div className="mediaPicker">
      <label>
        媒体文件
        <input
          ref={input}
          type="file"
          required={!value}
          disabled={loading}
          multiple
          accept={formats.join(',')}
          onChange={async (event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            onChange(null)
            setLoading(true)
            setError('')
            try {
              const media = await collect(files)
              if (input.current) onChange(media)
            } catch (err) {
              if (input.current)
                reset(
                  err instanceof DOMException ? '图片无法解码，请检查格式与文件内容' : (err as Error).message,
                )
            } finally {
              setLoading(false)
            }
          }}
        />
      </label>
      <small>
        PNG、JPEG、WebP 最多 24 张，按文件名自然排序并转为静态 PNG。视频支持单个 MP4 或 WebM。转换前后各限 8
        MiB。
      </small>
      {loading && <p role="status">正在读取媒体…</p>}
      {error && (
        <p className="bad" role="alert">
          {error}
        </p>
      )}
      {value && (
        <>
          <div className="mediaThumbs">
            {value.type === 'video' ? (
              <video
                src={value.items[0]}
                controls
                playsInline
                preload="auto"
                onError={() => reset('此视频无法播放，请更换编码或文件')}
              />
            ) : (
              value.items.map((item, n) => (
                <div key={n}>
                  <img src={item} alt={'第 ' + (n + 1) + ' 张'} />
                  <small>{n + 1}</small>
                </div>
              ))
            )}
            <button type="button" className="button tiny" onClick={() => reset()}>
              <X />
              清除
            </button>
          </div>
          <small>
            手动收录只检查文件格式和大小。公开前请核对画面{value.type === 'video' && '、原始音轨和视频元数据'}
            ，确保不含私人信息。
          </small>
        </>
      )}
    </div>
  )
}

const step = 2 // seconds per image
type Track = { type: Media['type']; duration: number }
type Playback = {
  time: number
  playing: boolean
  muted: boolean
  track: (id: string, meta?: Track) => void
}
const Clock = createContext<Playback | null>(null)
const timestamp = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

function Transport({ children, paired = false }: { children: ReactNode; paired?: boolean }) {
  const frame = useRef<HTMLDivElement>(null)
  const [tracks, setTracks] = useState<Record<string, Track>>({})
  const [time, seek] = useState(0)
  const [playing, play] = useState(false)
  const [muted, mute] = useState(true)
  const [full, setFull] = useState(false)
  const track = useCallback((id: string, meta?: Track) => {
    setTracks((current) => {
      const next = { ...current }
      if (meta) next[id] = meta
      else delete next[id]
      return next
    })
  }, [])
  const entries = Object.values(tracks)
  const duration = Math.max(0, ...entries.map((t) => t.duration))
  const video = entries.some((t) => t.type === 'video')
  const sequence = !video && duration > 0
  const count = duration / step
  const index = Math.min(count - 1, Math.floor(time / step))
  const startTime = useRef(0)
  function go(to: number) {
    startTime.current = performance.now() - to * 1000
    seek(to)
  }
  useEffect(() => {
    if (!playing || !duration) return
    const timer = window.setInterval(() => {
      const next = (performance.now() - startTime.current) / 1000
      if (next >= duration) play(false)
      seek(Math.min(next, duration))
    }, 80)
    return () => window.clearInterval(timer)
  }, [playing, duration])
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement === frame.current)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  async function fullscreen() {
    if (full) {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen()
      setFull(false)
    } else {
      try {
        await frame.current!.requestFullscreen()
      } catch {
        setFull(true)
      } // Some mobile browsers only offer native fullscreen to videos.
    }
  }
  return (
    <div ref={frame} className={'mediaPlayer' + (full ? ' mediaExpanded' : '')}>
      <Clock.Provider value={{ time, playing, muted, track }}>{children}</Clock.Provider>
      <div className="mediaToolbar">
        <span>{paired ? '同步对照' : video ? '视频' : sequence ? '图序' : '图片'}</span>
        {duration > 0 && (
          <>
            <button
              type="button"
              aria-label={playing ? '暂停' : '播放'}
              onClick={() => {
                go(time >= duration ? 0 : time)
                play(!playing)
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            {sequence && (
              <button
                type="button"
                aria-label="上一张"
                disabled={index <= 0}
                onClick={() => go((index - 1) * step)}
              >
                <ChevronLeft />
              </button>
            )}
            <input
              type="range"
              aria-label={sequence ? '图序位置' : '播放进度'}
              min={sequence ? 1 : 0}
              max={sequence ? count : duration}
              step={sequence ? 1 : 0.01}
              value={sequence ? index + 1 : time}
              onChange={(e) => go(sequence ? (+e.target.value - 1) * step : +e.target.value)}
            />
            {sequence && (
              <button
                type="button"
                aria-label="下一张"
                disabled={index >= count - 1}
                onClick={() => go((index + 1) * step)}
              >
                <ChevronRight />
              </button>
            )}
            <output>
              {sequence ? index + 1 + ' / ' + count : timestamp(time) + ' / ' + timestamp(duration)}
            </output>
          </>
        )}
        {video &&
          (paired ? (
            <span>静音</span>
          ) : (
            <button type="button" aria-label={muted ? '开启声音' : '静音'} onClick={() => mute(!muted)}>
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          ))}
        <button type="button" aria-label={full ? '退出全屏' : '全屏查看'} onClick={fullscreen}>
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
    </div>
  )
}

export function MediaSync({ children }: { children: ReactNode }) {
  return <Transport paired>{children}</Transport>
}

export function MediaFrame({ media, compact = false }: { media: Media; compact?: boolean }) {
  const clock = useContext(Clock)
  if (!compact && !clock)
    return (
      <Transport>
        <MediaFrame media={media} />
      </Transport>
    )
  return <Surface media={media} clock={compact ? null : clock} />
}

function Surface({ media, clock }: { media: Media; clock: Playback | null }) {
  const id = useId()
  const [error, setError] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const video = useRef<HTMLVideoElement>(null)
  const movie = media.type === 'video'
  const { time = 0, playing = false, muted = true, track } = clock ?? {}
  const duration = movie ? seconds : media.type === 'sequence' ? media.items.length * step : 0
  const index = Math.min(media.items.length - 1, Math.floor(time / step))
  const src = media.items[index]
  const valid = movie ? /^data:video\/(mp4|webm);base64,/.test(src) : /^data:image\/png;base64,/.test(src)
  useEffect(() => {
    if (!track || error || !valid) return
    track(id, { type: media.type, duration })
    return () => track(id)
  }, [id, track, media.type, duration, error, valid])
  useEffect(() => {
    const el = video.current
    if (!el || !seconds || !clock) return
    const target = Math.min(time, seconds)
    if (Math.abs(el.currentTime - target) > (playing ? 0.15 : 0.005)) el.currentTime = target
    if (!playing || time >= seconds) el.pause()
    else if (el.paused)
      el.play().catch((err) => {
        if (err.name !== 'AbortError') setError(true)
      })
  }, [clock, seconds, playing, time])
  if (error || !valid) return <div className="mediaSurface">媒体无法显示，请检查文件格式与编码</div>
  return (
    <div className="mediaSurface">
      {movie ? (
        <video
          ref={video}
          src={src}
          muted={muted}
          playsInline
          preload={clock ? 'auto' : 'metadata'}
          onError={() => setError(true)}
          onLoadedMetadata={({ currentTarget: el }) => {
            if (clock && el.duration === Infinity) el.currentTime = 1e10
          }}
          onDurationChange={({ currentTarget: el }) => {
            if (Number.isFinite(el.duration) && el.duration > 0) setSeconds(el.duration)
          }}
        />
      ) : (
        <img
          src={src}
          draggable={false}
          alt={media.type === 'image' ? '作品图片' : '图序第 ' + (index + 1) + ' 张'}
          onError={() => setError(true)}
        />
      )}
      {clock && media.type === 'sequence' && (
        <span>
          {index + 1} / {media.items.length}
        </span>
      )}
    </div>
  )
}
