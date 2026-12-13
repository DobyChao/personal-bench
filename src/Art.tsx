import { memo, useId } from 'react'
const repeat = (n: number, f: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => f(i))
function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

function forest(seed: number, y: number, slope: number, size: number) {
  const rnd = random(seed)
  let d = ''
  for (let x = 360; x < 1220; x += 2 + rnd() * 6) {
    const ground = y + (1200 - x) * slope + 8 * Math.sin(x / 46)
    const h = (0.16 + rnd() * 0.87) * size * (1 - (1200 - x) / 1000)
    const p = (x: number, y: number) => ' ' + Math.round(x) + ' ' + Math.round(y)
    d += 'M' + p(x, ground - h)
    for (let i = 1; i <= 5; i++)
      d +=
        'L' + p(x - h * 0.037 * i, ground - h + (h * i) / 5) + p(x - h * 0.015 * i, ground - h + h * 0.17 * i)
    d += 'L' + p(x - h * 0.16, ground + 12) + p(x + h * 0.16, ground + 12)
    for (let i = 5; i >= 1; i--)
      d +=
        'L' + p(x + h * 0.04 * i, ground - h + (h * i) / 5) + p(x + h * 0.015 * i, ground - h + h * 0.17 * i)
    d += 'Z'
  }
  return d
}
function Mountains() {
  const id = useId()
  return (
    <svg className="landscape" viewBox="0 0 1200 282" preserveAspectRatio="xMaxYMid slice" aria-hidden>
      <defs>
        <linearGradient id={id + 'sky'} x2="0%" y2="100%">
          <stop stopColor="#eee7d6" />
          <stop offset=".68" stopColor="#ffeed2" />
          <stop offset="1" stopColor="#eca574" />
        </linearGradient>
        <linearGradient id={id + 'mist'}>
          <stop offset=".28" stopColor="#f4efdf" />
          <stop offset=".59" stopColor="#f4efdf" stopOpacity="0" />
        </linearGradient>
        <filter id={id + 'noise'}>
          <feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" stitchTiles="stitch" />
        </filter>
      </defs>
      <path fill={'url(#' + id + 'sky)'} d="M0 0H1200V282H0z" />
      <circle cx="940" cy="110" r="83" fill="#ef5c32" />
      <g fill="#fff5dd" opacity=".8">
        <path d="M480 103h265l-66-5-30-8-19 2-51-6-26 7zm347-33h261l-92-6-33-4-21 4-30 1zm92 35h232l-54-6-37 1-39-6z" />
      </g>
      <path
        fill="#d3b59a"
        d="M360 210l130-40 50-34 27 5 29-15 23 8 68-39 22 14 44-22 87 53 97-36 16 8 39-10 15 7 49-26 30 4 18-16 39 12 67-29v238H350z"
      />
      <path
        fill="#9eaaa1"
        d="M440 214l116-61 53 11 29-23 20-3 35-26 25 13 52-31 74 39 56-12 28 13 42-12 36 9 28-21 12 9 99-36 83 41v162H440"
      />
      <path
        fill="#467778"
        d="M397 255l155-51 56-21 39-27 29-2 37-32 18-8 12-14 11 1 49-46 32 31 25 8 33 28 20 1 49 39 58 14 44-36 20-1 71-26 57 24v149H397z"
      />
      <path
        fill="#fbebcd"
        d="M658 151l55-29 18-8 12-14 11 1 49-46 32 31 25 8 33 28 20 1 39 31-65-26-37-21 6 13-23-24-10-3-20-31-6 30-27 31 10-25-17 17-29 18 13-17-46 27 12-16z"
      />
      <path
        fill="#bdd0ba"
        d="M812 82l11 25 29 30-24-16-19-24-12 11zm-75 37-26 30 45-30-28 11zm64-18-17 33-35 17 22-19z"
      />
      <path
        fill="#376365"
        d="M460 243l80-43 52-13 12-15 73-18 77 22 50 1 30 8 48-19 44 2 37-19 58-8 39-20 60-15 28-25 52-20v221H460z"
      />
      <path fill="#6b9390" d="M515 191l132-27 55 2 79 17 98 4-93 14-130-9z" />
      <path fill="#235355" d="M400 230l228-26 65-16 90 17 63-12 31 4 75-30 37 4 43-16 61-9 107-60v196H410" />
      <path fill="#235355" d={forest(256, 112, 0.23, 33)} />
      <path fill="#a5c0ac" d="M550 220l337-10-79 9 70 10-59 9-176 6z" />
      <path fill="#e9d9b4" d="M710 221l100-3-36 4zm-85 10 160-4 18 3zm178-17 52-2-30 4z" />
      <g fill="#173d3f">
        <path d="M530 282l307-48 140-46 104-25 119-38v160z" />
        <path d={forest(102, 133, 0.28, 65)} />
      </g>
      <g fill="#102e31">
        <path d="M832 282l238-72 130-37v109z" />
        <path d={forest(305, 178, 0.29, 112)} />
      </g>
      <path fill="#264843" d="M261 282L510 201l76 25 38 2 69 23 88 31z" />
      <g fill="#142f2d" transform="translate(669 228)">
        <circle cx="0" cy="-14" r="3.5" />
        <path d="M-6-10H2L4 0 1 5 5 15H2L-2 6-6 14H-9L-5 2Z" />
        <path d="m-1-7 6 5 4-2M9-6 7 16" stroke="#142f2d" strokeWidth="1.7" />
        <rect fill="#ef5c32" x="-9" y="-11" width="6" height="10" rx="2" />
      </g>
      <path fill="#183a38" d="M290 282L543 216l36 15 30 4 20 7 27-3 51 12 7 8 25 9 7 14z" />
      <g stroke="#2f4341" fill="none" strokeWidth="1.7">
        {repeat(5, (i) => (
          <path
            key={i}
            transform={`translate(${650 + i * 17} ${55 + Math.sin(i * 2) * 11}) scale(${1 - i * 0.1})`}
            d="M-7-2Q-1-2 0 2Q3-2 7-1"
          />
        ))}
      </g>
      <path fill={'url(#' + id + 'mist)'} d="M0 0H1200V282H0z" />
      <path
        filter={'url(#' + id + 'noise)'}
        opacity=".22"
        style={{ mixBlendMode: 'multiply' }}
        d="M0 0H1200V282H0z"
      />
    </svg>
  )
}
function MapArt() {
  return (
    <>
      <rect width="480" height="220" fill="#183c3a" />
      <g fill="none" stroke="#71a18a" strokeWidth=".85">
        {repeat(31, (i) => (
          <path
            key={i}
            opacity={i % 5 ? 0.64 : 1}
            transform={`translate(190 70) rotate(-26) scale(${0.18 + i * 0.076})`}
            d="M-150 20C-177-40-106-60-85-140C-70-184-8-140 18-90C48-36 120-80 170-33C223 11 137 45 112 45C40 42 55 120 10 114C-55 103-18 36-87 50Q-150 68-150 20Z"
          />
        ))}
      </g>
      <path
        stroke="#e7b562"
        strokeWidth="2.5"
        fill="none"
        d="M74 214Q110 172 148 178T194 145C190 111 149 122 154 97S174 89 184 103Q201 119 217 112C245 97 222 79 280 83S300 40 352 33"
      />
      {[
        [74, 214],
        [154, 97],
        [217, 112],
        [280, 83],
        [352, 33],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="#183c3a" stroke="#fff3ba" strokeWidth="2" />
      ))}
      <g transform="translate(300 128) rotate(18)">
        <circle r="67" fill="#132929" opacity=".45" cy="7" />
        <circle r="61" fill="#f8eacb" stroke="#d0bc92" strokeWidth="3" />
        <circle r="53" fill="none" stroke="#17332d" />
        {repeat(40, (i) => (
          <path
            key={i}
            stroke="#30443c"
            transform={'rotate(' + i * 9 + ')'}
            d={i % 5 ? 'M0-52v5' : 'M0-52v9'}
          />
        ))}
        <path fill="#1e4440" d="M0 39L-9 0H9z" />
        <path fill="#ed633b" d="M0-39L-9 0H9z" />
        <circle r="4" fill="#faf1cf" />
      </g>
    </>
  )
}
function RecordArt() {
  return (
    <>
      <rect width="480" height="220" fill="#eb784e" />
      <g transform="translate(299 111)">
        <circle cy="5" r="100" fill="#62261d" opacity=".25" />
        <circle r="100" fill="#191c1c" />
        {repeat(30, (i) => (
          <circle key={i} fill="none" stroke="#383938" strokeWidth={i % 6 ? 1 : 1.9} r={35 + 2.1 * i} />
        ))}
        <path fill="#fff" opacity=".10" d="M0 0 25-96A100 100 0 0 1 80-58ZM0 0-10 99A100 100 0 0 1-74 67Z" />
        <circle r="32" fill="#f8dd97" />
        <circle r="4" fill="#1f1c19" />
      </g>
      <g transform="translate(105 17) rotate(-8 97 97)">
        <path fill="#26110c" opacity=".25" d="M3 4H197V197H3z" />
        <path fill="#f8edce" d="M0 0H194V194H0z" />
        <circle cx="98" cy="96" r="68" fill="#e8542a" />
        {repeat(9, (i) => (
          <path key={i} d={`M${15 + i * 19} 170l22-100h9l-22 100Z`} fill="#1e2827" />
        ))}
        <text x="13" y="23" fontSize="15" fontWeight="900" letterSpacing="-1">
          SLEEVE
        </text>
        <text x="148" y="22" fontSize="9" fontFamily="monospace">
          33 RPM
        </text>
      </g>
    </>
  )
}
function Roads() {
  const rnd = random(194)
  return (
    <>
      <rect width="480" height="220" fill="#b6b9e3" />
      <g transform="translate(240 115) scale(1 .55) rotate(45)">
        {repeat(144, (i) => (
          <rect
            key={i}
            x={(i % 12) * 58 - 345}
            y={Math.floor(i / 12) * 58 - 345}
            width="48"
            height="48"
            rx="3"
            fill={rnd() > 0.35 ? '#d6d6f0' : '#949bce'}
          />
        ))}
        <path d="M-58 350V116H58V-58H0V-116H58V-348" stroke="#878ccc" strokeWidth="24" fill="none" />
        <path d="M-58 170V58H-116V0H0V-116H58V-174" stroke="#373567" strokeWidth="10" fill="none" />
      </g>
      {[
        [78, 157],
        [158, 69],
        [281, 70],
        [405, 70],
      ].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <ellipse rx="11" ry="6" fill="#fdf7d9" stroke="#393567" strokeWidth="4" />
          {(i === 0 || i === 3) && (
            <path fill="#f45e34" stroke="#352e50" strokeWidth="2" d="M0 0Q-40-49 0-53Q40-49 0 0Z" />
          )}
          {(i === 0 || i === 3) && <circle r="7" cy="-35" fill="#ffebbc" />}
        </g>
      ))}
      <g transform="translate(224 132)" stroke="#282946" strokeWidth="2.4" strokeLinejoin="round">
        <path fill="#ffe0a0" d="M0-61 52-32 0-2-52-32Z" />
        <path fill="#f9b94d" d="M-52-32 0-2V54L-52 23Z" />
        <path fill="#d57632" d="M52-32 0-2V54L52 23Z" />
        <path fill="#fff1b3" stroke="none" d="M-32-43 20-14V8L33 0V-21L-19-50Z" />
        <path d="M-40 8l18 10m-18-4 12 7" />
      </g>
    </>
  )
}
function Other({ art }: { art: string }) {
  if (art === 'slot')
    return (
      <>
        <rect width="480" height="220" fill="#e8b654" />
        <g transform="translate(141 24) rotate(8 98 86)">
          <rect x="6" y="6" width="204" height="169" rx="12" fill="#533929" />
          <rect width="204" height="169" rx="12" fill="#fcf3d4" stroke="#30291f" strokeWidth="3" />
          <path d="M1 40V12Q1 1 12 1H192Q203 1 203 12V40Z" fill="#cd532d" />
          {repeat(5, (i) => (
            <rect key={i} x={22 + 38 * i} y="-9" width="8" height="28" rx="4" fill="#272929" />
          ))}
          {repeat(28, (i) => (
            <rect
              key={i}
              x={18 + 25 * (i % 7)}
              y={56 + 26 * Math.floor(i / 7)}
              width="17"
              height="17"
              rx="3"
              fill={[4, 8, 9, 18, 19, 20, 23].includes(i) ? '#d9542f' : '#ded6b6'}
            />
          ))}
        </g>
        <g transform="translate(316 146)" stroke="#202921" strokeWidth="4">
          <circle r="55" fill="#feefd0" />
          <path d="M0-34V0L26 11" fill="none" strokeWidth="6" strokeLinecap="round" />
        </g>
      </>
    )
  if (art === 'ledger')
    return (
      <>
        <rect width="480" height="220" fill="#85afa0" />
        <g transform="translate(148 -19) rotate(-12 80 130)">
          <path fill="#faf1d5" d="M0 0H167V260H0Z" />
          <text x="20" y="68" fontSize="24" fontWeight="900" fontFamily="monospace" fill="#16433c">
            RECEIPT
          </text>
          {repeat(6, (i) => (
            <path
              key={i}
              stroke="#43665a"
              strokeWidth="4"
              d={`M20 ${89 + i * 17}h${77 - (i % 3) * 16}m${30 + (i % 3) * 16} 0h24`}
            />
          ))}
          <path d="M19 200h133" stroke="#37544d" strokeDasharray="4 4" strokeWidth="2" />
        </g>
        <g transform="translate(304 112)rotate(-33)">
          <circle r="57" fill="#d7fff766" stroke="#163930" strokeWidth="10" />
          <path d="M0 60v86" stroke="#15332d" strokeWidth="16" />
          <path d="M-37 0l22 24 49-48" stroke="#174736" strokeWidth="8" fill="none" />
        </g>
      </>
    )
  return (
    <>
      <rect width="480" height="220" fill={art === 'signal' ? '#34344c' : '#3c555d'} />
      {repeat(22, (i) => (
        <path key={i} d={'M' + i * 24 + ' 0v220M0 ' + i * 24 + 'h480'} stroke="#ffffff18" />
      ))}
      {repeat(65, (i) => {
        const h = (Math.sin(i * 4) * 0.46 + 0.54) * (26 + 139 * Math.exp(-(((i - 34) / 10) ** 2)))
        return (
          <rect
            key={i}
            x={i * 7.6}
            y={110 - h / 2}
            width="4"
            height={h}
            fill={i > 22 && i < 45 ? '#ff8262' : '#b0b1db'}
            rx="2"
          />
        )
      })}
      <path d="M270 20v180" stroke="#f9e6cb" strokeDasharray="4 4" />
      <circle cx="270" cy="76" r="7" fill="#faf2dd" />
    </>
  )
}
export const Art = memo(function Art({ art, hero = false }: { art: string; hero?: boolean }) {
  const id = useId()
  if (hero && art === 'ridge') return <Mountains />
  return (
    <svg aria-hidden className="poster" viewBox="0 0 480 220" preserveAspectRatio="xMidYMid slice">
      {art === 'ridge' ? (
        <MapArt />
      ) : art === 'wax' ? (
        <RecordArt />
      ) : art === 'route' ? (
        <Roads />
      ) : (
        <Other art={art} />
      )}
      <filter id={id}>
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" />
      </filter>
      <rect
        width="480"
        height="220"
        filter={'url(#' + id + ')'}
        opacity=".19"
        style={{ mixBlendMode: 'multiply' }}
      />
    </svg>
  )
})
