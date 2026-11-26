import React from 'react';

type Tone = 's' | 'd' | 'a';

/** 线稿描边。pathLength 归一后，由 cover-draw 动画在悬停时逐笔描出。 */
function stroke(tone: Tone) {
  return { className: `cover-${tone}`, pathLength: 1000 };
}

function CoverSvg({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className="cover-illo"
      viewBox="0 0 360 240"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const SPROCKET_X = [31, 47, 63, 79, 95, 111];

/** E01：叠放的代码浏览窗口，文件树、检索框与一条行级深链。 */
export const E01CoverArt: React.FC = () => (
  <CoverSvg>
    <rect {...stroke('d')} x="80" y="30" width="256" height="150" rx="9" />
    <rect {...stroke('d')} x="60" y="42" width="256" height="150" rx="9" />
    <rect {...stroke('s')} x="40" y="54" width="256" height="150" rx="9" />
    <path {...stroke('s')} d="M40 78h256" />
    <path {...stroke('s')} d="M124 78v126" />
    <circle {...stroke('s')} cx="54" cy="66" r="2.6" />
    <circle {...stroke('s')} cx="64" cy="66" r="2.6" />
    <circle {...stroke('a')} cx="74" cy="66" r="2.6" />

    <rect {...stroke('d')} x="52" y="90" width="7" height="7" rx="1.5" />
    <path {...stroke('d')} d="M64 93.5h30" />
    <rect {...stroke('d')} x="62" y="104" width="7" height="7" rx="1.5" />
    <path {...stroke('d')} d="M74 107.5h32" />
    <rect {...stroke('d')} x="72" y="118" width="7" height="7" rx="1.5" />
    <path {...stroke('d')} d="M84 121.5h28" />
    <path {...stroke('a')} d="M82 135.5h34" />
    <path {...stroke('d')} d="M82 149.5h26M72 163.5h30M62 177.5h32M52 191.5h28" />

    <rect {...stroke('s')} x="138" y="88" width="144" height="20" rx="5" />
    <circle {...stroke('s')} cx="150" cy="98" r="3.5" />
    <path {...stroke('s')} d="M152.6 100.6l3.4 3.4" />
    <path {...stroke('d')} d="M162 98h54" />
    <path {...stroke('d')} d="M142 122h100M158 130h116" />
    <rect className="cover-hl" x="134" y="138" width="152" height="15" rx="2" />
    <path {...stroke('a')} d="M142 145.5h112" />
    <path {...stroke('d')} d="M142 166h92M158 174h96M142 182h70" />
    <rect className="cover-s cover-field" pathLength={1000} x="244" y="192" width="62" height="22" rx="6" />
    <text className="cover-ta" x="275" y="206.5" textAnchor="middle">#L120</text>
  </CoverSvg>
);

/** E02：参考视频胶片帧，迁移到左→右三名新角色，下方是五个必选节拍。 */
export const E02CoverArt: React.FC = () => (
  <CoverSvg>
    <rect {...stroke('s')} x="22" y="44" width="112" height="84" rx="5" />
    <g className="cover-d">
      {SPROCKET_X.map((x) => (
        <React.Fragment key={x}>
          <rect pathLength={1000} x={x} y="49" width="8" height="4" rx="1" />
          <rect pathLength={1000} x={x} y="119" width="8" height="4" rx="1" />
        </React.Fragment>
      ))}
    </g>
    <circle {...stroke('s')} cx="62" cy="80" r="6.5" />
    <path
      {...stroke('s')}
      d="M62 86.5V106M62 91 48 82M62 91l15 6M62 106l-7 6M62 106l7 6"
    />
    <path {...stroke('a')} d="M73 78a4.5 4.5 0 0 1 0 7" />
    <path {...stroke('a')} d="M77.5 74.5a9 9 0 0 1 0 14" />
    <text x="126" y="111" textAnchor="end">5.00s</text>

    <path {...stroke('a')} d="M146 86h36" />
    <path {...stroke('a')} d="M176 79.5 183.5 86 176 92.5" />

    <g transform="translate(-44.5,-11.5) scale(1.16)">
      <ellipse
        {...stroke('s')}
        cx="223.5"
        cy="64"
        rx="3"
        ry="11"
        transform="rotate(-10 223.5 64)"
      />
      <ellipse
        {...stroke('s')}
        cx="232.5"
        cy="64"
        rx="3"
        ry="11"
        transform="rotate(10 232.5 64)"
      />
      <circle {...stroke('s')} cx="228" cy="84" r="9" />
      <circle className="cover-dot" cx="224.5" cy="85" r="1.1" />
      <circle className="cover-dot" cx="231.5" cy="85" r="1.1" />
      <rect {...stroke('s')} x="218" y="94" width="20" height="24" rx="7" />

      <path {...stroke('s')} d="M264 79Q265.5 70 270 75.5M280 79Q278.5 70 274 75.5M264 79h16" />
      <circle {...stroke('s')} cx="272" cy="84" r="9" />
      <circle className="cover-dot" cx="268.5" cy="85" r="1.1" />
      <path {...stroke('s')} d="M273 85h4" />
      <rect {...stroke('s')} x="262" y="94" width="20" height="24" rx="7" />

      <path {...stroke('s')} d="M308.5 78 306.5 66.5 315 75.5M323.5 78 325.5 66.5 317 75.5" />
      <circle {...stroke('s')} cx="316" cy="84" r="9" />
      <circle className="cover-dot" cx="312.5" cy="85" r="1.1" />
      <circle className="cover-dot" cx="319.5" cy="85" r="1.1" />
      <rect {...stroke('s')} x="306" y="94" width="20" height="24" rx="7" />
      <path {...stroke('a')} d="M326 112c13 0 15-13 9-17" />
    </g>
    <path {...stroke('d')} d="M200 129.5h156" />

    <path {...stroke('s')} d="M22 176h316" />
    <circle {...stroke('s')} cx="22" cy="176" r="5" />
    <circle className="cover-fill-a" cx="101" cy="176" r="5" />
    <circle {...stroke('s')} cx="180" cy="176" r="5" />
    <circle {...stroke('s')} cx="259" cy="176" r="5" />
    <circle {...stroke('s')} cx="338" cy="176" r="5" />
    <text x="16" y="196">0.0s</text>
    <text className="cover-ta" x="101" y="196" textAnchor="middle">1.0s</text>
    <text x="180" y="196" textAnchor="middle">2.5s</text>
    <text x="259" y="196" textAnchor="middle">3.0s</text>
    <text x="344" y="196" textAnchor="end">4.5s</text>
  </CoverSvg>
);

/** E03：层叠的站点版本，榜单、对照与外置数据源。 */
export const E03CoverArt: React.FC = () => (
  <CoverSvg>
    <rect {...stroke('d')} x="84" y="26" width="236" height="156" rx="9" />
    <rect {...stroke('d')} x="62" y="37" width="236" height="156" rx="9" />
    <rect {...stroke('s')} x="40" y="48" width="236" height="156" rx="9" />
    <path {...stroke('s')} d="M40 72h236" />
    <circle {...stroke('s')} cx="54" cy="60" r="2.6" />
    <circle {...stroke('s')} cx="64" cy="60" r="2.6" />
    <circle {...stroke('a')} cx="74" cy="60" r="2.6" />
    <path {...stroke('s')} d="M104 72v132" />
    <path {...stroke('d')} d="M52 88h28M52 102h36M52 130h24M52 144h32" />
    <path {...stroke('a')} d="M52 116h32" />

    <path {...stroke('s')} d="M118 88h64" />
    <rect {...stroke('s')} x="118" y="100" width="88" height="8" rx="2" />
    <rect className="cover-fill-a" x="118" y="113" width="66" height="8" rx="2" />
    <rect {...stroke('s')} x="118" y="126" width="52" height="8" rx="2" />
    <path {...stroke('d')} d="M118 150h136M118 160h112" />
    <rect {...stroke('d')} x="118" y="170" width="58" height="22" rx="3" />
    <rect {...stroke('d')} x="182" y="170" width="52" height="22" rx="3" />

    <rect className="cover-s cover-field" pathLength={1000} x="238" y="178" width="84" height="48" rx="7" />
    <text className="cover-ta" x="248" y="199" style={{ fontSize: '15px' }}>{'{ }'}</text>
    <path {...stroke('d')} d="M274 190h38M274 199h28M248 214h58" />
  </CoverSvg>
);

/** 未登记插画的课题用这张：带尺寸线的通用图纸，课题身份只靠大编号。 */
export const GenericCoverArt: React.FC = () => (
  <CoverSvg>
    <rect {...stroke('s')} x="92" y="62" width="176" height="132" rx="6" />
    <path {...stroke('a')} d="M92 44h176" />
    <path {...stroke('a')} d="M92 38v12M268 38v12" />
    <path {...stroke('d')} d="M74 62v132M68 62h12M68 194h12" />
    <path {...stroke('d')} d="M108 86h104M108 100h132M108 114h72" />
    <rect className="cover-hl" x="104" y="126" width="152" height="15" rx="2" />
    <path {...stroke('a')} d="M110 133.5h112" />
    <path {...stroke('d')} d="M108 156h88M108 170h64" />
    <path {...stroke('d')} d="M260 172h-64v22h64zM228 172v22" />
  </CoverSvg>
);
