// 演出动画参数集中在 show，沿用已验收的树体、节庆挂饰和灯杖。
(function () {
  'use strict';

  const background = {
    deep: '#080204',     // 极暗红黑
    wine: '#160407',     // 深酒红
    cinnabar: '#29070D', // 暗朱红
    ambient: '#3B0C12'   // 暖红色环境光
  };

  const gold = {
    deep: '#89501B',      // 暗金
    amber: '#B87321',     // 琥珀金
    antique: '#D4A647',   // 古典金
    champagne: '#F6D785', // 香槟金
    pale: '#FFE8A3',      // 浅金
    highlight: '#FFF4D6'  // 暖白高光
  };

  const red = {
    deep: '#8F151D',
    vermilion: '#B91C28',
    scarlet: '#D9362B',
    coral: '#EA4937'
  };

  const hexToRgb = hex => {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  };
  const rgba = (hex, alpha) => {
    const [r, g, b] = hexToRgb(hex);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  };

  const theme = {
    version: '0.9.2',
    lottery:{spin:2.4,holdSpeed:.043,spinSpeed:1.95,fly:1.45,open:1.12,page:8,confetti:160,
      orbit:{width:.404,height:.304,tilt:.052}},
    show: {
      seconds:{dim:1.25,grow:6,bloom:4,energy:2.6,scatter:2.8,orbit:2,logo:2.6,shine:1.1,gather:3.4,restore:1.1},
      orbit:{width:7.55,height:2.75,depth:4.2,speed:.18,radius:.195},
      mark:{width:9.6,height:5.1,resolution:640},
      shells:{launch:1.12,drag:1.32,gravity:.185,capacity:24000}
    },
    name: '万愿生辉',
    background,
    gold,
    red,

    tree: {
      seed: 747, roots: 10, density: 1, spread: 1, depth: 1, thickness: 1,
      mountCount: 32, sway: 0.045, spinSpeed: 0.54,
      fitWidth: 19.4, fitHeight: 0.975, orbitScale: 0.54,
      particles: { root: 26500, trunk: 37000, limb: 26000, twig: 16800,
        tip: 7400, crown: 54000, buds: 13000, glints: 2300, haze: 500, woodGlow: 330 },
      narrowRatio: 0.62,
      clusterSize: 1.12, leafSize: 0.79, leafCount: 19,
      // 末梢上侧的短枝。树冠中央略微上挑，低处保留疏枝。
      sprig: { count: 2, leaves: 11, reach: 0.33, lift: 0.38, shade: 0.78, ceiling: 4.1 },
      crownGlint: { min: 0.072, span: 0.235, pow: 4 },
      bark: { shadow: '#290B06', copper: '#A03C0D', sun: '#FFAA29', glint: gold.highlight },
      dust: ['#A6490C', '#ED760E', '#FFAE27', gold.champagne, gold.pale, gold.highlight],
      leaf: ['#A9490D', '#DC6C10', '#FF9B1D', '#FFC44F', gold.pale],
      haze: '#FF7314', hazeStrength: 0.24,
      legacyDecorations: false
    },

    blessing: {
      // 秒。最后一段含灯笼落位后的点亮和树冠回应。
      star: 1, reading: 3.9, unfold: .61, dissolve: 1.5, flight: 1.12, landing: .56,
      dim: .52, cardWidth: .84, cardHeight: .61, lampRadius: .117, lift: .19, qrGap: 14,
      group: {four: 1680, five: 2200, stagger: .36, gap: .065, retire: .68, review: .68},
      grains: 34000, sparks: 470, seed: 617,
      paper: ['#FFE5AE','#FFF3D7','#FFF7E3','#F7D598'],
      ink: '#502012', seal: '#B52B1B', vermilion: '#CF3927',
      foil: ['#90501A','#E7AA3E','#FFF2AC','#BF7821','#F8C966','#94501B'],
      dust: ['#FFAE28','#FFE08A','#FFF9D6']
    },

    wand: {
      scale: 1, tilt: 30, senseRadius: 24, touchPadding: 11,
      trailLimit: 110, trailLife: [0.22,0.46], shimmerRadius: 58, waveRadius: 152,
      gather: 0.20, arrival: 0.58, lit: 1.02, response: 0.72, duration: 1.30,
      palette: {
        rim: '#814014', amber: '#FC9316', gold: '#FFCC55', light: '#FFF1A5',
        white: '#FFFEEF', shade: '#39100B', cinnabar: '#F32925', garnet: '#850D1D'
      }
    },

    festival: {
      count: 32, decorations: [1,2,3,4,5,6,7,10,11,12,13,15,16,17,19,21],
      litRatio: 0.6, size: 1, cordScale: 1,
      ribs: 18, threads: 24, silkOpacity: 0.96, halo: 0.74, sparks: 3,
      swing: 0.052, landingSwing: .16, lag: 0.31, breath: 0.085, fadeSeconds: 0.65, hoverLight: 0.29,
      palette: {
        shadow: '#57061A', silk: '#BC0D1B', vermilion: '#FF2213', heart: '#FFB54D',
        cord: '#D21B21', gold: '#FFBC47', gilt: '#FFE399', bronze: '#943F0B',
        halo: '#FF4B0C', ribbon: '#D71424', plum: '#F62335', wood: '#7D1D0C'
      },
      // [原挂点下标或 [枝条编号, 弧长比例], 灯罩半径, 绳长]。沿 v0.3 枝条取点。
      seats: [
        [0,.303,.52], [11,.275,.52], [6,.235,.39], [4,.252,.52], [16,.265,.46],
        [19,.245,.52], [[365,.789],.208,.78], [[180,.5],.192,1.35], [17,.211,.52], [10,.231,.41],
        [[547,.857],.227,.46], [26,.203,.22], [[1292,.90],.208,.55], [[60,.986],.215,.81], [[815,1],.218,.66],
        [[166,.545],.18,.16], [[518,.429],.185,.16], [[194,.923],.207,.33], [[342,.818],.235,.46],
        [[621,.8],.173,.59], [[56,.154],.19,.22], [2,.19,1.07], [[60,.452],.175,.22],
        [12,.19,.81], [[1234,.9],.193,.92], [[1033,1],.217,.54], [[854,.429],.213,1.08],
        [24,.165,.81], [[262,.8],.166,.24], [[769,.667],.165,.16],
        [[242,1],.167,.39], [[1242,.5],.161,.59]
      ],
      // 按视觉节奏分配亮灯顺序，避免连续几盏都亮或都暗。
      lightOrder: [1,2,4,5,10,19,9,15,21,18,6,25,14,22,26,3,11,7,20,12,17,8,16,24,23,27,13],
      // [挂点, 尺寸倍率, 朝向弧度]。丝带、木牌、中国结及梅花。
      ribbons: [
        [[43,.63],1.04,.34], [[1135,.32],.86,-.5], [[830,.63],.94,.45],
        [[1194,.32],.82,-.45], [[353,.63],.74,.25], [[1081,.63],.81,2.2]
      ],
      tags: [[[397,.32],1,.28], [[793,.63],.9,-.41], [[310,.32],.91,.16], [[833,.63],.87,.25]],
      knots: [[[117,.32],.87,-.31], [[492,.91],.83,.38]],
      blossoms: [269,353,758,733,1250,555,571,464,523,109,114].map((id,i)=>[[id,.89],.78+.22*(i%3),i*2.4])
    },

    particles: {
      palette: {
        foliage: [
          gold.deep, gold.deep, gold.amber, gold.amber, gold.amber, gold.antique,
          gold.antique, gold.champagne, gold.antique, gold.pale, gold.champagne,
          gold.highlight, gold.pale
        ],
        sparkle: [
          gold.deep, gold.amber, gold.amber, gold.antique, gold.antique,
          gold.champagne, gold.pale, gold.highlight
        ],
        candle: [gold.amber, gold.antique, gold.champagne, gold.pale, gold.highlight]
      },
      sizes: {
        foliage: { min: 0.009, span: 0.034, pow: 1.5 },
        sparkle: { min: 0.036, span: 0.15, pow: 2 },
        candle: { min: 0.1, span: 0.35, pow: 3 },
        trail: { min: 0, span: 0.16, pow: 1 },
        minPixel: 1
      },
      tone: {
        base: 0.22,
        depth: 0.95,
        variationMin: 0.55,
        variationSpan: 0.58,
        needleShade: 0.37
      },
      layers: {
        foliage: {
          brightness: 0.95,
          twinkle: 0.3,
          lightMin: 0.6,
          lightMax: 0.98,
          speedMin: 1.15,
          speedMax: 2.55,
          opacityMin: 0.52,
          opacityMax: 0.92,
          additive: false,
          starChance: 0,
          starBrightness: 1,
          starSize: 1
        },
        sparkle: {
          brightness: 0.92,
          twinkle: 0.44,
          lightMin: 0.38,
          lightMax: 0.94,
          speedMin: 1.35,
          speedMax: 3.2,
          opacityMin: 0.22,
          opacityMax: 0.8,
          additive: true,
          starChance: 0.045,
          starBrightness: 1.85,
          starSize: 1.7
        },
        candle: {
          brightness: 0.96,
          twinkle: 0.4,
          lightMin: 0.64,
          lightMax: 1,
          speedMin: 1.15,
          speedMax: 2.4,
          opacityMin: 0.48,
          opacityMax: 1,
          additive: true,
          starChance: 0.11,
          starBrightness: 1.4,
          starSize: 1.28
        }
      }
    },

    decoration: {
      finish: {
        specular: gold.highlight,
        gold: 46,
        red: 44,
        gift: 40
      },
      gold: { base: gold.antique },
      red: { base: red.vermilion },
      star: {
        palette: [
          gold.champagne, gold.pale, gold.antique, gold.champagne, gold.amber,
          gold.pale, gold.champagne, gold.highlight, gold.pale, gold.amber
        ],
        center: gold.highlight,
        backing: gold.pale
      },
      ribbon: {
        red: { satin: red.vermilion, edge: red.coral, glint: gold.champagne },
        gold: { satin: gold.amber, edge: gold.champagne, glint: gold.pale }
      },
      baubles: {
        palette: [
          red.scarlet, red.deep, gold.amber, gold.antique,
          gold.champagne, gold.deep, gold.pale, red.coral
        ],
        rim: gold.amber,
        glintA: gold.highlight,
        glintB: gold.champagne,
        bounce: gold.antique
      },
      gift: {
        wraps: [red.vermilion, gold.deep, gold.pale, red.deep, gold.antique],
        silks: [gold.antique, gold.pale, red.vermilion, gold.pale, gold.antique]
      },
      candy: { red: red.scarlet, cream: gold.highlight },
      snow: { color: gold.champagne }
    },

    ambient: {
      hemisphere: { sky: gold.highlight, ground: background.ambient, intensity: 0.92 },
      key: { color: gold.pale, intensity: 2.25 },
      fill: { color: gold.champagne, intensity: 2.45 },
      rim: { color: red.coral, intensity: 0.55 }
    },

    glow: {
      strength: 1,
      aura: { color: red.deep, opacity: 0.16, size: 1.5 },
      flare: { color: gold.amber, opacity: 0.4, sizeMin: 0.58, sizeSpan: 0.45 },
      bulb: { color: gold.pale },
      topper: { color: gold.amber, opacity: 0.6, size: 3.05 },
      glint: {
        color: gold.champagne, size: 0.92, opacity: 0.66,
        pulseBase: 0.74, pulseAmp: 0.21, pulseSpeed: 2.3
      },
      side: { color: gold.pale, opacity: 0.82, size: 0.64 },
      gift: { color: gold.amber, opacity: 0.3, sizeFactor: 2.18 },
      bow: { color: gold.champagne, opacity: 0.55, size: 0.89 },
      trail: { color: gold.champagne, opacity: 0.18 }
    },

    animation: {
      speed: 1,
      rotation: 1,
      twinkle: 1,
      glow: 1,
      background: 1
    },

    night: {
      effects: {
        mountains: true, petals: true, dust: true, reflection: true,
        mist: true, glow: true, autoCamera: true
      },
      seed: 125,
      sky: ['#10040A','#21060E','#380B14','#571826','#90412F'],
      cloud: '#D86858', cloudOpacity: .126, vignette: .61,
      ridges: [
        { ink:'#431725', wash:'#8F433F', opacity:.59 },
        { ink:'#2D1020', wash:'#742B33', opacity:.76 },
        { ink:'#200D19', wash:'#5C2631', opacity:.91 },
        { ink:'#160A12', wash:'#3E1621', opacity:1 }
      ],
      roofs: '#200D14', windows: '#FFBA59', haze: '#FA8953',
      water: ['#3B131D','#240912','#16050C','#0B0309'],
      reflection: { fps: 22, width: 480, strength: .59, spread: .34, ripple: 1 },
      mist: { color: '#FFB45A', opacity: .36, drift: .19 },
      glow: { back: '#FF9E39', ambient: .135, particle: .24, lantern: .25 },
      dust: {
        count: 365, bokeh: 32, speed: 1, sway: 24,
        colors: ['#FFAB45',gold.champagne,gold.pale,gold.highlight]
      },
      petals: {
        count: 25, size: 1.2, gravity: 1.5, wind: .58, tumble: 1,
        shadow: '#790623', face: '#F62937', fringe: '#FF9971'
      },
      camera: { idleSeconds: 4, zoom: .011, period: 34, orbit: .62 }
    }
  };

  // 运行时写入 CSS 自定义属性；样式表不再分散保存主题色值。
  const css = {
    '--wg-bg-deep': background.deep,
    '--wg-bg-wine': background.wine,
    '--wg-bg-cinnabar': background.cinnabar,
    '--wg-bg-ambient': background.ambient,
    '--wg-gold-deep': gold.deep,
    '--wg-gold-amber': gold.amber,
    '--wg-gold-antique': gold.antique,
    '--wg-gold-champagne': gold.champagne,
    '--wg-gold-pale': gold.pale,
    '--wg-gold-highlight': gold.highlight,
    '--wg-red-deep': red.deep,
    '--wg-red-vermilion': red.vermilion,
    '--wg-red-scarlet': red.scarlet,
    '--wg-red-coral': red.coral,

    '--wg-ui-gold': gold.champagne,
    '--wg-ui-text': gold.highlight,
    '--wg-ui-text-soft': rgba(gold.pale, 0.82),
    '--wg-ui-text-muted': rgba(gold.champagne, 0.58),
    '--wg-ui-ink': background.cinnabar,
    '--wg-ui-line': rgba(gold.champagne, 0.28),
    '--wg-ui-line-soft': rgba(gold.champagne, 0.13),
    '--wg-ui-sheen': rgba(gold.pale, 0.045),
    '--wg-qr-panel': rgba(background.cinnabar, .87),
    '--wg-qr-paper': '#FFFFFF',
    '--wg-qr-ink': background.cinnabar,
    '--wg-ui-panel': rgba(background.wine, 0.82),
    '--wg-ui-panel-hover': rgba(background.cinnabar, 0.95),
    '--wg-ui-shadow': rgba(background.deep, 0.4),
    '--wg-ui-shadow-deep': rgba(background.deep, 0.72),
    '--wg-ui-hover-glow': rgba(gold.antique, 0.16),
    '--wg-ui-title-glow': rgba(gold.champagne, 0.26),
    '--wg-ui-rule': rgba(gold.champagne, 0.58),
    '--wg-ui-gold-button-from': gold.highlight,
    '--wg-ui-gold-button-to': gold.champagne,
    '--wg-ui-gold-button-border': gold.pale,
    '--wg-ui-gold-button-shadow': rgba(gold.antique, 0.22),
    '--wg-ui-gold-button-hover': rgba(gold.champagne, 0.46),
    '--wg-ui-photo-glow': rgba(gold.pale, 0.72),
    '--wg-ui-paper': gold.highlight,
    '--wg-ui-paper-ink': background.cinnabar,
    '--wg-ui-notice-bg': rgba(background.deep, 0.92),
    '--wg-ui-dialog-from': background.cinnabar,
    '--wg-ui-dialog-to': background.wine,
    '--wg-ui-backdrop': rgba(background.deep, 0.7),

    '--wg-ui-wish-overlay': 'radial-gradient(ellipse at 50% 44%,' +
      rgba(background.wine, 0.84) + ' 12%,' + rgba(red.deep, 0.24) + ' 55%,transparent 80%)',
    '--wg-ui-wish-span': gold.highlight,
    '--wg-ui-wish-glow': rgba(gold.antique, 0.34),
    '--wg-ui-wish-deep-shadow': rgba(background.deep, 0.82),
    '--wg-ui-wish-card-from': background.cinnabar,
    '--wg-ui-wish-card-to': background.wine,
    '--wg-ui-wish-card-border': gold.pale,
    '--wg-ui-wish-card-inset': rgba(background.deep, 0.82),
    '--wg-ui-wish-card-border-soft': rgba(gold.champagne, 0.5),
    '--wg-ui-wish-card-shadow': rgba(background.deep, 0.68),
    '--wg-ui-wish-card-light': gold.pale,
    '--wg-ui-wish-card-light-border': gold.antique,

    '--wg-gift-bg': 'radial-gradient(ellipse at 50% 0,' + rgba(gold.antique, 0.16) +
      ',transparent 50%),linear-gradient(150deg,' + rgba(background.cinnabar, 1) +
      ',' + rgba(background.deep, 0.98) + ' 88%)',
    '--wg-gift-border': rgba(gold.champagne, 0.6),
    '--wg-gift-shadow': rgba(background.deep, 0.55),
    '--wg-gift-inset-outer': rgba(background.deep, 0.5),
    '--wg-gift-inset-inner': rgba(gold.champagne, 0.19),
    '--wg-gift-backdrop': rgba(background.deep, 0.52),
    '--wg-gift-scroll-thumb': gold.amber,
    '--wg-gift-scroll-track': background.wine,
    '--wg-gift-line': rgba(gold.champagne, 0.53),
    '--wg-gift-crest-glow': rgba(gold.champagne, 0.25),
    '--wg-gift-title': gold.pale,
    '--wg-gift-text': rgba(gold.pale, 0.72),
    '--wg-gift-read-text': gold.highlight,
    '--wg-gift-read-from': gold.pale
  };

  const root = document.documentElement;
  for (const [name, value] of Object.entries(css)) root.style.setProperty(name, value);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', background.deep);
  theme.css = css;
  window.WishGlowTheme = theme;
})();
