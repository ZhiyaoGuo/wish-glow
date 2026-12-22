// 金枝生长沿用东方鎏金配色。造型、材质与动画调节入口。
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
    version: '0.3',
    name: '金枝生长',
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
      gradient: [background.deep, background.wine, background.cinnabar],
      washes: [
        { color: background.ambient, opacity: 0.58 },
        { color: red.deep, opacity: 0.22 },
        { color: background.ambient, opacity: 0.52 }
      ],
      cloud: { color: background.ambient, maxAlpha: 64 },
      shade: { body: background.wine, bodyAlpha: 0.64, bottom: background.deep },
      ground: {
        outer: { color: red.deep, opacity: 0.36 },
        inner: { color: gold.antique, opacity: 0.14 },
        spark: { color: gold.pale, alpha: 0.55 },
        rings: {
          colors: [gold.champagne, gold.pale, gold.highlight, gold.pale, gold.champagne],
          alphas: [0.27, 0.74, 0.13, 0.65, 0.28],
          shadow: gold.amber
        }
      },
      specks: { color: gold.highlight, alphaMin: 0.18, alphaSpan: 0.5 },
      stars: { color: gold.pale, halo: gold.amber, haloOpacity: 0.22, speed: 1.45, haloScale: 2 },
      dust: {
        palette: [
          gold.deep, gold.amber, gold.antique, gold.champagne,
          gold.pale, gold.highlight
        ],
        fine: { min: 0.45, span: 2.2 },
        big: { every: 43, min: 2.2, span: 3.5 },
        speed: { fineMin: 7, fineSpan: 24, bigMin: 3, bigSpan: 8 },
        sway: 24,
        opacity: { fineMin: 0.2, fineSpan: 0.24, bigMin: 0.09, bigSpan: 0.16 },
        halo: { fineThreshold: 1.9, fineScale: 2.8, fineOpacity: 0.16, bigScale: 3.4, bigOpacity: 0.2 }
      },
      mist: [gold.antique, red.deep, red.vermilion]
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
    '--wg-ui-monitor-bg': rgba(background.deep, 0.9),
    '--wg-ui-footer-bg': rgba(background.deep, 0.42),
    '--wg-ui-status': gold.champagne,
    '--wg-ui-pointer-core': gold.highlight,
    '--wg-ui-pointer-border': gold.pale,
    '--wg-ui-pointer-glow': rgba(gold.champagne, 0.85),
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
    '--wg-gift-small': rgba(gold.champagne, 0.6),
    '--wg-gift-input-border': rgba(gold.champagne, 0.28),
    '--wg-gift-input-bg': rgba(background.deep, 0.45),
    '--wg-gift-input-text': gold.highlight,
    '--wg-gift-input-shadow': rgba(background.deep, 0.35),
    '--wg-gift-placeholder': rgba(gold.champagne, 0.45),
    '--wg-gift-focus-ring': rgba(gold.champagne, 0.1),
    '--wg-gift-secret-icon': rgba(gold.pale, 0.7),
    '--wg-gift-error': red.coral,
    '--wg-gift-copy-status': gold.pale,
    '--wg-gift-dedication': gold.highlight,
    '--wg-gift-read-text': gold.highlight,
    '--wg-gift-read-from': gold.pale,
    '--wg-gift-extra-line': rgba(gold.champagne, 0.33)
  };

  const root = document.documentElement;
  for (const [name, value] of Object.entries(css)) root.style.setProperty(name, value);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', background.deep);
  theme.css = css;
  window.WishGlowTheme = theme;
})();
