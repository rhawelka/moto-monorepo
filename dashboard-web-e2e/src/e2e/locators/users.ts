import type { Locator, Page } from '@playwright/test';

export function getUsersLocators(page: Page) {
  const form = page.locator('form.user-form');
  const userRow = (email: string): Locator =>
    page.getByRole('row').filter({ hasText: email });

  return {
    heading: page.getByRole('heading', { name: 'Users', exact: true }),
    createButton: page.getByRole('button', { name: 'Create user' }),
    form: {
      username: form.getByLabel('Username'),
      email: form.getByLabel('Email'),
      password: form.getByLabel('Temporary password'),
      permission: (name: string) => form.getByLabel(name, { exact: true }),
      adminRoleOption: form.locator(
        'select[formControlName="role"] option[value="ADMIN"]',
      ),
      saveButton: form.getByRole('button', { name: 'Save user' }),
    },
    row: userRow,
    editButton: (email: string) =>
      userRow(email).getByRole('button', { name: 'Edit' }),
    deleteButton: (email: string) =>
      userRow(email).getByRole('button', { name: 'Delete' }),
    confirmDeleteButton: (email: string) =>
      userRow(email).getByRole('button', { name: 'Confirm delete' }),
    cancelDeleteButton: (email: string) =>
      userRow(email).getByRole('button', { name: 'Cancel' }),
    currentAccount: (email: string) =>
      userRow(email).getByText('Current account'),
    rowActions: (email: string) =>
      userRow(email).locator('.users-table__actions'),
  };
}
