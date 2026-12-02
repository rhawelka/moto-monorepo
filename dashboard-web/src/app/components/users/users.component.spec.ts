import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth/auth.service';
import { UserRow, UsersService } from '../../services/users/users.service';
import { UsersComponent } from './users.component';

describe('UsersComponent', () => {
  const currentUser = signal({
    id: 'admin-1',
    email: 'admin@example.com',
    role: 'ADMIN' as 'ADMIN' | 'USER',
    permissions: [],
  });
  const users: UserRow[] = [
    {
      id: 'user-1',
      username: 'rider',
      email: 'rider@example.com',
      role: 'USER',
      status: 'ACTIVE',
      permissions: ['INCIDENTS_READ', 'INCIDENTS_UPDATE'],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  let fixture: ComponentFixture<UsersComponent>;
  let usersService: jest.Mocked<
    Pick<UsersService, 'list' | 'create' | 'update' | 'delete'>
  >;

  beforeEach(async () => {
    currentUser.set({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      permissions: [],
    });
    usersService = {
      list: jest.fn().mockReturnValue(of(users)),
      create: jest.fn().mockReturnValue(of(users[0])),
      update: jest.fn().mockReturnValue(of(users[0])),
      delete: jest.fn().mockReturnValue(of(void 0)),
    };

    await TestBed.configureTestingModule({
      imports: [
        UsersComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              users: {
                title: 'Users',
                subtitle: 'Manage users',
                createUser: 'Create user',
                loadError: 'Users could not be loaded.',
                username: 'Username',
                email: 'Email',
                role: 'Role',
                status: 'Status',
                permissions: 'Permissions',
                createdAt: 'Created',
                actions: 'Actions',
                role_USER: 'User',
                role_ADMIN: 'Admin',
                status_ACTIVE: 'Active',
                status_SUSPENDED: 'Suspended',
                permission_INCIDENTS_READ: 'View incidents',
                permission_INCIDENTS_UPDATE: 'Edit incidents',
                permission_USERS_MANAGE: 'Manage users',
                permission_SETTINGS_MANAGE: 'Manage settings',
                allPermissions: 'All permissions',
                noPermissions: 'None',
                noUsername: 'No username',
                currentUser: 'Current account',
                edit: 'Edit',
                delete: 'Delete',
                confirmDelete: 'Confirm deletion',
                cancel: 'Cancel',
                save: 'Save',
                saving: 'Saving',
                password: 'Password',
                newPasswordOptional: 'New password (optional)',
                usernameValidation: 'Invalid username',
                emailValidation: 'Invalid email',
                passwordValidation: 'Invalid password',
                adminHasAllPermissions: 'Admins have all permissions',
                saveError: 'Save failed',
                deleteError: 'Delete failed',
                empty: 'No users found.',
                loading: 'Loading users…',
              },
            },
          },
          translocoConfig: {
            availableLangs: ['en'],
            defaultLang: 'en',
          },
        }),
      ],
      providers: [
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: AuthService,
          useValue: {
            currentUser,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  });

  it('loads the complete user list', () => {
    expect(usersService.list).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.rowData()).toEqual(users);
    expect(fixture.componentInstance.loadFailed()).toBe(false);
  });

  it('creates a user with the selected role, status, and permissions', () => {
    fixture.nativeElement
      .querySelector('.users-page__header .primary-action')
      .click();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.form.setValue({
      username: 'new-rider',
      email: 'new@example.com',
      password: 'password123',
      role: 'USER',
      status: 'SUSPENDED',
      permissions: ['INCIDENTS_READ'],
    });
    fixture.nativeElement
      .querySelector('form.user-form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(usersService.create).toHaveBeenCalledWith({
      username: 'new-rider',
      email: 'new@example.com',
      password: 'password123',
      role: 'USER',
      status: 'SUSPENDED',
      permissions: ['INCIDENTS_READ'],
    });
    expect(component.formOpen()).toBe(false);
  });

  it('cancels creating a user without sending a request', () => {
    fixture.nativeElement
      .querySelector('.users-page__header .primary-action')
      .click();
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('form.user-form .secondary-action')
      .click();

    expect(fixture.componentInstance.formOpen()).toBe(false);
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('updates a user and omits an unchanged password', () => {
    const component = fixture.componentInstance;
    component.openEditForm(users[0]);
    component.form.controls.status.setValue('SUSPENDED');

    component.save();

    expect(usersService.update).toHaveBeenCalledWith('user-1', {
      username: 'rider',
      email: 'rider@example.com',
      role: 'USER',
      status: 'SUSPENDED',
      permissions: ['INCIDENTS_READ', 'INCIDENTS_UPDATE'],
    });
  });

  it('updates permissions selected in the edit form', () => {
    const userRow = fixture.nativeElement.querySelector('tbody tr');
    userRow.querySelector('.users-table__actions .secondary-action').click();
    fixture.detectChanges();

    const editPermission = Array.from(
      fixture.nativeElement.querySelectorAll(
        'fieldset.permissions input[type="checkbox"]',
      ),
    ).find((input) =>
      (input as HTMLInputElement)
        .closest('label')
        ?.textContent?.includes('Edit incidents'),
    ) as HTMLInputElement;
    editPermission.click();
    fixture.nativeElement
      .querySelector('form.user-form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(usersService.update).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ permissions: ['INCIDENTS_READ'] }),
    );
  });

  it('cancels a pending deletion without deleting the user', () => {
    const userRow = fixture.nativeElement.querySelector('tbody tr');
    userRow.querySelector('.users-table__actions .danger-action').click();
    fixture.detectChanges();

    const secondaryActions = fixture.nativeElement.querySelectorAll(
      'tbody tr .users-table__actions .secondary-action',
    );
    secondaryActions[secondaryActions.length - 1].click();

    expect(fixture.componentInstance.confirmingDeleteId()).toBeNull();
    expect(usersService.delete).not.toHaveBeenCalled();
  });

  it('deletes a user only after the confirmation button is selected', () => {
    const userRow = fixture.nativeElement.querySelector('tbody tr');
    userRow.querySelector('.users-table__actions .danger-action').click();
    fixture.detectChanges();
    expect(usersService.delete).not.toHaveBeenCalled();

    fixture.nativeElement
      .querySelector('tbody tr .users-table__actions .danger-action')
      .click();

    expect(usersService.delete).toHaveBeenCalledWith('user-1');
  });

  it('restricts non-admin users from managing admins, themselves, and privileged permissions', () => {
    const self: UserRow = {
      ...users[0],
      id: 'user-1',
    };
    const admin: UserRow = {
      ...users[0],
      id: 'admin-2',
      email: 'another-admin@example.com',
      role: 'ADMIN',
    };
    usersService.list.mockReturnValue(of([self, admin]));
    currentUser.set({
      id: 'user-1',
      email: 'rider@example.com',
      role: 'USER',
      permissions: [],
    });

    fixture.destroy();
    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();

    const rows = Array.from(
      fixture.nativeElement.querySelectorAll('tbody tr'),
    ) as HTMLTableRowElement[];
    expect(rows[0].querySelector('.users-table__actions')).toBeNull();
    expect(rows[0].textContent).toContain('Current account');
    expect(rows[1].querySelector('.users-table__actions')).toBeNull();

    fixture.nativeElement
      .querySelector('.users-page__header .primary-action')
      .click();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form.user-form');
    expect(
      form.querySelector('select[formControlName="role"] option[value="ADMIN"]')
        .disabled,
    ).toBe(true);
    const restrictedPermissions = Array.from(
      form.querySelectorAll('fieldset.permissions input[type="checkbox"]'),
    ).filter((input) =>
      ['Manage users', 'Manage settings'].includes(
        (input as HTMLInputElement).closest('label')?.textContent?.trim() ?? '',
      ),
    ) as HTMLInputElement[];
    expect(restrictedPermissions).toHaveLength(2);
    expect(restrictedPermissions.every((input) => input.disabled)).toBe(true);

    fixture.componentInstance.requestDelete(self);
    fixture.componentInstance.requestDelete(admin);
    expect(fixture.componentInstance.confirmingDeleteId()).toBeNull();
    expect(usersService.delete).not.toHaveBeenCalled();
  });

  it('displays an alert when loading users fails', async () => {
    fixture.destroy();
    usersService.list.mockReturnValue(
      throwError(() => new Error('API unavailable')),
    );

    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loadFailed()).toBe(true);
    expect(
      fixture.nativeElement.querySelector('[role="alert"]')?.textContent,
    ).toContain('Users could not be loaded.');
  });
});
