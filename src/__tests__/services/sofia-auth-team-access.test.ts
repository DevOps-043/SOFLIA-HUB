import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '../contexts/auth-lifecycle.fixture';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  readMemberships: vi.fn(),
  readTeams: vi.fn(),
}));

vi.mock('../../lib/sofia-client', () => ({
  isSofiaConfigured: () => true,
  sofiaSupa: {
    from: mocks.from,
    rpc: mocks.rpc,
    auth: { signInWithPassword: mocks.signIn, signOut: mocks.signOut },
  },
}));

import { sofiaAuth } from '../../services/sofia-auth';

const authSession = session('usuario-ficticio');
const organization = { id: 'org-ficticia', name: 'Organización ficticia' };
const team = { id: 'equipo-ficticio', organization_id: organization.id, name: 'Equipo ficticio', is_active: true };
const membership = {
  id: 'membresia-ficticia',
  organization_id: organization.id,
  user_id: authSession.user.id,
  status: 'active',
  team_id: team.id,
  organizations: organization,
};

function signIn() {
  return sofiaAuth.signInWithSofia('usuario-ficticio', 'clave-ficticia');
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockImplementation((method: string) => {
    if (method === 'resolve_desktop_login_email') return { data: authSession.user.email, error: null };
    if (method === 'get_desktop_user_profile') {
      return { data: { id: authSession.user.id, username: 'usuario-ficticio', email: authSession.user.email }, error: null };
    }
    throw new Error(`RPC inesperado: ${method}`);
  });
  mocks.from.mockImplementation((table: string) => {
    if (table === 'organization_users') return { select: () => ({ eq: mocks.readMemberships }) };
    if (table === 'organization_teams') return { select: () => ({ in: () => ({ eq: mocks.readTeams }) }) };
    throw new Error(`Tabla inesperada: ${table}`);
  });
  mocks.signIn.mockResolvedValue({ data: { user: authSession.user, session: authSession }, error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.readMemberships.mockResolvedValue({ data: [membership], error: null });
  mocks.readTeams.mockResolvedValue({ data: [team], error: null });
});

afterEach(() => sofiaAuth.clearLocalProfile());

describe('Acceso a SOFIA con detalles de equipo opcionales', () => {
  it.each(['contraseña', 'SSO'])('conserva el acceso por %s cuando SOFIA deniega la lectura de equipos', async (method) => {
    mocks.readTeams.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied for table organization_teams' },
    });

    const result = method === 'SSO' ? await sofiaAuth.completeSofiaSsoSession(authSession) : await signIn();

    expect(result).toMatchObject({ success: true, session: authSession, sofiaProfile: { organizations: [organization], teams: [] } });
    expect(sofiaAuth.getSofiaContext()).toMatchObject({ currentOrganization: organization, currentTeam: null });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it('tolera un fallo de red al consultar equipos', async () => {
    mocks.readTeams.mockRejectedValue(new Error('Fallo de transporte simulado'));

    await expect(signIn()).resolves.toMatchObject({ success: true, sofiaProfile: { teams: [] } });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it('conserva los datos del equipo cuando SOFIA los devuelve', async () => {
    await expect(signIn()).resolves.toMatchObject({ success: true, sofiaProfile: { teams: [team] } });
    expect(sofiaAuth.getSofiaContext()?.currentTeam).toEqual(team);
  });

  it('omite la consulta si la membresía activa carece de equipo', async () => {
    mocks.readMemberships.mockResolvedValue({ data: [{ ...membership, team_id: null }], error: null });

    await expect(signIn()).resolves.toMatchObject({ success: true, sofiaProfile: { teams: [] } });
    expect(mocks.from).not.toHaveBeenCalledWith('organization_teams');
  });

  it('sigue denegando el acceso con una membresía suspendida', async () => {
    mocks.readMemberships.mockResolvedValue({ data: [{ ...membership, status: 'suspended' }], error: null });

    await expect(signIn()).resolves.toMatchObject({ success: false, error: expect.stringContaining('suspendida') });
    expect(mocks.from).not.toHaveBeenCalledWith('organization_teams');
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });

  it('sigue denegando el acceso cuando no puede verificar las membresías', async () => {
    mocks.readMemberships.mockResolvedValue({ data: null, error: { code: '42501', message: 'Permiso denegado simulado' } });

    await expect(signIn()).resolves.toMatchObject({ success: false, session: null });
    expect(mocks.from).not.toHaveBeenCalledWith('organization_teams');
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});
