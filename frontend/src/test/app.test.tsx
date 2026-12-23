import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EquipmentDrawer } from '../components/EquipmentDrawer';
import { EquipmentTable } from '../components/EquipmentTable';
import { SummaryStrip } from '../components/SummaryStrip';
import { ToastProvider } from '../hooks/useToast';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import type { Equipment } from '../types/equipment';

vi.mock('../api/auth', () => ({
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  getCurrentUser: vi.fn(),
  logoutRequest: vi.fn(),
}));

import { AuthProvider } from '../hooks/useAuth';

const sampleEquipment: Equipment[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    equipmentCode: 'ROV-001',
    name: 'Inspection ROV',
    type: 'Underwater Vehicle',
    status: 'IN_USE',
    updatedById: 'u1',
    updatedBy: { id: 'u1', name: 'Sarah Klein' },
    createdAt: '2026-12-23T10:00:00.000Z',
    updatedAt: '2026-12-23T10:05:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    equipmentCode: 'CAM-002',
    name: 'Underwater Camera',
    type: 'Camera',
    status: 'AVAILABLE',
    updatedById: 'u2',
    updatedBy: { id: 'u2', name: 'Marcus Chen' },
    createdAt: '2026-12-23T10:00:00.000Z',
    updatedAt: '2026-12-23T10:02:00.000Z',
  },
];

describe('AquaOps LoginPage & RegisterPage', () => {
  it('validates empty email and password fields on login', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Email address is required.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
  });

  it('rejects malformed email addresses and toggles password visibility', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/^password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('validates password mismatch on register page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <RegisterPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/full name/i), 'Alex Rivera');
    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@aquaops.local',
    );
    await user.type(screen.getByLabelText(/^password/i), 'password123');
    await user.type(screen.getByLabelText(/confirm password/i), 'mismatch999');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('Passwords do not match.'),
    ).toBeInTheDocument();
  });
});

describe('AquaOps EquipmentTable & SummaryStrip', () => {
  it('renders delete buttons for admins and dispatches actions', async () => {
    const user = userEvent.setup();
    const onStatusChange = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <EquipmentTable
        items={sampleEquipment}
        highlightedIds={{}}
        updatingStatusIds={new Set()}
        nowMs={Date.parse('2026-12-23T10:07:00.000Z')}
        canDelete
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByText('ROV-001')).toBeInTheDocument();
    expect(screen.getByText('Inspection ROV')).toBeInTheDocument();
    expect(screen.getByText('CAM-002')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Change status for Inspection ROV'),
      'MAINTENANCE',
    );
    expect(onStatusChange).toHaveBeenCalledWith(
      sampleEquipment[0],
      'MAINTENANCE',
    );

    await user.click(
      screen.getByRole('button', { name: 'Edit Inspection ROV' }),
    );
    expect(onEdit).toHaveBeenCalledWith(sampleEquipment[0]);

    await user.click(
      screen.getByRole('button', { name: 'Delete Underwater Camera' }),
    );
    expect(onDelete).toHaveBeenCalledWith(sampleEquipment[1]);
  });

  it('hides delete buttons for non-admin operators', () => {
    render(
      <EquipmentTable
        items={sampleEquipment}
        highlightedIds={{}}
        updatingStatusIds={new Set()}
        nowMs={Date.parse('2026-12-23T10:07:00.000Z')}
        canDelete={false}
        onStatusChange={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Edit Inspection ROV' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete Inspection ROV' }),
    ).not.toBeInTheDocument();
  });

  it('triggers status filter callbacks from summary strip counts', async () => {
    const user = userEvent.setup();
    const onSelectStatus = vi.fn();
    render(
      <SummaryStrip
        summary={{ total: 10, available: 5, inUse: 3, maintenance: 2 }}
        activeStatus="ALL"
        onSelectStatus={onSelectStatus}
      />,
    );

    await user.click(screen.getByRole('button', { name: /available/i }));
    expect(onSelectStatus).toHaveBeenCalledWith('AVAILABLE');
  });
});

describe('AquaOps EquipmentDrawer', () => {
  it('validates whitespace-only equipment name and submits valid data', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EquipmentDrawer
        isOpen
        mode="create"
        equipment={null}
        availableTypes={['Sonar', 'Camera']}
        remoteUpdateNotice={null}
        serverError={null}
        onClose={onClose}
        onCreate={onCreate}
        onUpdate={onUpdate}
      />,
    );

    await user.type(screen.getByLabelText(/equipment name/i), '   ');
    await user.click(screen.getByRole('button', { name: 'Save Equipment' }));

    expect(
      await screen.findByText('Equipment name is required before saving.'),
    ).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    const nameInput = screen.getByLabelText(/equipment name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Multibeam Echo Sounder');
    await user.selectOptions(screen.getByLabelText(/equipment type/i), 'Sonar');
    await user.click(screen.getByRole('button', { name: 'Save Equipment' }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        name: 'Multibeam Echo Sounder',
        type: 'Sonar',
        status: 'AVAILABLE',
      });
    });
  });
});
