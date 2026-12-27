import { distanceMeters } from '../geo/distance';

export interface RecurrencePoint {
	id: number;
	placeLabel: string | null;
	lat: number;
	lng: number;
	createdAt: Date;
	relatedReportId: number | null;
}

export interface HotspotCluster {
	lat: number;
	lng: number;
	placeLabel: string | null;
	total: number;
	firstSeen: Date;
	lastSeen: Date;
	/** ID laporan recurrence yang masuk cluster. */
	reportIds: number[];
	/** ID laporan utama/terkait (unik) yang ditunjuk laporan recurrence di cluster. */
	relatedReportIds: number[];
}

interface WorkingCluster {
	anchor: { lat: number; lng: number };
	points: RecurrencePoint[];
}

function mostFrequentLabel(points: RecurrencePoint[]): string | null {
	const counts = new Map<string, { count: number; firstAt: number }>();
	for (const p of points) {
		const label = p.placeLabel?.trim();
		if (!label) continue;
		const entry = counts.get(label);
		if (entry) entry.count++;
		else counts.set(label, { count: 1, firstAt: p.createdAt.getTime() });
	}
	let best: string | null = null;
	let bestCount = 0;
	let bestFirst = Infinity;
	for (const [label, info] of counts) {
		if (info.count > bestCount || (info.count === bestCount && info.firstAt < bestFirst)) {
			best = label;
			bestCount = info.count;
			bestFirst = info.firstAt;
		}
	}
	return best;
}

/**
 * Kelompokkan laporan recurrence yang berdekatan (≤ `radiusM`) menjadi titik hotspot.
 *
 * Pendekatan greedy dengan anchor = titik pertama tiap cluster (stabil, tidak "drift"),
 * lalu titik berikutnya masuk ke anchor terdekat yang masih dalam radius. Klasifikasi
 * tidak bergantung pada `related_report_id`, sehingga rantai recurrence A→B→C→D di titik
 * yang sama tetap terhitung satu hotspot.
 */
export function clusterRecurrenceHotspots(
	points: RecurrencePoint[],
	opts: { radiusM: number; threshold: number }
): HotspotCluster[] {
	const sorted = [...points].sort(
		(a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id
	);
	const clusters: WorkingCluster[] = [];

	for (const point of sorted) {
		let target: WorkingCluster | null = null;
		let targetDist = Infinity;
		for (const cluster of clusters) {
			const d = distanceMeters(point, cluster.anchor);
			if (d <= opts.radiusM && d < targetDist) {
				target = cluster;
				targetDist = d;
			}
		}
		if (target) {
			target.points.push(point);
		} else {
			clusters.push({ anchor: { lat: point.lat, lng: point.lng }, points: [point] });
		}
	}

	return clusters
		.filter((c) => c.points.length >= opts.threshold)
		.map((cluster) => {
			const pts = cluster.points;
			const lat = pts.reduce((sum, p) => sum + p.lat, 0) / pts.length;
			const lng = pts.reduce((sum, p) => sum + p.lng, 0) / pts.length;
			const times = pts.map((p) => p.createdAt.getTime());
			const relatedReportIds = Array.from(
				new Set(
					pts
						.map((p) => p.relatedReportId)
						.filter((id): id is number => typeof id === 'number')
				)
			).sort((a, b) => a - b);

			return {
				lat,
				lng,
				placeLabel: mostFrequentLabel(pts),
				total: pts.length,
				firstSeen: new Date(Math.min(...times)),
				lastSeen: new Date(Math.max(...times)),
				reportIds: pts.map((p) => p.id),
				relatedReportIds
			};
		})
		.sort((a, b) => b.total - a.total || b.lastSeen.getTime() - a.lastSeen.getTime());
}
