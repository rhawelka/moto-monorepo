import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';
import { getAdminSettingsLocators } from './locators/admin-settings';
import { getAuthenticationLocators } from './locators/authentication';
import { getUsersLocators } from './locators/users';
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
  const locators = getAuthenticationLocators(page);
  await locators.profileButton.click();
  await locators.logoutMenuItem.click();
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
    const users = getUsersLocators(page);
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
        await expect(users.heading).toBeVisible();

        await users.createButton.click();
        await users.form.username.fill(username);
        await users.form.email.fill(email);
        await users.form.password.fill(password);
        await users.form.permission('Manage users').check();

        const createResponse = waitForUserResponse(page, 'POST');
        await users.form.saveButton.click();
        const createdResponse = await createResponse;
        expect(createdResponse.status()).toBe(201);
        const createdUser = (await createdResponse.json()) as { id: string };
        let userRow = users.row(email);
        await expect(userRow).toBeVisible();
        await expect
          .poll(async () => {
            const user = await prisma.user.findUnique({ where: { email } });
            return user && { username: user.username, role: user.role };
          })
          .toEqual({ username, role: 'USER' });

        await users.editButton(email).click();
        await users.form.username.fill(editedUsername);
        await users.form.permission('Edit incidents').uncheck();
        await users.form.permission('Create incidents').check();

        const updateResponse = waitForUserResponse(
          page,
          'PATCH',
          createdUser.id,
        );
        await users.form.saveButton.click();
        expect((await updateResponse).status()).toBe(200);
        userRow = users.row(email);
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

        userRow = users.row(email);
        await expect(users.currentAccount(email)).toBeVisible();
        await expect(users.rowActions(email)).toHaveCount(0);
        await expect(users.rowActions('admin@test.pl')).toHaveCount(0);

        await users.createButton.click();
        await expect(users.form.adminRoleOption).toHaveAttribute(
          'disabled',
          '',
        );
        await expect(users.form.permission('Manage users')).toBeDisabled();
        await expect(
          users.form.permission('Manage global settings'),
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
        await expect(users.heading).toBeVisible();
        await logout(page);
        await login(page, 'admin@test.pl', 'admin');
        await page.goto(USERS_PATH);
        userRow = users.row(email);
        await users.deleteButton(email).click();
        await expect(users.confirmDeleteButton(email)).toBeVisible();
        await users.cancelDeleteButton(email).click();
        await expect(userRow).toBeVisible();
        await expect(users.confirmDeleteButton(email)).toHaveCount(0);
        await expect(
          prisma.user.findUnique({ where: { email } }),
        ).resolves.not.toBeNull();

        await users.deleteButton(email).click();
        const deleteResponse = waitForUserResponse(
          page,
          'DELETE',
          createdUser.id,
        );
        await users.confirmDeleteButton(email).click();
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
    const settings = getAdminSettingsLocators(page);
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
        await expect(settings.heading).toBeVisible();

        const existingZoneCount = await settings.zones.count();
        await settings.addZoneButton.click();
        await settings.addZoneButton.click();
        await expect(settings.zones).toHaveCount(existingZoneCount + 2);
        const zoneCount = await settings.zones.count();
        await settings
          .zone(zoneCount - 2)
          .getByLabel('Name')
          .fill(zoneName);
        await settings
          .zone(zoneCount - 1)
          .getByLabel('Name')
          .fill(zoneName.toUpperCase());
        const existingAlertCount = await settings.alertTypes.count();
        await settings.addAlertTypeButton.click();
        await settings.addAlertTypeButton.click();
        await expect(settings.alertTypes).toHaveCount(existingAlertCount + 2);
        const alertCount = await settings.alertTypes.count();
        await settings
          .alertType(alertCount - 2)
          .getByLabel('Name')
          .fill(alertName);
        await settings
          .alertType(alertCount - 1)
          .getByLabel('Name')
          .fill(alertName.toUpperCase());

        await expect(settings.duplicateZoneNames).toBeVisible();
        await expect(settings.duplicateAlertNames).toBeVisible();
        await expect(settings.saveButton).toBeDisabled();

        await settings
          .zone(zoneCount - 1)
          .getByLabel('Name')
          .fill(savedZoneName);
        await settings
          .alertType(alertCount - 1)
          .getByLabel('Name')
          .fill(savedAlertName);
        await settings
          .alertType(alertCount - 1)
          .getByLabel('Severity')
          .selectOption('CRITICAL');
        await settings
          .alertType(alertCount - 1)
          .getByLabel('Enabled')
          .uncheck();
        await settings.mapCenter.latitude.fill('50');
        await settings.mapCenter.longitude.fill('19');
        await settings.mapCenter.zoom.fill('11');
        for (const index of [zoneCount - 2, zoneCount - 1]) {
          await settings.zone(index).getByLabel('Latitude').fill('50');
          await settings.zone(index).getByLabel('Longitude').fill('19');
          await settings.zone(index).getByLabel('Radius (km)').fill('2');
        }
        await expect(settings.duplicateZoneNames).toHaveCount(0);
        await expect(settings.duplicateAlertNames).toHaveCount(0);
        expect(await settings.fieldErrors.allTextContents()).toEqual([]);
        await expect(settings.saveButton).toBeEnabled();

        const failedSaveResponse = page.waitForResponse(
          (response) =>
            response.url().includes(SETTINGS_API_PATH) &&
            response.request().method() === 'PATCH',
        );
        await settings.saveButton.click();
        expect((await failedSaveResponse).status()).toBe(500);
        await expect(settings.saveError).toBeVisible();

        rejectSave = false;
        const savedResponse = page.waitForResponse(
          (response) =>
            response.url().includes(SETTINGS_API_PATH) &&
            response.request().method() === 'PATCH',
        );
        await settings.saveButton.click();
        expect((await savedResponse).status()).toBe(200);
        await expect(settings.savedMessage).toBeVisible();

        await page.reload();
        await expect(settings.heading).toBeVisible();
        const reloadedZones = await settings.zones.evaluateAll((groups) =>
          groups.map(
            (group) =>
              (group.querySelector(
                'input[formControlName="name"]',
              ) as HTMLInputElement).value,
          ),
        );
        expect(reloadedZones).toContain(zoneName);
        expect(reloadedZones).toContain(savedZoneName);
        const reloadedAlerts = await settings.alertTypes.evaluateAll(
          (groups) =>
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
