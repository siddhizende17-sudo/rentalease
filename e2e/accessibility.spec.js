import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const renterEmail = 'rentease-e2e-renter@example.test';
const adminEmail = 'rentease-e2e-admin@example.test';
const productName = 'E2E Accessibility Sofa';

async function expectAccessible(page, label) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const { violations } = await new AxeBuilder({ page }).analyze();
  const summary = violations.map(violation => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map(node => node.target),
  }));
  expect(summary, `${label} accessibility violations`).toEqual([]);
}

async function expectNoHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document, `${label} horizontal overflow`).toBeLessThanOrEqual(dimensions.viewport);
}

async function signIn(page, email) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Welcome back' });
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Password').fill(process.env.E2E_PASSWORD);
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

test('public routes, dialogs, and cart pass browser accessibility checks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Make yourself at home/ })).toBeVisible();
  await expectAccessible(page, 'home');

  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Everything you need, already at home' })).toBeVisible();
  await expect(page.getByRole('button', { name: `Add ${productName} to cart` })).toBeVisible();
  await expectAccessible(page, 'catalog');

  await page.getByRole('button', { name: 'Filters' }).click();
  await expectAccessible(page, 'catalog filters expanded');
  await page.getByRole('button', { name: `View ${productName} details` }).click();
  await expect(page.getByRole('dialog', { name: productName })).toBeVisible();
  await expectAccessible(page, 'product details dialog');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: `Add ${productName} to cart` }).click();
  await expect(page.getByRole('dialog', { name: 'Shopping cart' })).toBeVisible();
  await expectAccessible(page, 'populated cart drawer');
  await page.getByRole('button', { name: 'Close shopping cart' }).click();

  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible();
  await expectAccessible(page, 'unauthenticated checkout');
  await page.getByRole('button', { name: 'Sign in or create account' }).click();
  await expectAccessible(page, 'sign-in dialog');

  const signInDialog = page.getByRole('dialog');
  await signInDialog.getByRole('button', { name: 'New to RentEase? Create account' }).click();
  await expectAccessible(page, 'registration dialog');
  await signInDialog.getByRole('button', { name: 'Back to sign in' }).click();
  await signInDialog.getByRole('button', { name: 'Forgot password?' }).click();
  await expectAccessible(page, 'password-reset request dialog');

  await page.goto('/?resetToken=browser-e2e-reset-token-1234567890');
  await expect(page.getByRole('dialog', { name: 'Choose a new password' })).toBeVisible();
  await expectAccessible(page, 'password-reset dialog');
});

test('authenticated renter routes pass desktop and mobile accessibility checks', async ({ page }) => {
  await page.goto('/');
  await signIn(page, renterEmail);
  await expectAccessible(page, 'signed-in home');

  await page.locator('#primary-navigation').getByRole('link', { name: 'My rentals' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Accessibility' })).toBeVisible();
  await expectAccessible(page, 'rentals dashboard');

  await page.locator('#primary-navigation').getByRole('link', { name: 'My profile' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await expectAccessible(page, 'profile');

  await page.locator('#primary-navigation').getByRole('link', { name: 'Browse' }).click();
  await page.getByRole('button', { name: `Add ${productName} to cart` }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Where should we deliver?' })).toBeVisible();
  await expectAccessible(page, 'authenticated checkout');

  await page.setViewportSize({ width: 375, height: 812 });
  await expectAccessible(page, 'mobile checkout');
  await expectNoHorizontalOverflow(page, 'mobile checkout');
  await page.getByRole('link', { name: 'Manage saved addresses' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await expectAccessible(page, 'mobile profile');
  await expectNoHorizontalOverflow(page, 'mobile profile');

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.locator('#primary-navigation').getByRole('link', { name: 'My rentals' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Accessibility' })).toBeVisible();
  await expectAccessible(page, 'mobile rentals dashboard');
  await expectNoHorizontalOverflow(page, 'mobile rentals dashboard');

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.locator('#primary-navigation').getByRole('link', { name: 'Browse' }).click();
  await page.getByRole('button', { name: `View ${productName} details` }).click();
  await expectAccessible(page, 'mobile product details dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: `Add ${productName} to cart` }).click();
  await expectAccessible(page, 'mobile cart drawer');
  await expectNoHorizontalOverflow(page, 'mobile cart drawer');
});

test('platform admin route passes browser accessibility checks', async ({ page }) => {
  await page.goto('/');
  await signIn(page, adminEmail);
  await page.getByRole('link', { name: 'For vendors' }).click();
  await expect(page.getByRole('heading', { name: 'Marketplace overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deliveries & pickups' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Service areas & delivery hours' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expectAccessible(page, 'platform admin dashboard');
  await page.setViewportSize({ width: 375, height: 812 });
  await expectAccessible(page, 'mobile platform admin dashboard');
  await expectNoHorizontalOverflow(page, 'mobile platform admin dashboard');
});
