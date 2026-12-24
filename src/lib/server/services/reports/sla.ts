import type { ReportStatus } from './state';

const HOUR_MS = 60 * 60 * 1000;

/** Batas SLA triage: created_at + sla_triage_hours. */
export function computeSlaDeadline(createdAt: Date, slaTriageHours: number): Date {
	return new Date(createdAt.getTime() + slaTriageHours * HOUR_MS);
}

/**
 * True bila laporan masih `reported` dan melewati batas SLA triage.
 * Pakai `slaDeadline` bila tersimpan; fallback hitung dari `createdAt + slaTriageHours`.
 */
export function isSlaOverdue(
	report: { status: ReportStatus; slaDeadline: Date | null; createdAt: Date },
	now: Date = new Date(),
	slaTriageHours = 12
): boolean {
	if (report.status !== 'reported') return false;
	const deadline = report.slaDeadline ?? computeSlaDeadline(report.createdAt, slaTriageHours);
	return deadline.getTime() < now.getTime();
}

/** Sisa waktu (ms) menuju `target`; negatif bila sudah lewat. */
export function remainingMs(target: Date, now: Date = new Date()): number {
	return target.getTime() - now.getTime();
}

/** Berapa jam sejak `from` (bisa pecahan). */
export function hoursSince(from: Date, now: Date = new Date()): number {
	return (now.getTime() - from.getTime()) / HOUR_MS;
}
