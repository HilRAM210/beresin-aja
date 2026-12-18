/**
 * Error domain yang bisa diterjemahkan ke pesan UI (bukan error mentah 500).
 * Dipakai oleh semua service layer; ditangkap di action/load untuk jadi `fail()`/error page.
 */
export class DomainError extends Error {
	readonly code: string;
	readonly status: number;

	constructor(code: string, message: string, status = 400) {
		super(message);
		this.name = 'DomainError';
		this.code = code;
		this.status = status;
	}
}

export function isDomainError(err: unknown): err is DomainError {
	return err instanceof DomainError;
}
