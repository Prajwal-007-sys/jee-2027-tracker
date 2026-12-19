import type {
	ChapterRow,
	SubtopicRow,
	TestAnalyticsRow,
	TestChapterResultRow,
	TestPlanRow,
	TestRow,
	TopicRow
} from '#lib/db.types.js';
import type { Priority, SubjectSlug } from '#lib/constants.js';
import { INSIGHT_THRESHOLDS, PLAN_METRICS, SUBJECT_TEST_FIELDS } from './test-constants.ts';

export type PlanActualRow = {
	key: string;
	label: string;
	target: number;
	actual: number;
	diff: number;
	percent: number | null;
	status: string;
	met: boolean;
	direction: 'higher' | 'lower';
};

export type SubjectMetrics = {
	subject: SubjectSlug;
	attempted: number;
	correct: number;
	errors: number;
	notAttempted: number;
	accuracy: number | null;
	attemptRate: number | null;
	minutesPerAttempt: number | null;
};

export type MetricDelta = {
	value: number;
	improved: boolean;
	unit: string;
};

export type TestComparison = {
	score: MetricDelta | null;
	attempts: MetricDelta | null;
	subjects: Record<SubjectSlug, {
		accuracy: MetricDelta | null;
		minutesPerAttempt: MetricDelta | null;
		errors: MetricDelta | null;
	}>;
};

export type ChapterInsight = {
	key: string;
	name: string;
	subject: SubjectSlug;
	errors: number;
	notAttempted: number;
	correct: number;
	attempted: number;
	recorded: number;
	errorRate: number;
	avoidedShare: number;
};

export type ConsistencyWarning = { key: string; message: string };

export type TestInsight = {
	subjects: Record<SubjectSlug, SubjectMetrics>;
	scorePerAttempt: number | null;
	weakest: ChapterInsight[];
	recurringWeak: ChapterInsight[];
	avoided: ChapterInsight[];
	mostImproved: ChapterInsight[];
	reviseFirst: ChapterInsight[];
	plannedMath: { accuracy: number | null; attempted: number; correct: number; chaptersWithoutQuestions: ChapterInsight[] };
	unplannedMath: { accuracy: number | null; attempted: number; correct: number };
	warnings: ConsistencyWarning[];
	takeaways: string[];
	planActual: PlanActualRow[];
	targetsMet: { met: number; total: number };
	comparisonPrevious: TestComparison | null;
	comparisonAverage: TestComparison | null;
};

export type InsightsData = {
	tests: TestRow[];
	plans: TestPlanRow[];
	analytics: TestAnalyticsRow[];
	results: TestChapterResultRow[];
	chapters: ChapterRow[];
	topics: TopicRow[];
	subtopics: SubtopicRow[];
};

const SUBJECTS: SubjectSlug[] = ['chem', 'phy', 'math'];

function percentage(numerator: number, denominator: number): number | null {
	return denominator ? (numerator / denominator) * 100 : null;
}

function lookup<T extends { test_id: string }>(rows: T[], testId: string): T | undefined {
	return rows.find((row) => row.test_id === testId);
}

export function planVsActual(
	test: TestRow,
	plan: TestPlanRow | undefined,
	analytics: TestAnalyticsRow | undefined
): { rows: PlanActualRow[]; met: number; total: number } {
	if (!plan || !analytics) return { rows: [], met: 0, total: 0 };
	const rows: PlanActualRow[] = [];
	for (const metric of PLAN_METRICS) {
		const target = plan[metric.target];
		if (target === null) continue;
		const actual = metric.actual === 'num_questions' ? test.num_questions : analytics[metric.actual];
		const diff = actual - target;
		const metTarget = metric.direction === 'higher' ? actual >= target : actual <= target;
		const percent = target === 0 ? (actual === 0 ? 100 : null) : (actual / target) * 100;
		let status: string;
		if (metric.direction === 'higher') {
			status = actual < target
				? `Short by ${Math.abs(diff)}${metric.unit}`
				: `Met, +${diff}${metric.unit}`;
		} else {
			status = actual > target
				? `Over by ${Math.abs(diff)}${metric.unit}`
				: `Within target, -${Math.abs(diff)}${metric.unit}`;
		}
		rows.push({ key: metric.key, label: metric.label, target, actual, diff, percent, status, met: metTarget, direction: metric.direction });
	}
	return { rows, met: rows.filter((row) => row.met).length, total: rows.length };
}

function chapterResultsForTest(data: InsightsData, testId: string): ChapterInsight[] {
	const byKey = new Map(data.chapters.map((chapter) => [chapter.key, chapter]));
	return data.results
		.filter((row) => row.test_id === testId)
		.map((row) => {
			const attempted = row.correct + row.errors;
			const recorded = attempted + row.not_attempted;
			return {
				key: row.chapter_key,
				name: byKey.get(row.chapter_key)?.name ?? 'Removed chapter',
				subject: row.subject,
				errors: row.errors,
				notAttempted: row.not_attempted,
				correct: row.correct,
				attempted,
				recorded,
				errorRate: attempted ? row.errors / attempted : 0,
				avoidedShare: recorded ? row.not_attempted / recorded : 0
			};
		});
}

function subjectMetrics(data: InsightsData, testId: string, analytics: TestAnalyticsRow | undefined) {
	const result: Record<SubjectSlug, SubjectMetrics> = {} as Record<SubjectSlug, SubjectMetrics>;
	for (const subject of SUBJECTS) {
		const rows = data.results.filter((row) => row.test_id === testId && row.subject === subject);
		const correct = rows.reduce((sum, row) => sum + row.correct, 0);
		const errors = rows.reduce((sum, row) => sum + row.errors, 0);
		const notAttempted = rows.reduce((sum, row) => sum + row.not_attempted, 0);
		const attempted = correct + errors;
		const field = SUBJECT_TEST_FIELDS[subject];
		const time = analytics?.[field.time];
		result[subject] = {
			subject,
			attempted,
			correct,
			errors,
			notAttempted,
			accuracy: percentage(correct, attempted),
			attemptRate: percentage(attempted, attempted + notAttempted),
			minutesPerAttempt: time === undefined || !attempted ? null : time / attempted
		};
	}
	return result;
}

function testSort(data: InsightsData) {
	return [...data.tests].sort(
		(a, b) => a.test_date.localeCompare(b.test_date) || a.created_at.localeCompare(b.created_at)
	);
}

function average(items: number[]): number | null {
	return items.length ? items.reduce((sum, item) => sum + item, 0) / items.length : null;
}

function compareMetric(current: number | null, base: number | null, higherIsBetter: boolean): MetricDelta | null {
	if (current === null || base === null) return null;
	const value = current - base;
	return { value, improved: higherIsBetter ? value >= 0 : value <= 0, unit: '' };
}

function comparison(data: InsightsData, currentTest: TestRow, earlier: TestRow[]): TestComparison | null {
	if (!earlier.length) return null;
	const currentAnalytics = lookup(data.analytics, currentTest.id);
	const currentSubjects = subjectMetrics(data, currentTest.id, currentAnalytics);
	const priorAnalytics = earlier.map((test) => lookup(data.analytics, test.id)).filter((row): row is TestAnalyticsRow => Boolean(row));
	const priorSubjectMetrics = earlier.map((test) => subjectMetrics(data, test.id, lookup(data.analytics, test.id)));
	const avgAttempts = average(priorAnalytics.map((row) => row.total_questions_attempted));
	const avgScore = average(priorAnalytics.map((row) => row.total_score));
	const subjects = {} as TestComparison['subjects'];
	for (const subject of SUBJECTS) {
		const field = SUBJECT_TEST_FIELDS[subject];
		const subjectAverage = (key: 'accuracy' | 'minutesPerAttempt' | 'errors') =>
			average(priorSubjectMetrics.map((row) => row[subject][key]).filter((value): value is number => value !== null));
		subjects[subject] = {
			accuracy: compareMetric(currentSubjects[subject].accuracy, subjectAverage('accuracy'), true),
			minutesPerAttempt: compareMetric(currentSubjects[subject].minutesPerAttempt, subjectAverage('minutesPerAttempt'), false),
			errors: compareMetric(
				currentAnalytics ? currentAnalytics[field.errors] : null,
				average(priorAnalytics.map((row) => row[field.errors])),
				false
			)
		};
	}
	return {
		score: compareMetric(currentAnalytics?.total_score ?? null, avgScore, true),
		attempts: compareMetric(currentAnalytics?.total_questions_attempted ?? null, avgAttempts, true),
		subjects
	};
}

function chapterLists(data: InsightsData, test: TestRow, currentRows: ChapterInsight[]) {
	const weakest = currentRows
		.filter((row) => row.attempted >= INSIGHT_THRESHOLDS.weakChapterMinAttempted)
		.sort((a, b) => b.errorRate - a.errorRate)
		.slice(0, INSIGHT_THRESHOLDS.weakestCount);
	const orderedTests = testSort(data);
	const currentIndex = orderedTests.findIndex((item) => item.id === test.id);
	const priorAndCurrentTests = orderedTests.slice(0, currentIndex + 1);
	const recurringWeak = currentRows.filter((chapter) => {
		const testsWithChapter = priorAndCurrentTests
			.map((item) => chapterResultsForTest(data, item.id).find((row) => row.key === chapter.key))
			.filter((row): row is ChapterInsight => row !== undefined)
			.slice(-INSIGHT_THRESHOLDS.recentTests);
		return testsWithChapter.filter((row) => row.attempted >= INSIGHT_THRESHOLDS.weakChapterMinAttempted && row.errorRate >= INSIGHT_THRESHOLDS.recurringErrorRate).length >= INSIGHT_THRESHOLDS.recurringTests;
	});
	const avoided = currentRows.filter((row) => row.recorded > 0 && row.avoidedShare >= INSIGHT_THRESHOLDS.avoidedShare);
	const priorTests = orderedTests.slice(0, currentIndex);
	const improvement = (row: ChapterInsight) => {
		const earlier = priorTests
			.map((item) => chapterResultsForTest(data, item.id).find((result) => result.key === row.key))
			.filter((result): result is ChapterInsight => Boolean(result && result.attempted >= INSIGHT_THRESHOLDS.weakChapterMinAttempted));
		if (!earlier.length || row.attempted < INSIGHT_THRESHOLDS.weakChapterMinAttempted) return null;
		return average(earlier.map((item) => item.errorRate))! - row.errorRate;
	};
	const mostImproved = currentRows
		.filter((row) => (improvement(row) ?? -Infinity) >= INSIGHT_THRESHOLDS.improvedErrorRateDelta - Number.EPSILON)
		.sort((a, b) => (improvement(b) ?? 0) - (improvement(a) ?? 0));
	const byKey = new Map(data.chapters.map((chapter) => [chapter.key, chapter]));
	const topicKeysByChapter = new Map<string, Set<string>>();
	for (const topic of data.topics) {
		const keys = topicKeysByChapter.get(topic.chapter_key) ?? new Set<string>();
		keys.add(topic.key);
		topicKeysByChapter.set(topic.chapter_key, keys);
	}
	const reviseFirst = weakest.filter((row) => {
		const chapter = byKey.get(row.key);
		if (!chapter) return false;
		const priority = chapter.priority_override ?? chapter.default_priority;
		const topicKeys = topicKeysByChapter.get(chapter.key) ?? new Set<string>();
		const chapterSubtopics = data.subtopics.filter((item) => topicKeys.has(item.topic_key));
		const completion = percentage(chapterSubtopics.filter((item) => item.is_done).length, chapterSubtopics.length) ?? 0;
		return priority === 'high' && completion < INSIGHT_THRESHOLDS.revisePriorityCompletion * 100;
	}).sort((a, b) => b.errorRate - a.errorRate);
	return {
		weakest,
		recurringWeak,
		avoided,
		mostImproved,
		reviseFirst
	};
}

function planWarnings(plan: TestPlanRow | undefined, analytics: TestAnalyticsRow | undefined, test: TestRow) {
	const warnings: ConsistencyWarning[] = [];
	if (!plan || !analytics) return warnings;
	const timeTargets = [plan.target_time_chemistry, plan.target_time_physics, plan.target_time_math];
	if (timeTargets.some((value) => value !== null) && timeTargets.reduce<number>((sum, value) => sum + (value ?? 0), 0) > test.time_minutes) {
		warnings.push({ key: 'time-targets', message: 'Subject time targets add up to more than the test time.' });
	}
	const questionTargets = [plan.target_questions_chemistry, plan.target_questions_physics, plan.target_questions_math];
	if (plan.target_total_questions !== null && questionTargets.every((value) => value !== null) && questionTargets.reduce<number>((sum, value) => sum + (value ?? 0), 0) !== plan.target_total_questions) {
		warnings.push({ key: 'question-targets', message: 'Subject question targets do not add up to the total question target.' });
	}
	return warnings;
}

function makeTakeaways(
	subjects: Record<SubjectSlug, SubjectMetrics>,
	weakest: ChapterInsight[],
	mostImproved: ChapterInsight[],
	planActual: PlanActualRow[],
	warnings: ConsistencyWarning[],
	comparisonPrevious: TestComparison | null
) {
	const result: string[] = [];
	const accuracyEntries = SUBJECTS
		.map((subject) => ({ subject, value: subjects[subject].accuracy }))
		.filter((item): item is { subject: SubjectSlug; value: number } => item.value !== null)
		.sort((a, b) => a.value - b.value);
	if (accuracyEntries.length) {
		result.push(`${SUBJECT_TEST_FIELDS[accuracyEntries[0].subject].label} accuracy is lowest at ${accuracyEntries[0].value.toFixed(0)}%.`);
	}
	const timeMiss = planActual.find((row) => row.key.startsWith('time_') && !row.met);
	if (timeMiss) result.push(`${timeMiss.label} was ${timeMiss.status.toLowerCase()}.`);
	if (weakest[0]) result.push(`Review ${weakest[0].name}: ${Math.round(weakest[0].errorRate * 100)}% of attempted questions were errors.`);
	if (mostImproved[0]) result.push(`${mostImproved[0].name} is your most improved chapter by error rate.`);
	if (comparisonPrevious) {
		const accuracyDrops = SUBJECTS
			.map((subject) => ({ subject, delta: comparisonPrevious.subjects[subject].accuracy }))
			.filter((item) => item.delta && item.delta.value < 0)
			.sort((a, b) => (a.delta?.value ?? 0) - (b.delta?.value ?? 0));
		if (accuracyDrops[0]?.delta) {
			result.unshift(`${SUBJECT_TEST_FIELDS[accuracyDrops[0].subject].label} accuracy dropped ${Math.abs(accuracyDrops[0].delta.value).toFixed(1)} points vs the previous test.`);
		}
	}
	const fallback = [
		'Keep recording chapter results to build useful test insights.',
		'Set targets before your next test to compare plan and performance.',
		'Review your subject accuracy and pace after each test.'
	];
	for (const item of fallback) {
		if (result.length >= INSIGHT_THRESHOLDS.takeawayMin) break;
		if (!result.includes(item)) result.push(item);
	}
	if (warnings.length && result.length < INSIGHT_THRESHOLDS.takeawayMax) result.push(warnings[0].message);
	return result.slice(0, INSIGHT_THRESHOLDS.takeawayMax);
}

export function analyzeTest(data: InsightsData, testId: string): TestInsight | null {
	const test = data.tests.find((item) => item.id === testId);
	if (!test) return null;
	const analytics = lookup(data.analytics, testId);
	const plan = lookup(data.plans, testId);
	const subjects = subjectMetrics(data, testId, analytics);
	const chapterRows = chapterResultsForTest(data, testId);
	const lists = chapterLists(data, test, chapterRows);

	const mathPlan = new Set(plan?.target_chapters_math ?? []);
	const mathResults = chapterRows.filter((row) => row.subject === 'math');
	const plannedResults = mathResults.filter((row) => mathPlan.has(row.key));
	const unplannedResults = mathResults.filter((row) => !mathPlan.has(row.key));
	const aggregate = (rows: ChapterInsight[]) => {
		const attempted = rows.reduce((sum, row) => sum + row.attempted, 0);
		const correct = rows.reduce((sum, row) => sum + row.correct, 0);
		return { attempted, correct, accuracy: percentage(correct, attempted) };
	};
	const plannedMath = aggregate(plannedResults);
	const unplannedMath = aggregate(unplannedResults);
	const resultsByKey = new Map(mathResults.map((row) => [row.key, row]));
	const plannedChaptersWithoutQuestions = [...mathPlan]
		.filter((key) => !resultsByKey.has(key) || resultsByKey.get(key)!.recorded === 0)
		.map((key) => ({
			key,
			name: data.chapters.find((chapter) => chapter.key === key)?.name ?? 'Removed chapter',
			subject: 'math' as const,
			errors: 0,
			notAttempted: 0,
			correct: 0,
			attempted: 0,
			recorded: 0,
			errorRate: 0,
			avoidedShare: 0
		}));

	const warnings = planWarnings(plan, analytics, test);
	if (analytics) {
		for (const subject of SUBJECTS) {
			const fields = SUBJECT_TEST_FIELDS[subject];
			const rows = data.results.filter((row) => row.test_id === testId && row.subject === subject);
			const sumAttempted = rows.reduce((sum, row) => sum + row.correct + row.errors, 0);
			const sumErrors = rows.reduce((sum, row) => sum + row.errors, 0);
			if (analytics[fields.attempted] !== sumAttempted) {
				warnings.push({ key: `${subject}-attempts`, message: `${fields.label} analytics attempted count (${analytics[fields.attempted]}) differs from chapter results (${sumAttempted}).` });
			}
			if (analytics[fields.errors] !== sumErrors) {
				warnings.push({ key: `${subject}-errors`, message: `${fields.label} analytics error count (${analytics[fields.errors]}) differs from chapter results (${sumErrors}).` });
			}
		}
	}

	const orderedTests = testSort(data);
	const index = orderedTests.findIndex((item) => item.id === test.id);
	const previous = orderedTests[index - 1];
	const previousTests = orderedTests.slice(0, index);
	const planActual = planVsActual(test, plan, analytics);
	const previousComparison = previous ? comparison(data, test, [previous]) : null;
	const averageComparison = previousTests.length ? comparison(data, test, previousTests) : null;
	const takeaways = makeTakeaways(subjects, lists.weakest, lists.mostImproved, planActual.rows, warnings, previousComparison);

	return {
		subjects,
		scorePerAttempt: analytics && analytics.total_questions_attempted
			? analytics.total_score / analytics.total_questions_attempted
			: null,
		...lists,
		plannedMath: { ...plannedMath, chaptersWithoutQuestions: plannedChaptersWithoutQuestions },
		unplannedMath,
		warnings,
		takeaways,
		planActual: planActual.rows,
		targetsMet: { met: planActual.met, total: planActual.total },
		comparisonPrevious: previousComparison,
		comparisonAverage: averageComparison
	};
}

export function scoreTrend(data: Pick<InsightsData, 'tests' | 'analytics'>) {
	return [...data.tests]
		.sort((a, b) => a.test_date.localeCompare(b.test_date) || a.created_at.localeCompare(b.created_at))
		.map((test) => ({ test, score: lookup(data.analytics, test.id)?.total_score }))
		.filter((point): point is { test: TestRow; score: number } => point.score !== undefined);
}

export function effectiveChapterPriority(chapter: ChapterRow): Priority | null {
	return chapter.priority_override ?? chapter.default_priority;
}

export function testAccuracy(data: InsightsData, testId: string, subject: SubjectSlug): number | null {
	return subjectMetrics(data, testId, lookup(data.analytics, testId))[subject].accuracy;
}

export function getPlanVsActual(data: InsightsData, testId: string) {
	const test = data.tests.find((item) => item.id === testId);
	return test ? planVsActual(test, lookup(data.plans, testId), lookup(data.analytics, testId)) : { rows: [], met: 0, total: 0 };
}
