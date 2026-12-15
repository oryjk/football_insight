import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { compileScript, parse } from '@vue/compiler-sfc'
import { createRenderer, h, nextTick, ref } from 'vue'
import ts from 'typescript'

// Run the WeChat branch of the real component. A browser-only mount omits page-container.
const file = new URL('../src/components/FiBackIntercept.vue', import.meta.url)
const source = readFileSync(file, 'utf8').replace(/<!--.*?-->/g, '')
const compiled = compileScript(parse(source).descriptor, {
  id: 'back-intercept', inlineTemplate: true,
  templateOptions: { compilerOptions: { isCustomElement: tag => tag === 'page-container' } },
})
const js = ts.transpileModule(compiled.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText
const component: any = {}
new Function('require', 'exports', js)(createRequire(file), component)

test('受控弹层关闭先下发 show=false，原生退出后再移除；重新打开与系统返回仍能关闭', async () => {
  const active = ref(true)
  const container = new Set<Record<string, any>>()
  const renderer = createRenderer<any, any>({
    createElement: tag => ({ tag }), createText: () => ({}), createComment: () => ({}),
    setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null,
    patchProp(el, key, _old, value) { el[key] = value },
    insert(el) { if (el.tag === 'page-container') container.add(el) },
    remove(el) { container.delete(el) },
  })
  const app = renderer.createApp({ render: () => h(component.default, {
    active: active.value, onLeave: () => { active.value = false },
  }) })
  app.mount({})
  try {
    for (const nativeBack of [false, true]) {
      active.value = true
      await nextTick()
      const [native] = container
      expect(native.show).toBe(true)
      if (nativeBack) native.onBeforeleave()
      else active.value = false
      await nextTick()
      expect(container.size).toBe(1)
      expect(native.show).toBe(false)
      native.onAfterleave()
      await nextTick()
      expect(container.size).toBe(0)
    }
  } finally {
    app.unmount()
  }
})
