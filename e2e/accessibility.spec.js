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
    offenders: [...document.querySelectorAll('body *')].map(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        element: `${element.tagName.toLowerCase()}${typeof element.className === 'string' && element.className ? `.${element.className.trim().replace(/\s+/g, '.')}` : ''}`,
        right: Math.round(rect.right),
        position: style.position,
        visible: style.display !== 'none' && style.visibility !== 'hidden',
        text: element.textContent.trim().slice(0, 32),
        parents: [element.parentElement, element.parentElement?.parentElement, element.parentElement?.parentElement?.parentElement]
          .filter(Boolean)
          .map(parent => `${parent.tagName.toLowerCase()}.${typeof parent.className === 'string' ? parent.className.trim().replace(/\s+/g, '.') : ''}`),
      };
    }).filter(element => element.visible && element.position !== 'fixed' && element.right > window.innerWidth + 1).slice(0, 8),
  }));
  expect(dimensions.document, `${label} horizontal overflow: ${JSON.stringify(dimensions.offenders)}`).toBeLessThanOrEqual(dimensions.viewport);
}

async function signIn(page, email) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Welcome back' });
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Password').fill(process.env.E2E_PASSWORD);
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: /^View profile for / })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
}

test('public routes, dialogs, and cart pass browser accessibility checks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Make yourself at home/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'For vendors' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Search products' })).toHaveCount(0);
  await expectAccessible(page, 'home');

  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Everything you need, already at home' })).toBeVisible();
  await expect(page.getByRole('button', { name: `Add ${productName} to cart` })).toBeVisible();
  const supportsStyledSelectPicker = await page.evaluate(() => CSS.supports('appearance', 'base-select'));
  const sortDropdownImage = await page.getByLabel('Sort by').evaluate(element => getComputedStyle(element).backgroundImage);
  expect(sortDropdownImage === 'none').toBe(supportsStyledSelectPicker);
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

  await page.reload();
  await page.getByRole('button', { name: /Open cart/ }).click();
  const guestCart = page.getByRole('dialog', { name: 'Shopping cart' });
  await expect(guestCart.getByText(productName)).toBeVisible();
  await expectAccessible(page, 'guest cart after refresh');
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

test('mobile and tablet layouts fit public pages, catalog controls, and dialogs', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await expectNoHorizontalOverflow(page, '320px home');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expectNoHorizontalOverflow(page, '320px navigation');
  await page.locator('#primary-navigation').getByRole('link', { name: 'Browse' }).click();
  await expect(page.getByRole('button', { name: `View ${productName} details` })).toBeVisible();
  await expectNoHorizontalOverflow(page, '320px catalog');

  await page.getByRole('button', { name: 'Filters' }).click();
  await expectNoHorizontalOverflow(page, '320px catalog filters');
  await page.getByRole('button', { name: `View ${productName} details` }).click();
  await expectNoHorizontalOverflow(page, '320px product dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: `Add ${productName} to cart` }).click();
  await expectNoHorizontalOverflow(page, '320px cart drawer');
  await page.getByRole('button', { name: 'Close shopping cart' }).click();

  for (const route of ['/about', '/careers', '/support', '/privacy', '/terms', '/checkout']) {
    await page.goto(route);
    await expectNoHorizontalOverflow(page, `320px ${route}`);
  }
  await page.setViewportSize({ width: 768, height: 900 });
  for (const route of ['/', '/catalog', '/about', '/terms', '/checkout']) {
    await page.goto(route);
    await expectNoHorizontalOverflow(page, `768px ${route}`);
  }
});

test('footer links open their matching informational pages', async ({ page }) => {
  const pages = [
    { label: 'About us', path: '/about', heading: 'A more flexible way to furnish your home.' },
    { label: 'Careers', path: '/careers', heading: 'Build a more flexible way to live.' },
    { label: 'Support', path: '/support', heading: 'Help with your rental.' },
    { label: 'Privacy', path: '/privacy', heading: 'How RentEase uses your information.' },
    { label: 'Terms', path: '/terms', heading: 'Using the RentEase application.' },
  ];

  await page.goto('/');
  for (const item of pages) {
    await page.getByRole('contentinfo').getByRole('link', { name: item.label }).click();
    await expect(page).toHaveURL(new RegExp(`${item.path}$`));
    await expect(page.getByRole('heading', { level: 1, name: item.heading })).toBeVisible();
    await expectAccessible(page, item.label);
  }
});

test('authenticated renter routes pass desktop and mobile accessibility checks', async ({ page }) => {
  await page.goto('/');
  await signIn(page, renterEmail);
  await expect(page.getByRole('link', { name: 'View profile for Accessibility Renter' })).toContainText('Accessibility Renter');
  await expect(page.getByRole('link', { name: 'For vendors' })).toHaveCount(0);
  await expect(page.locator('#primary-navigation').getByRole('link', { name: 'My profile' })).toHaveCount(0);
  await expectAccessible(page, 'signed-in home');
  const notificationsTrigger = page.getByRole('button', { name: /^Notifications/ });
  await notificationsTrigger.click();
  await expect(page.locator('.notification-popover')).toBeVisible();
  await expect.poll(() => page.locator('.notification-popover').evaluate(element => {
    const rect = element.getBoundingClientRect();
    return Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2) < 2
      && Math.abs(rect.top + rect.height / 2 - window.innerHeight / 2) < 2;
  })).toBe(true);
  await expectAccessible(page, 'notifications popover');
  await page.locator('.notification-backdrop').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('.notification-popover')).toHaveCount(0);

  await page.locator('#primary-navigation').getByRole('link', { name: 'My rentals' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Accessibility' })).toBeVisible();
  await expectAccessible(page, 'rentals dashboard');

  await page.getByRole('link', { name: 'View profile for Accessibility Renter' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await expect(page.locator('.profile-display-name')).toHaveText('Accessibility Renter');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  const profileActionsAreSeparated = await page.locator('.profile-head-actions').evaluate(element => {
    const [back, signOut] = Array.from(element.children, child => child.getBoundingClientRect());
    return back.right <= signOut.left || back.bottom <= signOut.top;
  });
  expect(profileActionsAreSeparated).toBe(true);
  await expectAccessible(page, 'profile');

  await page.locator('#primary-navigation').getByRole('link', { name: 'Browse' }).click();
  await page.getByRole('button', { name: `Add ${productName} to cart` }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Where should we deliver?' })).toBeVisible();
  const checkoutPhone = page.getByRole('textbox', { name: 'Phone number' });
  await checkoutPhone.fill('9876543210');
  await expect(checkoutPhone).toHaveValue('9876543210');
  await expectAccessible(page, 'authenticated checkout');

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('link', { name: 'View profile for Accessibility Renter' })).toBeVisible();
  await expectAccessible(page, 'mobile checkout');
  await expectNoHorizontalOverflow(page, 'mobile checkout');
  await page.setViewportSize({ width: 320, height: 780 });
  await expectNoHorizontalOverflow(page, '320px authenticated checkout');
  await page.setViewportSize({ width: 375, height: 812 });
  await notificationsTrigger.click();
  await expect(page.locator('.notification-popover')).toBeVisible();
  await expectNoHorizontalOverflow(page, 'mobile notifications popover');
  await page.locator('.notification-backdrop').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('.notification-popover')).toHaveCount(0);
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
  await page.getByRole('button', { name: 'Close shopping cart' }).click();
  await page.getByRole('link', { name: 'View profile for Accessibility Renter' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await expectAccessible(page, 'mobile profile sign out');
  await expectNoHorizontalOverflow(page, 'mobile profile sign out');
  await page.setViewportSize({ width: 320, height: 780 });
  await expectNoHorizontalOverflow(page, '320px signed-in profile');
  await notificationsTrigger.click();
  await expect(page.locator('.notification-popover')).toBeVisible();
  await expectNoHorizontalOverflow(page, '320px notifications');
  await page.locator('.notification-backdrop').click({ position: { x: 8, y: 8 } });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View profile for Accessibility Renter' })).toHaveCount(0);
});

test('platform admin route passes browser accessibility checks', async ({ page }) => {
  await page.goto('/');
  await signIn(page, adminEmail);
  await expect(page.getByRole('link', { name: 'For vendors' })).toBeVisible();
  await expect(page.locator('#primary-navigation').getByRole('link', { name: 'My profile' })).toHaveCount(0);
  await page.getByRole('link', { name: 'For vendors' }).click();
  await expect(page.getByRole('heading', { name: 'Marketplace overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deliveries & pickups' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Service areas & delivery hours' })).toBeVisible();
  const imageBytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const context = canvas.getContext('2d');
    context.fillStyle = '#2F5D52';
    context.fillRect(0, 0, 2, 2);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.getByLabel('Upload product image').setInputFiles({
    name: 'vendor-product.png',
    mimeType: 'image/png',
    buffer: Buffer.from(imageBytes),
  });
  await expect(page.getByRole('img', { name: 'Product image preview' })).toHaveAttribute(
    'src',
    /^data:image\/(?:webp|png);base64,/,
  );
  await page.waitForLoadState('networkidle');
  await expectAccessible(page, 'platform admin dashboard');
  await page.setViewportSize({ width: 375, height: 812 });
  await expectAccessible(page, 'mobile platform admin dashboard');
  await expectNoHorizontalOverflow(page, 'mobile platform admin dashboard');
  await page.setViewportSize({ width: 320, height: 780 });
  await expectNoHorizontalOverflow(page, 'narrow mobile platform admin dashboard');
  await page.setViewportSize({ width: 768, height: 900 });
  await expectNoHorizontalOverflow(page, 'tablet platform admin dashboard');
});
