import type { Locator, Page } from '@playwright/test';

export function getAdminSettingsLocators(page: Page) {
  const zoneItems = page.locator(
    '.settings-list[formArrayName="zones"] fieldset.settings-item',
  );
  const alertTypeItems = page.locator(
    '.settings-list[formArrayName="alertTypes"] fieldset.settings-item',
  );

  return {
    heading: page.getByRole('heading', { name: 'Global settings' }),
    addZoneButton: page.getByRole('button', { name: 'Add zone' }),
    addAlertTypeButton: page.getByRole('button', { name: 'Add alert type' }),
    zone: (index: number): Locator => zoneItems.nth(index),
    zones: zoneItems,
    alertType: (index: number): Locator => alertTypeItems.nth(index),
    alertTypes: alertTypeItems,
    mapCenter: {
      latitude: page.getByLabel('Latitude').first(),
      longitude: page.getByLabel('Longitude').first(),
      zoom: page.getByLabel('Zoom level'),
    },
    saveButton: page.getByRole('button', { name: 'Save settings' }),
    duplicateZoneNames: page.getByText('Zone names must be unique.'),
    duplicateAlertNames: page.getByText('Alert type names must be unique.'),
    fieldErrors: page.locator('.field-error'),
    saveError: page
      .getByRole('alert')
      .getByText('Global settings could not be saved. Please try again.'),
    savedMessage: page
      .getByRole('status')
      .getByText('Global settings saved.'),
  };
}
