import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';
import { getAuthenticationLocators } from './locators/authentication';
import { installApiRoute, withPrisma } from './helpers';

const E2E_API_ORIGIN = 'http://127.0.0.1:3101';
const API_V1_PATH = '/api/v1';
const USERS_API_PATH = `${API_V1_PATH}/users`;
const SETTINGS_API_PATH = `${API_V1_PATH}/admin/settings`;
const SETTINGS_API_URL = `http://localhost:3000${SETTINGS_API_PATH}`;
const USERS_PATH = '/dashboard/users';
const ADMIN_SETTINGS_PATH = '/admin/settings';

async function login(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  const locators = getAuthenticationLocators(page);
  await page.goto('/login');
  await locators.emailOrUsername.fill(email);
  await locators.loginPassword.fill(password);
  await locators.loginButton.click();
  await expect(page).toHaveURL(/\/dashboard(?:\/|$)/);
}

async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'User profile' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

function waitForUserResponse(
  page: Page,
  method: 'POST' | 'PATCH' | 'DELETE',
  userId?: string,
) {
  const path = userId
    ? `${USERS_API_PATH}/${encodeURIComponent(userId)}`
    : USERS_API_PATH;
  return page.waitForResponse(
    (response) =>
      response.url().includes(path) && response.request().method() === method,
  );
}

test.describe('dashboard-web user management', () => {
  test('creates, edits, restricts, cancels, and confirms deleting a user', async ({
    page,
  }) => {
    const id = randomUUID();
    const username = `e2e-manager-${id}`;
    const email = `${username}@example.com`;
    const password = 'e2e-manager-password-123';
    const editedUsername = `${username}-edited`;

    await withPrisma(
      async (prisma) => {
        await installApiRoute(page);
        await login(page, 'admin@test.pl', 'admin');
        await page.goto(USERS_PATH);
        await expect(
          page.getByRole('heading', { name: 'Users', exact: true }),
        ).toBeVisible();

        await page.getByRole('button', { name: 'Create user' }).click();
        const form = page.locator('form.user-form');
        await form.getByLabel('Username').fill(username);
        await form.getByLabel('Email').fill(email);
        await form.getByLabel('Temporary password').fill(password);
        await form.getByLabel('Manage users', { exact: true }).check();

        const createResponse = waitForUserResponse(page, 'POST');
        await form.getByRole('button', { name: 'Save user' }).click();
        const createdResponse = await createResponse;
        expect(createdResponse.status()).toBe(201);
        const createdUser = (await createdResponse.json()) as { id: string };
        let userRow = page.getByRole('row').filter({ hasText: email });
        await expect(userRow).toBeVisible();
        await expect
          .poll(async () => {
            const user = await prisma.user.findUnique({ where: { email } });
            return user && { username: user.username, role: user.role };
          })
          .toEqual({ username, role: 'USER' });

        await userRow.getByRole('button', { name: 'Edit' }).click();
        const editForm = page.locator('form.user-form');
        await editForm.getByLabel('Username').fill(editedUsername);
        await editForm.getByLabel('Edit incidents', { exact: true }).uncheck();
        await editForm.getByLabel('Create incidents', { exact: true }).check();

        const updateResponse = waitForUserResponse(
          page,
          'PATCH',
          createdUser.id,
        );
        await editForm.getByRole('button', { name: 'Save user' }).click();
        expect((await updateResponse).status()).toBe(200);
        userRow = page.getByRole('row').filter({ hasText: email });
        await expect(userRow).toContainText(editedUsername);
        await expect(userRow).toContainText('Create incidents');
        await expect(userRow).not.toContainText('Edit incidents');
        await expect
          .poll(async () => {
            const user = await prisma.user.findUnique({ where: { email } });
            return (
              user && {
                username: user.username,
                permissions: user.permissions,
              }
            );
          })
          .toEqual({
            username: editedUsername,
            permissions: ['INCIDENTS_READ', 'USERS_MANAGE', 'INCIDENTS_CREATE'],
          });

        await logout(page);
        await login(page, email, password);
        await page.goto(USERS_PATH);

        userRow = page.getByRole('row').filter({ hasText: email });
        const adminRow = page
          .getByRole('row')
          .filter({ hasText: 'admin@test.pl' });
        await expect(userRow.getByText('Current account')).toBeVisible();
        await expect(
          userRow.locator('.users-table__actions'),
        ).toHaveCount(0);
        await expect(
          adminRow.locator('.users-table__actions'),
        ).toHaveCount(0);

        await page.getByRole('button', { name: 'Create user' }).click();
        const restrictedForm = page.locator('form.user-form');
        await expect(
          restrictedForm.locator(
            'select[formControlName="role"] option[value="ADMIN"]',
          ),
        ).toHaveAttribute('disabled', '');
        await expect(
          restrictedForm.getByLabel('Manage users', { exact: true }),
        ).toBeDisabled();
        await expect(
          restrictedForm.getByLabel('Manage global settings', {
            exact: true,
          }),
        ).toBeDisabled();

        const accessToken = await page.evaluate(() =>
          localStorage.getItem('access_token'),
        );
        expect(accessToken).toBeTruthy();
        const deniedCreate = await page.request.post(
          `${E2E_API_ORIGIN}${USERS_API_PATH}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            data: {
              username: `e2e-forbidden-${id}`,
              email: `e2e-forbidden-${id}@example.com`,
              password,
              role: 'ADMIN',
              permissions: ['USERS_MANAGE'],
            },
          },
        );
        expect(deniedCreate.status()).toBe(403);

        await page.goto(ADMIN_SETTINGS_PATH);
        await expect(page).toHaveURL(/\/access-denied$/);

        await page.goto(USERS_PATH);
        await expect(
          page.getByRole('heading', { name: 'Users', exact: true }),
        ).toBeVisible();
        await logout(page);
        await login(page, 'admin@test.pl', 'admin');
        await page.goto(USERS_PATH);
        userRow = page.getByRole('row').filter({ hasText: email });
        await userRow.getByRole('button', { name: 'Delete' }).click();
        await expect(
          userRow.getByRole('button', { name: 'Confirm delete' }),
        ).toBeVisible();
        await userRow.getByRole('button', { name: 'Cancel' }).click();
        await expect(userRow).toBeVisible();
        await expect(
          userRow.getByRole('button', { name: 'Confirm delete' }),
        ).toHaveCount(0);
        await expect(
          prisma.user.findUnique({ where: { email } }),
        ).resolves.not.toBeNull();

        await userRow.getByRole('button', { name: 'Delete' }).click();
        const deleteResponse = waitForUserResponse(
          page,
          'DELETE',
          createdUser.id,
        );
        await userRow.getByRole('button', { name: 'Confirm delete' }).click();
        expect((await deleteResponse).status()).toBe(200);
        await expect(userRow).toHaveCount(0);
        await expect(
          prisma.user.findUnique({ where: { email } }),
        ).resolves.toBeNull();
      },
      (prisma) => prisma.user.deleteMany({ where: { email } }),
    );
  });
});

test.describe('dashboard-web admin settings', () => {
  test('validates duplicate names, reports save errors, and reloads saved zones and alert types', async ({
    page,
  }) => {
    const id = randomUUID();
    const zoneName = `e2e-zone-${id}`;
    const alertName = `e2e-alert-${id}`;
    const savedZoneName = `${zoneName}-saved`;
    const savedAlertName = `${alertName}-saved`;
    let rejectSave = true;
    let originalSettings:
      | Prisma.AdminSettingsGetPayload<{
          include: { mapZones: true; alertTypes: true };
        }>
      | null = null;

    await withPrisma(
      async (prisma) => {
        originalSettings = await prisma.adminSettings.findUnique({
          where: { id: 1 },
          include: { mapZones: true, alertTypes: true },
        });

        await installApiRoute(page);
        await page.route(SETTINGS_API_URL, (route) =>
          route.request().method() === 'PATCH' && rejectSave
            ? route.fulfill({
                status: 500,
                contentType: 'application/json',
                body: JSON.stringify({ message: 'Unexpected error' }),
              })
            : route.fallback(),
        );
        await login(page, 'admin@test.pl', 'admin');
        await page.goto(ADMIN_SETTINGS_PATH);
        await expect(
          page.getByRole('heading', { name: 'Global settings' }),
        ).toBeVisible();

        const zoneItems = page.locator(
          '.settings-list[formArrayName="zones"] fieldset.settings-item',
        );
        const alertItems = page.locator(
          '.settings-list[formArrayName="alertTypes"] fieldset.settings-item',
        );

        const existingZoneCount = await zoneItems.count();
        await page.getByRole('button', { name: 'Add zone' }).click();
        await page.getByRole('button', { name: 'Add zone' }).click();
        await expect(zoneItems).toHaveCount(existingZoneCount + 2);
        const zoneCount = await zoneItems.count();
        await zoneItems
          .nth(zoneCount - 2)
          .getByLabel('Name')
          .fill(zoneName);
        await zoneItems
          .nth(zoneCount - 1)
          .getByLabel('Name')
          .fill(zoneName.toUpperCase());
        const existingAlertCount = await alertItems.count();
        await page.getByRole('button', { name: 'Add alert type' }).click();
        await page.getByRole('button', { name: 'Add alert type' }).click();
        await expect(alertItems).toHaveCount(existingAlertCount + 2);
        const alertCount = await alertItems.count();
        await alertItems
          .nth(alertCount - 2)
          .getByLabel('Name')
          .fill(alertName);
        await alertItems
          .nth(alertCount - 1)
          .getByLabel('Name')
          .fill(alertName.toUpperCase());

        await expect(
          page.getByText('Zone names must be unique.'),
        ).toBeVisible();
        await expect(
          page.getByText('Alert type names must be unique.'),
        ).toBeVisible();
        const saveButton = page.getByRole('button', {
          name: 'Save settings',
        });
        await expect(saveButton).toBeDisabled();

        await zoneItems
          .nth(zoneCount - 1)
          .getByLabel('Name')
          .fill(savedZoneName);
        await alertItems
          .nth(alertCount - 1)
          .getByLabel('Name')
          .fill(savedAlertName);
        await alertItems
          .nth(alertCount - 1)
          .getByLabel('Severity')
          .selectOption('CRITICAL');
        await alertItems
          .nth(alertCount - 1)
          .getByLabel('Enabled')
          .uncheck();
        await page.getByLabel('Latitude').first().fill('50');
        await page.getByLabel('Longitude').first().fill('19');
        await page.getByLabel('Zoom level').fill('11');
        for (const index of [zoneCount - 2, zoneCount - 1]) {
          await zoneItems.nth(index).getByLabel('Latitude').fill('50');
          await zoneItems.nth(index).getByLabel('Longitude').fill('19');
          await zoneItems.nth(index).getByLabel('Radius (km)').fill('2');
        }
        await expect(
          page.getByText('Zone names must be unique.'),
        ).toHaveCount(0);
        await expect(
          page.getByText('Alert type names must be unique.'),
        ).toHaveCount(0);
        expect(await page.locator('.field-error').allTextContents()).toEqual(
          [],
        );
        await expect(saveButton).toBeEnabled();

        const failedSaveResponse = page.waitForResponse(
          (response) =>
            response.url().includes(SETTINGS_API_PATH) &&
            response.request().method() === 'PATCH',
        );
        await saveButton.click();
        expect((await failedSaveResponse).status()).toBe(500);
        await expect(
          page.getByRole('alert').getByText(
            'Global settings could not be saved. Please try again.',
          ),
        ).toBeVisible();

        rejectSave = false;
        const savedResponse = page.waitForResponse(
          (response) =>
            response.url().includes(SETTINGS_API_PATH) &&
            response.request().method() === 'PATCH',
        );
        await saveButton.click();
        expect((await savedResponse).status()).toBe(200);
        await expect(
          page.getByRole('status').getByText('Global settings saved.'),
        ).toBeVisible();

        await page.reload();
        await expect(
          page.getByRole('heading', { name: 'Global settings' }),
        ).toBeVisible();
        const reloadedZones = await page
          .locator(
            '.settings-list[formArrayName="zones"] fieldset.settings-item',
          )
          .evaluateAll((groups) =>
            groups.map(
              (group) =>
                (group.querySelector(
                  'input[formControlName="name"]',
                ) as HTMLInputElement).value,
            ),
          );
        expect(reloadedZones).toContain(zoneName);
        expect(reloadedZones).toContain(savedZoneName);
        const reloadedAlerts = await page
          .locator(
            '.settings-list[formArrayName="alertTypes"] fieldset.settings-item',
          )
          .evaluateAll((groups) =>
            groups.map((group) => ({
              name: (
                group.querySelector(
                  'input[formControlName="name"]',
                ) as HTMLInputElement
              ).value,
              severity: (
                group.querySelector(
                  'select[formControlName="severity"]',
                ) as HTMLSelectElement
              ).value,
              enabled: (
                group.querySelector(
                  'input[formControlName="enabled"]',
                ) as HTMLInputElement
              ).checked,
            })),
          );
        expect(reloadedAlerts).toContainEqual({
          name: savedAlertName,
          severity: 'CRITICAL',
          enabled: false,
        });
      },
      async (prisma) => {
        const settingsToRestore = originalSettings;
        if (!settingsToRestore) {
          await prisma.adminSettings.deleteMany({ where: { id: 1 } });
          return;
        }

        await prisma.$transaction(async (transaction) => {
          await transaction.adminSettings.upsert({
            where: { id: 1 },
            create: {
              id: 1,
              mapCenterLatitude: settingsToRestore.mapCenterLatitude,
              mapCenterLongitude: settingsToRestore.mapCenterLongitude,
              mapZoom: settingsToRestore.mapZoom,
            },
            update: {
              mapCenterLatitude: settingsToRestore.mapCenterLatitude,
              mapCenterLongitude: settingsToRestore.mapCenterLongitude,
              mapZoom: settingsToRestore.mapZoom,
            },
          });
          await transaction.mapZone.deleteMany({ where: { settingsId: 1 } });
          await transaction.alertType.deleteMany({
            where: { settingsId: 1 },
          });
          if (settingsToRestore.mapZones.length) {
            await transaction.mapZone.createMany({
              data: settingsToRestore.mapZones.map(
                ({ name, latitude, longitude, radiusKm }) => ({
                  name,
                  latitude,
                  longitude,
                  radiusKm,
                  settingsId: 1,
                }),
              ),
            });
          }
          if (settingsToRestore.alertTypes.length) {
            await transaction.alertType.createMany({
              data: settingsToRestore.alertTypes.map(
                ({ name, severity, enabled }) => ({
                  name,
                  severity,
                  enabled,
                  settingsId: 1,
                }),
              ),
            });
          }
        });
      },
    );
  });
});
