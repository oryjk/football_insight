import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// 全局样式与跨端架构规范机器审计（随 `bun test` 自动执行）：
// 1. 字号、内边距、间距、圆角这四类属性只引用 token，不直接写数字：
//    - 数值和通用 token 完全一致的（如 16rpx → var(--fi-space-16)）一律不许写死；
//    - calc(... env(safe-area-inset-*) ...) 与 0 不检查。
// 2. 禁止在 .vue <style> 中直接引用第一层原始变量 `--fi-primitive-*`。
// 3. 禁止在 .vue <style> 中使用 `[disabled]` 属性选择器（触发微信 WXSS 警告，应改用修饰 class）。
// 4. 禁止在 src/ 运行时代码中使用浏览器 DOM / Web Storage API（document.createElement / getElementById / querySelector、new Image()、localStorage、sessionStorage）。
// 5. 单个 .vue 文件不超过 600 行（存量超标文件登记在 LEGACY_OVERSIZED_VUE，只许减不许增）。
// 6. 展示组件（src/components/**、src/pages/**/components/**）禁止直接调用 uni.showModal（确认弹窗归页面层编排）。
const SRC = fileURLToPath(new URL('../src', import.meta.url))
const TOKENS = readFileSync(join(SRC, 'styles/fi-tokens.css'), 'utf8')

const AUDITED_PROPERTY =
  /^(font-size|gap|row-gap|column-gap|padding(-(top|right|bottom|left))?|border(-(top|bottom)-(left|right))?-radius)$/
const LITERAL = /(?<![\w.-])(\d+(?:\.\d+)?)(rpx|px)\b/g
const SCALE_RADIUS = ['xs', 'sm', 'md', 'lg', 'xl', 'round']
const MAX_VUE_LINES = 600
const FORBIDDEN_DOM_API_RE =
  /\b(document\.(createElement|getElementById|querySelector|querySelectorAll|body|head)|localStorage\.|sessionStorage\.|new\s+Image\s*\()/g

/** 存量超过 600 行的 .vue 文件行数上限（只许减不许增，新文件不得超过 600 行）。 */
const LEGACY_OVERSIZED_VUE = {
  'pages/ticket-watch/index.vue': 705,
  'pages/user/index.vue': 602,
}

/** fi-tokens.css 里通用刻度 token 的取值：rpx 数值 → token 名。 */
export function scaleTokens(tokens) {
  const primitive = (name) => tokens.match(new RegExp(`--fi-primitive-${name}:\\s*([\\d.]+)rpx`))?.[1]
  const table = (kind, names) => {
    const out = new Map()
    for (const name of names) {
      if (!new RegExp(`--fi-${kind}-${name}:\\s*var\\(--fi-primitive-${kind}-${name}\\)`).test(tokens)) continue
      const value = primitive(`${kind}-${name}`)
      if (value !== undefined && !out.has(value)) out.set(value, `--fi-${kind}-${name}`)
    }
    return out
  }
  const numbered = (kind) => [...tokens.matchAll(new RegExp(`--fi-${kind}-(\\d+):`, 'g'))].map((m) => m[1])
  return {
    space: new Map([...table('space', numbered('space'))].filter(([value, name]) => name === `--fi-space-${value}`)),
    font: new Map([...table('font', numbered('font'))].filter(([value, name]) => name === `--fi-font-${value}`)),
    radius: table('radius', SCALE_RADIUS),
  }
}

export function extractStyleContent(source) {
  return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((m) => m[1])
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
}

/** 找出 <style> 中这四类属性里写死的数字；返回 { onScale, offScale } 两类。 */
export function findLiteralSizes(source, scale) {
  const style = extractStyleContent(source)
  const onScale = []
  const offScale = []
  for (const [, property, value] of style.matchAll(/(?<![\w-])([\w-]+)\s*:\s*([^;{}]+);/g)) {
    if (!AUDITED_PROPERTY.test(property) || value.includes('env(')) continue
    const table = property === 'font-size' ? scale.font : property.endsWith('radius') ? scale.radius : scale.space
    for (const [literal, number, unit] of value.matchAll(LITERAL)) {
      if (Number(number) === 0) continue
      const entry = `${property}: ${literal}`
      if (unit === 'rpx' && table.has(number)) onScale.push(`${entry} → var(${table.get(number)})`)
      else offScale.push(entry)
    }
  }
  return { onScale, offScale }
}

export function findStyleRuleViolations(source) {
  const style = extractStyleContent(source)
  return {
    primitiveRefs: [...style.matchAll(/--fi-primitive-[\w-]+/g)].map((m) => m[0]),
    disabledSelectors: [...style.matchAll(/\[disabled[^\]]*\]/g)].map((m) => m[0]),
  }
}

function listFiles(dir, extRe) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return listFiles(path, extRe)
    return extRe.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : []
  })
}

const scale = scaleTokens(TOKENS)

describe('style token audit helpers', () => {
  test('reads the general scale from fi-tokens', () => {
    expect(scale.space.get('16')).toBe('--fi-space-16')
    expect(scale.font.get('28')).toBe('--fi-font-28')
    expect(scale.radius.get('24')).toBe('--fi-radius-md')
    expect(scale.radius.has('22')).toBe(false) // 票务专用圆角不算通用刻度
  })

  test('splits literals into on-scale and off-scale, skipping comments, zero and safe-area calc', () => {
    const source = `<template/><style>
/* padding: 16rpx; */
.a { padding: 16rpx 25rpx; font-size: 28rpx; border-radius: 22rpx; gap: 0; }
.b { padding-bottom: calc(28rpx + env(safe-area-inset-bottom)); margin: 16rpx; width: 16rpx; }
.c { padding: var(--fi-space-16); font-size: 12px; }
</style>`
    const { onScale, offScale } = findLiteralSizes(source, scale)
    expect(onScale).toEqual([
      'padding: 16rpx → var(--fi-space-16)',
      'font-size: 28rpx → var(--fi-font-28)',
    ])
    expect(offScale).toEqual(['padding: 25rpx', 'border-radius: 22rpx', 'font-size: 12px'])
  })

  test('detects --fi-primitive-* and [disabled] selectors in <style> while ignoring comments', () => {
    const source = `<template/><style>
/* .btn[disabled] { color: var(--fi-primitive-ink); } */
.btn[disabled] { background: var(--fi-primitive-white); }
</style>`
    expect(findStyleRuleViolations(source)).toEqual({
      primitiveRefs: ['--fi-primitive-white'],
      disabledSelectors: ['[disabled]'],
    })
  })
})

describe('mini-program style token & architecture audit', () => {
  const files = listFiles(SRC, /\.vue$/).map((path) => {
    const raw = readFileSync(path, 'utf8')
    return {
      name: relative(SRC, path).replaceAll('\\', '/'),
      raw,
      lineCount: raw.split('\n').length,
      ...findLiteralSizes(raw, scale),
      ...findStyleRuleViolations(raw),
    }
  })

  test('font-size / padding / gap / border-radius use tokens when one exists', () => {
    const violations = files.flatMap((file) => file.onScale.map((entry) => `${file.name} ${entry}`))
    expect(violations).toEqual([])
  })

  for (const violation of ['offScale', 'primitiveRefs', 'disabledSelectors']) {
    test('no ' + violation + ' in Vue styles', () => {
      expect(files.flatMap(file => file[violation].map(entry => file.name + ' ' + entry))).toEqual([])
    })
  }

  test('shared design tokens have a single definition', () => {
    // FiLayoutBlock 在局部覆盖面板样式。这里只查 page 和 :root 上的全局声明。
    const globals = listFiles(SRC, /\.css$/).flatMap(path => {
      const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      return [...css.matchAll(/(?:^|})\s*(?:(?:page|:root)\s*,\s*)*(?:page|:root)\s*\{([^}]*)/g)]
        .map(match => match[1])
    })
    const names = [...globals.join('\n').matchAll(/(--fi-[\w-]+)\s*:/g)].map(match => match[1])
    expect(names).toContain('--fi-color-primary')
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
  })

  test('.vue files do not exceed the 600-line split threshold (or legacy ceiling)', () => {
    const oversized = files
      .filter((file) => file.lineCount > (LEGACY_OVERSIZED_VUE[file.name] ?? MAX_VUE_LINES))
      .map(
        (file) =>
          `${file.name}: ${file.lineCount} lines > ${LEGACY_OVERSIZED_VUE[file.name] ?? MAX_VUE_LINES}`,
      )
    expect(oversized).toEqual([])
  })

  test('display components do not call uni.showModal directly', () => {
    const modalInComponents = files
      .filter((file) => file.name.startsWith('components/') || file.name.includes('/components/'))
      .filter((file) => /\buni\.showModal\b/.test(file.raw))
      .map((file) => file.name)
    expect(modalInComponents).toEqual([])
  })

  test('runtime code does not use forbidden browser DOM or Web Storage APIs', () => {
    const runtimeFiles = listFiles(SRC, /\.(vue|ts)$/)
    const domViolations = runtimeFiles.flatMap((path) => {
      const name = relative(SRC, path).replaceAll('\\', '/')
      const raw = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      return [...raw.matchAll(FORBIDDEN_DOM_API_RE)].map((m) => `${name}: ${m[0]}`)
    })
    expect(domViolations).toEqual([])
  })
})
