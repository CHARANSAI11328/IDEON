import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const readContract = name => JSON.parse(readFileSync(new URL('../../../contracts/' + name, import.meta.url)))
const example = readContract('roadmap-v1.example.json')
const fixtureUrl = 'http://localhost:56174'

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

test('landing page renders notebook cover, preview, and auth CTAs on desktop and mobile', async ({ page }) => {
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 })
    await page.goto(fixtureUrl)
    await expect(page.getByRole('heading', { name: 'IDEON' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Create your notebook/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible()
    await expect(page.getByText('Campus lost and found')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('private notebook routes redirect unauthenticated users to login', async ({ page }) => {
  for (const route of ['/notebook', '/notebook/new', '/roadmaps/demo/plans/p1']) {
    await page.goto(fixtureUrl + route)
    await expect(page).toHaveURL(/\/auth\?mode=login/)
    await expect(page.getByRole('heading', { name: 'Open your notebook' })).toBeVisible()
  }
})

test('auth page supports Google sign-in, signup, login, and forgot-password OTP screens', async ({ page }) => {
  await page.goto(fixtureUrl + '/auth?mode=login')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Log in with email' })).toBeVisible()

  await page.getByRole('button', { name: 'Create your notebook' }).click()
  await expect(page.getByRole('heading', { name: 'Create an email account' })).toBeVisible()

  await page.getByRole('button', { name: 'Log in' }).click()
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
})

test('auth spread renders two leaves on desktop and one column on mobile with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 })
    await page.goto(fixtureUrl + '/auth?mode=login')
    const leaves = await page.locator('.leaf').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().x))
    expect(leaves[0] === leaves[1]).toBe(width === 390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})
