import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const readContract = name => JSON.parse(readFileSync(new URL('../../../contracts/' + name, import.meta.url)))
const example = readContract('roadmap-v1.example.json')
const fixtureUrl = 'http://localhost:56174'
const custom = 'Build a shared booking system for the campus music practice rooms.'

test('contract fixture validates and rejects a fourth plan or a bad check date', () => {
  const ajv = new Ajv2020()
  addFormats(ajv)
  const validate = ajv.compile(readContract('roadmap-v1.schema.json'))
  expect(validate(example)).toBe(true)
  const invalid = structuredClone(example)
  invalid.plans.push(invalid.plans[0])
  expect(validate(invalid)).toBe(false)
  invalid.plans.pop()
  invalid.plans[0].stages[1].tools[0].checkedAt = '2026-02-30'
  expect(validate(invalid)).toBe(false)
})

test('campus worked example and keyboard-only fixture flow', async ({ page, context }, info) => {
  await context.route('**/api/v1/roadmaps', () => { throw new Error('Fixture flow called the network') })
  await page.goto(fixtureUrl)
  await page.getByRole('link', { name: 'Open Notes' }).click()
  await expect(page.getByText('Worked example', { exact: true })).toBeVisible()
  await expect(page.locator('.mini .node')).toHaveCount(4)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: info.outputPath('desktop-notebook.png'), fullPage: true })
  await expect(page.getByRole('navigation', { name: 'Plan choices' })).toHaveCount(0)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox')).toBeFocused()
  await page.keyboard.insertText(example.idea)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: example.title })).toBeVisible()
  await expect(page.getByText('Development fixture')).toBeVisible()
  const choices = page.getByRole('navigation', { name: 'Plan choices' })
  await expect(choices.getByRole('link')).toHaveCount(3)
  await page.keyboard.press('Tab')
  await expect(choices.getByRole('link').first()).toBeFocused()
  for (const index of [0, 1, 2]) {
    if (index) await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(choices.getByRole('link').nth(index)).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('.process')).toHaveCount(example.plans[index].stages.length)
    await expect(page.locator('.process').first()).toContainText(example.plans[index].stages[0].title)
  }
  await page.keyboard.press('Tab')
  const trigger = page.locator('.process').first()
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/plans\/match\/stages\/step-1$/)
  await expect(page.getByRole('heading', { name: 'What to do' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(example.plans[2].stages[0].title)
  await page.getByRole('link', { name: 'Next →' }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/step-2$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(example.plans[2].stages[1].title)
  await page.goBack()
  await expect(choices.getByRole('link').nth(2)).toHaveAttribute('aria-current', 'page')
  await expect(trigger).toBeFocused()
  await expect(page.locator('.process').nth(1)).toContainText('Last opened')
  await trigger.press('Enter')
  await page.getByRole('link', { name: 'Back to flowchart' }).press('Enter')
  await expect(trigger).toBeFocused()
})

test('custom idea, handwriting, and narrow reduced-motion chart', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(fixtureUrl)
  await page.getByRole('link', { name: 'Open Notes' }).click()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByRole('textbox')).toHaveCSS('font-family', /Patrick Hand/)
  expect(await page.evaluate(() => document.fonts.check('19px '+getComputedStyle(document.querySelector('textarea')).fontFamily))).toBe(true)
  await page.getByRole('textbox').fill(custom)
  await page.getByRole('button', { name: 'Generate Plans' }).click()
  await expect(page.getByText(custom)).toBeVisible()
  await expect(page.getByText('Development fixture')).toBeVisible()
  await expect(page.locator('.process').first()).toHaveCSS('animation-name', 'none')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const boxes = await page.locator('.flow li').evaluateAll(items =>
    items.map(item => [...item.children].map(child => {
      const { x, y, width, height } = child.getBoundingClientRect()
      return { x: x + width / 2, top: y, bottom: y + height, width }
    })))
  for (let i = 1; i < boxes.length; i++) {
    const [arrow, node] = boxes[i]
    const previous = boxes[i - 1].at(-1)
    expect(arrow.x).toBeCloseTo(node.x, 0)
    expect(arrow.x).toBeCloseTo(previous.x, 0)
    expect(arrow.top).toBeCloseTo(previous.bottom, 0)
    expect(arrow.bottom).toBeCloseTo(node.top, 0)
  }
  expect(boxes[1][1].width).toBeGreaterThan(265)
  await page.screenshot({ path: info.outputPath('mobile-chart.png'), fullPage: true })
  await page.setViewportSize({ width: 1280, height: 900 })
  const cards = page.locator('.choice')
  const positions = await cards.evaluateAll(items => items.map(item => item.getBoundingClientRect().top))
  expect(new Set(positions).size).toBe(1)
  await page.locator('.process').first().click()
  await expect(page.getByRole('heading', { name: 'What to do' })).toBeVisible()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('page turns are brief and allow immediate stage navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto(fixtureUrl)
  await page.getByRole('link', { name: 'Open Notes' }).click()
  const turn = page.locator('html')

  await page.getByRole('textbox').fill(example.idea)
  await page.getByRole('button', { name: 'Generate Plans' }).click()
  await page.getByRole('link', { name: /^Plan 2/ }).click()


  const trigger = page.locator('.process').first()
  await trigger.click()
  await expect(turn).toHaveAttribute('data-turn', 'forward')
  expect(await turn.evaluate(element => getComputedStyle(element, '::view-transition-old(root)').animationDuration)).toBe('0.3s')
  expect(await turn.evaluate(element => getComputedStyle(element, '::view-transition').pointerEvents)).toBe('none')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('link', { name: 'Next →' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(example.plans[1].stages[1].title)
  await page.getByRole('link', { name: '← Previous' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(example.plans[1].stages[0].title)
  await expect(turn).toHaveAttribute('data-turn', 'back')
  await page.goBack()
  await expect(turn).toHaveAttribute('data-turn', 'back')
  await expect(trigger).toBeFocused()
})

test('production API errors preserve the idea, then a saved stage opens offline', async ({ page, context }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Open Notes' }).click()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await expect(page.getByText('Development fixture')).toHaveCount(0)
  const responses = [400, 429, 502, 503, 504, 200, 200]
  const calls = []
  await context.route('**/api/v1/roadmaps', async route => {
    calls.push(route.request().postDataJSON())
    const status = responses.shift()
    await route.fulfill({ status, json: responses.length === 0 ? { ...example, idea: custom } :
      status === 200 ? { ...example, plans: [] } : { error: { code: 'test', message: 'raw provider output', requestId: 'abc' } } })
  })
  const textbox = page.getByRole('textbox')
  await textbox.fill('short')
  await page.getByRole('button', { name: 'Generate Plans' }).click()
  await expect(page.getByRole('alert')).toContainText('12')
  await textbox.fill('  ' + custom + '  ')
  for (const message of ['1,500', 'generation limit', 'unusable response', 'unavailable', 'too long', 'unusable response']) {
    await page.getByRole('button', { name: /Generate Plans|Retry generation/ }).click()
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(textbox).toHaveValue('  ' + custom + '  ')
    await expect(page.getByText('raw provider output')).toHaveCount(0)
  }
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.getByRole('button', { name: /Generate Plans|Retry generation/ }).click()
  await expect(page.getByRole('heading', { name: example.title })).toBeVisible()
  expect(calls).toEqual(Array.from({ length: 7 }, () => ({ idea: custom })))
  await page.locator('.process').first().click()
  const stageUrl = page.url()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'What to do' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to flowchart' }).click()
  await page.getByRole('link', { name: 'IDEON notebook' }).click()
  await expect(page.getByRole('status')).toContainText('You’re offline')
  await expect(page.getByRole('button', { name: 'Generate Plans' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Open your latest saved roadmap' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('status')).toContainText('You’re offline')
  const keys = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async key =>
    (await (await caches.open(key)).keys()).map(request => request.url)))).flat())
  expect(keys.some(url => url.includes('/api/'))).toBe(false)
  await context.setOffline(false)
  await page.evaluate(() => localStorage.clear())
  await page.goto(stageUrl)
  await expect(page.getByRole('heading', { name: 'This page isn’t available' })).toBeVisible()
})

test('closed cover opens a desktop spread and a single mobile notebook', async ({ page }, info) => {
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 })
    await page.goto(fixtureUrl)
    await page.locator('.closed img').evaluate(image => image.decode())
    await page.screenshot({ path: info.outputPath('cover-' + width + '.png') })
    await page.getByRole('link', { name: 'Open Notes' }).click()
    await expect(page.getByRole('textbox')).toBeVisible()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.allSettled(document.getAnimations().map(animation => animation.finished))
    })
    const leaves = await page.locator('.leaf').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().x))
    expect(leaves[0] === leaves[1]).toBe(width === 390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: info.outputPath('spread-' + width + '.png'), fullPage: true })
    await page.getByRole('link', { name: 'Close notes' }).click()
    await expect(page.getByRole('link', { name: 'Open Notes' })).toBeVisible()
  }
})