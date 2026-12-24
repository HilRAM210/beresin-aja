import { describe, expect, it } from 'vitest';
import { resolvePostLoginTarget, sanitizeInternalPath } from './redirect';

describe('sanitizeInternalPath', () => {
	it('menerima path internal', () => {
		expect(sanitizeInternalPath('/laporan?x=1')).toBe('/laporan?x=1');
		expect(sanitizeInternalPath('/')).toBe('/');
	});

	it('menolak URL eksternal / protocol-relative / backslash', () => {
		expect(sanitizeInternalPath('https://evil.com')).toBeNull();
		expect(sanitizeInternalPath('//evil.com')).toBeNull();
		expect(sanitizeInternalPath('/\\evil.com')).toBeNull();
	});

	it('menolak halaman auth agar tidak loop', () => {
		expect(sanitizeInternalPath('/login')).toBeNull();
		expect(sanitizeInternalPath('/login?redirectTo=/')).toBeNull();
		expect(sanitizeInternalPath('/register')).toBeNull();
		expect(sanitizeInternalPath('/logout')).toBeNull();
		expect(sanitizeInternalPath('/auth/google')).toBeNull();
	});
});

describe('resolvePostLoginTarget', () => {
	it('petugas dengan redirectTo=/ (dari guard saat belum login) → /petugas', () => {
		expect(resolvePostLoginTarget('petugas', '/')).toBe('/petugas');
		expect(resolvePostLoginTarget('petugas', null)).toBe('/petugas');
	});

	it('admin dengan redirectTo=/ → /admin', () => {
		expect(resolvePostLoginTarget('admin', '/')).toBe('/admin');
		expect(resolvePostLoginTarget('admin', undefined)).toBe('/admin');
	});

	it('petugas tidak boleh diarahkan ke /admin', () => {
		expect(resolvePostLoginTarget('petugas', '/admin/laporan')).toBe('/petugas');
	});

	it('admin boleh ke /admin... dan /petugas...', () => {
		expect(resolvePostLoginTarget('admin', '/admin/laporan?id=3')).toBe('/admin/laporan?id=3');
		expect(resolvePostLoginTarget('admin', '/petugas/triage')).toBe('/petugas/triage');
	});

	it('petugas boleh ke /petugas... dengan query', () => {
		expect(resolvePostLoginTarget('petugas', '/petugas/triage?id=2')).toBe('/petugas/triage?id=2');
	});

	it('user: redirectTo normal dipertahankan, area admin/petugas jatuh ke /', () => {
		expect(resolvePostLoginTarget('user', '/laporan?x=1')).toBe('/laporan?x=1');
		expect(resolvePostLoginTarget('user', '/')).toBe('/');
		expect(resolvePostLoginTarget('user', '/admin')).toBe('/');
		expect(resolvePostLoginTarget('user', '/petugas/tugas')).toBe('/');
	});

	it('target eksternal / halaman auth diabaikan → home sesuai role', () => {
		expect(resolvePostLoginTarget('petugas', '//evil.com')).toBe('/petugas');
		expect(resolvePostLoginTarget('admin', 'https://evil.com')).toBe('/admin');
		expect(resolvePostLoginTarget('user', '/login')).toBe('/');
	});
});
