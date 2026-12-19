<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import type { SubjectSlug } from '#lib/constants.js';
	import { PRIORITY_OPTIONS, SUBJECTS } from '#lib/constants.js';
	import type { TestAnalyticsChanges, TestPlanChanges } from '#lib/db.types.js';
	import { analyzeTest, type TestComparison, type TestInsight } from '#lib/insights.js';
	import { ANALYTICS_DEFAULTS, SUBJECT_TEST_FIELDS } from '#lib/test-constants.js';
	import { appStore, effectivePriority } from '#lib/store.svelte.js';
	import {
		changeChapterResult,
		deleteTest,
		testsStore,
		updateAnalytics,
		updatePlan,
		updateTest
	} from '#lib/tests.svelte.js';
	import Modal from '#lib/ui/Modal.svelte';
	import { closeModal, openModal } from '#lib/ui/modals.svelte.js';

	const subjects: SubjectSlug[] = ['math', 'phy', 'chem'];
	const planNumberFields = [
		'target_total_questions',
		'target_score',
		'target_time_chemistry',
		'target_time_physics',
		'target_time_math',
		'target_questions_chemistry',
		'target_questions_physics',
		'target_questions_math'
	] as const;
	const analyticsNumberFields = Object.keys(ANALYTICS_DEFAULTS) as (keyof typeof ANALYTICS_DEFAULTS)[];
	let testId = $derived(page.params.id ?? '');
	let test = $derived(testsStore.tests.find((item) => item.id === testId));
	let plan = $derived(testsStore.plans.find((item) => item.test_id === testId));
	let analytics = $derived(testsStore.analytics.find((item) => item.test_id === testId));
	let results = $derived(testsStore.results.filter((item) => item.test_id === testId));
	let insightData = $derived({
		tests: testsStore.tests,
		plans: testsStore.plans,
		analytics: testsStore.analytics,
		results: testsStore.results,
		chapters: appStore.chapters,
		topics: appStore.topics,
		subtopics: appStore.subtopics
	});
	let insight = $derived(test ? analyzeTest(insightData, test.id) : null);
	let planForm = $state<Record<string, string>>({});
	let analyticsForm = $state<Record<string, string>>({});
	let mathSelection = $state<string[]>([]);
	let planEdit = $state(false);
	let analyticsEdit = $state(false);
	let initializedId = '';
	let editTest = $state(false);
	let testForm = $state({ name: '', date: '', questions: '', minutes: '' });
	let confirmDelete = $state(false);
	let errorsSearch = $state<Record<string, string>>({});
	let updateFromErrors = $state<SubjectSlug[]>([]);
	let errorModalTotals = $derived.by(() => Object.fromEntries(subjects.map((subject) => {
		const rows = results.filter((row) => row.subject === subject);
		return [subject, {
			errors: rows.reduce((sum, row) => sum + row.errors, 0),
			notAttempted: rows.reduce((sum, row) => sum + row.not_attempted, 0),
			correct: rows.reduce((sum, row) => sum + row.correct, 0)
		}];
	})) as Record<SubjectSlug, { errors: number; notAttempted: number; correct: number }>);

	$effect(() => {
		if (!test || initializedId === test.id) return;
		initializedId = test.id;
		testForm = { name: test.name, date: test.test_date, questions: String(test.num_questions), minutes: String(test.time_minutes) };
		mathSelection = [...(plan?.target_chapters_math ?? [])];
		for (const field of planNumberFields) planForm[field] = plan?.[field] === null || plan?.[field] === undefined ? '' : String(plan[field]);
		for (const field of analyticsNumberFields) {
			const value = analytics?.[field] ?? ANALYTICS_DEFAULTS[field];
			analyticsForm[field] = String(value);
		}
	});

	function numberInput(event: Event, field: string) {
		const input = event.currentTarget as HTMLInputElement;
		planForm[field] = input.value;
	}

	function analyticsInput(event: Event, field: keyof typeof ANALYTICS_DEFAULTS) {
		const input = event.currentTarget as HTMLInputElement;
		analyticsForm[field] = input.value;
		if (field.startsWith('questions_attempted_') && field !== 'total_questions_attempted') {
			analyticsForm.total_questions_attempted = String(
				Number(analyticsForm.questions_attempted_chemistry || 0) +
				Number(analyticsForm.questions_attempted_physics || 0) +
				Number(analyticsForm.questions_attempted_math || 0)
			);
		}
		if (field.startsWith('error_count_') && field !== 'total_errors') {
			analyticsForm.total_errors = String(
				Number(analyticsForm.error_count_chemistry || 0) +
				Number(analyticsForm.error_count_physics || 0) +
				Number(analyticsForm.error_count_mathematics || 0)
			);
		}
	}

	function nullableNumber(value: string) {
		return value.trim() === '' ? null : Number.parseInt(value, 10);
	}

	function savePlan(event: SubmitEvent) {
		event.preventDefault();
		const patch: TestPlanChanges = {
			target_chapters_math: [...mathSelection],
			target_total_questions: nullableNumber(planForm.target_total_questions ?? ''),
			target_score: nullableNumber(planForm.target_score ?? ''),
			target_time_chemistry: nullableNumber(planForm.target_time_chemistry ?? ''),
			target_time_physics: nullableNumber(planForm.target_time_physics ?? ''),
			target_time_math: nullableNumber(planForm.target_time_math ?? ''),
			target_questions_chemistry: nullableNumber(planForm.target_questions_chemistry ?? ''),
			target_questions_physics: nullableNumber(planForm.target_questions_physics ?? ''),
			target_questions_math: nullableNumber(planForm.target_questions_math ?? '')
		};
		updatePlan(testId, patch, true);
		planEdit = false;
	}

	let analyticsError = $state('');
	function saveAnalytics(event: SubmitEvent) {
		event.preventDefault();
		analyticsError = '';
		const patch = {} as TestAnalyticsChanges;
		for (const field of analyticsNumberFields) {
			const value = Number.parseInt(analyticsForm[field] ?? '0', 10);
			if (!Number.isFinite(value) || (field !== 'total_score' && value < 0)) {
				analyticsError = 'All counts and times must be non-negative integers. Score may be negative.';
				return;
			}
			patch[field] = value;
		}
		if (patch.total_questions_attempted! > (test?.num_questions ?? 0)) {
			analyticsError = 'Total questions attempted cannot exceed this test’s question count.';
			return;
		}
		updateAnalytics(testId, patch, true);
		analyticsEdit = false;
	}

	function saveTest(event: SubmitEvent) {
		event.preventDefault();
		if (!test || !testForm.name.trim()) return;
		updateTest(test.id, {
			name: testForm.name.trim(),
			test_date: testForm.date,
			num_questions: Math.max(1, Number(testForm.questions)),
			time_minutes: Math.max(1, Number(testForm.minutes))
		}, true);
		editTest = false;
	}

	async function removeTest() {
		if (await deleteTest(testId)) void goto('/tests');
	}

	function toggleMathChapter(key: string) {
		mathSelection = mathSelection.includes(key)
			? mathSelection.filter((item) => item !== key)
			: [...mathSelection, key];
	}

	function selectAllMath() {
		mathSelection = appStore.chapters.filter((chapter) => chapter.subject === 'math').map((chapter) => chapter.key);
	}

	function clearMath() {
		mathSelection = [];
	}

	function openMathModal() {
		openModal('test-plan-math', 'Target math chapters');
	}

	function resultCount(subject: SubjectSlug) {
		return results.filter((row) => row.subject === subject).length;
	}

	function openErrorModal(subject: SubjectSlug) {
		errorsSearch[subject] = '';
		openModal(`test-errors-${subject}`, `${SUBJECTS[subject].label} chapter results`);
	}

	function closeErrorModal(subject: SubjectSlug) {
		if (!analytics) return;
		const fields = SUBJECT_TEST_FIELDS[subject];
		if (analytics[fields.errors] !== errorModalTotals[subject].errors && !updateFromErrors.includes(subject)) {
			updateFromErrors = [...updateFromErrors, subject];
		}
	}

	function updateAnalyticsErrors(subject: SubjectSlug) {
		const fields = SUBJECT_TEST_FIELDS[subject];
		const subjectResults = results.filter((row) => row.subject === subject);
		const attempted = subjectResults.reduce((sum, row) => sum + row.correct + row.errors, 0);
		const errors = subjectResults.reduce((sum, row) => sum + row.errors, 0);
		const current = analytics;
		const attempts = {
			chem: subject === 'chem' ? attempted : current?.questions_attempted_chemistry ?? 0,
			phy: subject === 'phy' ? attempted : current?.questions_attempted_physics ?? 0,
			math: subject === 'math' ? attempted : current?.questions_attempted_math ?? 0
		};
		const errorsBySubject = {
			chem: subject === 'chem' ? errors : current?.error_count_chemistry ?? 0,
			phy: subject === 'phy' ? errors : current?.error_count_physics ?? 0,
			math: subject === 'math' ? errors : current?.error_count_mathematics ?? 0
		};
		updateAnalytics(testId, {
			[fields.attempted]: attempted,
			[fields.errors]: errors,
			total_questions_attempted: attempts.chem + attempts.phy + attempts.math,
			total_errors: errorsBySubject.chem + errorsBySubject.phy + errorsBySubject.math
		});
		updateFromErrors = updateFromErrors.filter((item) => item !== subject);
	}

	function countResult(chapterKey: string, subject: SubjectSlug, field: 'errors' | 'not_attempted' | 'correct', amount: number) {
		changeChapterResult(testId, chapterKey, subject, field, amount);
	}

	function comparisonLabel(value: number | null, metric: string, improved?: boolean) {
		if (value === null) return `${metric}: no comparison`;
		return `${metric}: ${value > 0 ? '+' : ''}${value.toFixed(1)}${improved === undefined ? '' : improved ? ' · improved' : ' · worse'}`;
	}

	function priorityClass(value: string | null) {
		return value === 'high'
			? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
			: value === 'medium'
				? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
				: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
	}

	function subjectRowClass(subject: SubjectSlug) {
		return `error-modal-${subject}`;
	}

	function formatPercent(value: number | null) {
		return value === null ? '—' : `${value.toFixed(1)}%`;
	}

	function comparisonFor(comparison: TestComparison | null, title: string) {
		return { comparison, title };
	}

	let comparisonSections = $derived(insight
		? [
			comparisonFor(insight.comparisonPrevious, 'Compared with previous test'),
			comparisonFor(insight.comparisonAverage, 'Compared with average of earlier tests')
		].filter((item) => item.comparison)
		: []);
	let chapterSections = $derived.by(() => insight ? [
		{ title: 'Weakest chapters', rows: insight.weakest },
		{ title: 'Recurring weak chapters', rows: insight.recurringWeak },
		{ title: 'Avoided chapters', rows: insight.avoided },
		{ title: 'Most improved', rows: insight.mostImproved },
		{ title: 'Revise first', rows: insight.reviseFirst }
	] : []);

	function chapterPriority(key: string) {
		const chapter = appStore.chapters.find((item) => item.key === key);
		return chapter ? effectivePriority(chapter) : null;
	}
</script>

<svelte:head>
	<title>{test?.name ?? 'Test not found'} | JEE Main 2027</title>
</svelte:head>

{#if !test}
	<section class="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
		<h1 class="text-2xl font-bold">Test not found</h1>
		<p class="mt-2 text-slate-500 dark:text-slate-400">This test may have been deleted, or the ID is invalid.</p>
		<a class="mt-4 inline-flex min-h-11 items-center text-blue-700 underline dark:text-blue-300" href="/tests">Return to tests</a>
	</section>
{:else}
	<section class="space-y-6">
		<header class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0 flex-1">
				<a href="/tests" class="inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 dark:text-blue-300">← All tests</a>
				<h1 class="text-3xl font-black">{test.name}</h1>
				<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{test.test_date} · {test.num_questions} questions · {test.time_minutes} min</p>
			</div>
			<div class="flex gap-2">
				<button class="min-h-11 rounded-xl border px-4 py-2 font-semibold" onclick={() => (editTest = !editTest)}>{editTest ? 'Cancel edit' : 'Edit test'}</button>
				{#if confirmDelete}
					<div class="max-w-sm rounded-xl bg-red-50 p-3 text-sm dark:bg-red-950/40">
						<p class="font-semibold">Delete this test, its plan, analytics, and {resultCount('math') + resultCount('phy') + resultCount('chem')} chapter result rows?</p>
						<div class="mt-2 flex gap-2">
							<button class="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white" onclick={removeTest}>Delete all</button>
							<button class="min-h-11 rounded-lg border px-3" onclick={() => (confirmDelete = false)}>Cancel</button>
						</div>
					</div>
				{:else}
					<button class="min-h-11 rounded-xl border border-red-300 px-4 py-2 font-semibold text-red-700 dark:border-red-900 dark:text-red-300" onclick={() => (confirmDelete = true)}>Delete</button>
				{/if}
			</div>
		</header>

		{#if editTest}
			<form class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2" onsubmit={saveTest}>
				<label class="text-sm font-medium sm:col-span-2">Name<input class="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 dark:border-slate-700" bind:value={testForm.name} required /></label>
				<label class="text-sm font-medium">Date<input class="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 dark:border-slate-700" type="date" bind:value={testForm.date} required /></label>
				<label class="text-sm font-medium">Questions<input class="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 dark:border-slate-700" type="number" min="1" inputmode="numeric" bind:value={testForm.questions} required /></label>
				<label class="text-sm font-medium">Time in minutes<input class="mt-1 min-h-11 w-full rounded-lg border bg-transparent px-3 dark:border-slate-700" type="number" min="1" inputmode="numeric" bind:value={testForm.minutes} required /></label>
				<div class="flex items-end sm:justify-end"><button class="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white">Save test</button></div>
			</form>
		{/if}

		<section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div><h2 class="text-xl font-bold">Plan</h2><p class="text-sm text-slate-500 dark:text-slate-400">Set targets for this test</p></div>
				<button class="min-h-11 rounded-lg border px-3 font-semibold" onclick={() => (planEdit = !planEdit)}>{planEdit ? 'Cancel' : plan ? 'Edit plan' : 'Create plan'}</button>
			</div>
			{#if plan && !planEdit}
				<p class="text-sm text-slate-600 dark:text-slate-300">{plan.target_chapters_math.length} target math chapters selected · {plan.target_total_questions ?? 'No total-question target'} questions · {plan.target_score ?? 'No score target'} score</p>
			{:else}
			<form class="space-y-4" onsubmit={savePlan}>
				<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{#each [
						['target_total_questions', 'Total questions'],
						['target_score', 'Target score'],
						['target_time_chemistry', 'Chemistry minutes'],
						['target_time_physics', 'Physics minutes'],
						['target_time_math', 'Maths minutes'],
						['target_questions_chemistry', 'Chemistry questions'],
						['target_questions_physics', 'Physics questions'],
						['target_questions_math', 'Maths questions']
					] as [field, label]}
						<label class="text-sm font-medium">{label}
							<input class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700" type="number" min={field === 'target_score' ? undefined : '0'} inputmode="numeric" value={planForm[field]} oninput={(event) => numberInput(event, field)} />
						</label>
					{/each}
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<button type="button" class="min-h-11 rounded-lg border px-3 font-semibold" onclick={openMathModal}>Target math chapters · {mathSelection.length} selected</button>
					<button class="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white">Save plan</button>
				</div>
			</form>
			{/if}
		</section>

		<section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div><h2 class="text-xl font-bold">Analytics</h2><p class="text-sm text-slate-500 dark:text-slate-400">{analytics ? 'Test performance results' : 'Add test analytics'}</p></div>
				{#if analytics}<button class="min-h-11 rounded-lg border px-3 font-semibold" onclick={() => (analyticsEdit = !analyticsEdit)}>{analyticsEdit ? 'Cancel' : 'Edit analytics'}</button>{/if}
			</div>
			{#if analytics && !analyticsEdit}
				<div class="flex flex-wrap gap-4 text-sm">
					<p>Score <strong>{analytics.total_score}</strong></p><p>Attempted <strong>{analytics.total_questions_attempted}</strong></p><p>Errors <strong>{analytics.total_errors}</strong></p>
				</div>
			{:else}
			<form class="space-y-4" onsubmit={saveAnalytics}>
				<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{#each [
						['total_questions_attempted', 'Total questions attempted'],
						['total_score', 'Total score'],
						['time_chemistry', 'Chemistry time (min)'],
						['time_physics', 'Physics time (min)'],
						['time_math', 'Maths time (min)'],
						['questions_attempted_chemistry', 'Chemistry attempted'],
						['questions_attempted_physics', 'Physics attempted'],
						['questions_attempted_math', 'Maths attempted'],
						['total_errors', 'Total errors'],
						['error_count_chemistry', 'Chemistry errors'],
						['error_count_physics', 'Physics errors'],
						['error_count_mathematics', 'Maths errors']
					] as [field, label]}
						<label class="text-sm font-medium">{label}
							<input class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700" type="number" inputmode="numeric" value={analyticsForm[field] ?? '0'} oninput={(event) => analyticsInput(event, field as keyof typeof ANALYTICS_DEFAULTS)} />
						</label>
					{/each}
				</div>
				{#if analyticsError}<p role="alert" class="text-sm text-red-700 dark:text-red-300">{analyticsError}</p>{/if}
				<button class="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white">{analytics ? 'Save analytics' : 'Add Test Analytics'}</button>
			</form>
			{/if}
		</section>

		<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
			<div><h2 class="text-xl font-bold">Error list</h2><p class="text-sm text-slate-500 dark:text-slate-400">Record question outcomes by chapter.</p></div>
			<div class="grid gap-2 sm:grid-cols-3">
				{#each subjects as subject}
					<button class="min-h-12 rounded-xl border px-3 py-2 text-left font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" onclick={() => openErrorModal(subject)}>
						{SUBJECTS[subject].label}<span class="float-right rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">{resultCount(subject)}</span>
					</button>
				{/each}
			</div>
			{#each updateFromErrors as subject}
				<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
					<span>Analytics {SUBJECTS[subject].label} error total differs from the chapter list.</span>
					<button class="min-h-11 rounded-lg bg-amber-700 px-3 font-semibold text-white" onclick={() => updateAnalyticsErrors(subject)}>Update analytics from error list?</button>
				</div>
			{/each}
		</section>

		<section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div><h2 class="text-xl font-bold">Plan vs actual</h2><p class="text-sm text-slate-500 dark:text-slate-400">Targets met: {insight?.targetsMet.met ?? 0} of {insight?.targetsMet.total ?? 0}</p></div>
			</div>
			{#if insight?.planActual.length}
				<div class="overflow-x-auto">
					<table class="w-full min-w-[42rem] text-left text-sm">
						<thead><tr class="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800"><th class="py-2 pr-3">Metric</th><th class="pr-3">Target</th><th class="pr-3">Actual</th><th class="pr-3">Difference</th><th>Status</th></tr></thead>
						<tbody>
							{#each insight.planActual as row}
								<tr class="border-b border-slate-100 dark:border-slate-800/70">
									<td class="py-3 pr-3 font-semibold">{row.label}</td><td class="pr-3 tabular-nums">{row.target}</td><td class="pr-3 tabular-nums">{row.actual}</td>
									<td class="pr-3 tabular-nums">{row.diff > 0 ? '+' : ''}{row.diff}</td>
									<td><span class="inline-block rounded-full px-2.5 py-1 text-xs font-semibold {row.met ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'}">{row.status}</span></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}<p class="text-sm text-slate-500 dark:text-slate-400">Add a plan and analytics to compare results.</p>{/if}
		</section>

		{#if insight}
			<section class="space-y-4">
				<div><h2 class="text-2xl font-black">Insights</h2><p class="text-sm text-slate-500 dark:text-slate-400">Results, consistency, and chapters to revisit.</p></div>
				<p class="text-sm text-slate-600 dark:text-slate-300">Score per attempted question: <strong>{insight.scorePerAttempt?.toFixed(2) ?? '—'}</strong></p>
				<div class="grid gap-3 sm:grid-cols-3">
					{#each subjects as subject}
						{@const item = insight.subjects[subject]}
						<div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
							<h3 class="font-bold">{SUBJECTS[subject].label}</h3>
							<p class="mt-2 text-sm">Accuracy <strong>{formatPercent(item.accuracy)}</strong></p>
							<p class="text-sm">Attempt rate <strong>{formatPercent(item.attemptRate)}</strong></p>
							<p class="text-sm">Minutes / attempt <strong>{item.minutesPerAttempt?.toFixed(2) ?? '—'}</strong></p>
						</div>
					{/each}
				</div>
				{#each comparisonSections as section}
					<div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
						<h3 class="font-bold">{section.title}</h3>
						{#if section.comparison}
							<div class="mt-3 grid gap-2 text-sm sm:grid-cols-3">
								<p>Score {comparisonLabel(section.comparison.score?.value ?? null, 'delta', section.comparison.score?.improved)}</p>
								<p>Attempts {comparisonLabel(section.comparison.attempts?.value ?? null, 'delta', section.comparison.attempts?.improved)}</p>
								{#each subjects as subject}
									<p>{SUBJECTS[subject].shortLabel} accuracy {comparisonLabel(section.comparison.subjects[subject].accuracy?.value ?? null, 'pp', section.comparison.subjects[subject].accuracy?.improved)}</p>
									<p>{SUBJECTS[subject].shortLabel} min/question {comparisonLabel(section.comparison.subjects[subject].minutesPerAttempt?.value ?? null, 'min', section.comparison.subjects[subject].minutesPerAttempt?.improved)}</p>
									<p>{SUBJECTS[subject].shortLabel} errors {comparisonLabel(section.comparison.subjects[subject].errors?.value ?? null, 'delta', section.comparison.subjects[subject].errors?.improved)}</p>
								{/each}
							</div>
						{/if}
					</div>
				{/each}
				<div class="grid gap-4 lg:grid-cols-2">
					{#each chapterSections as section}
						<div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
							<h3 class="font-bold">{section.title}</h3>
							{#if section.rows.length}
								<ul class="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
									{#each section.rows as row}
										<li class="flex items-center justify-between gap-3 py-2 text-sm">
											<a href={`/c/${row.key}`} class="min-h-11 min-w-0 flex-1 content-center font-medium hover:underline">{row.name}<span class="ml-2 rounded-full px-2 py-0.5 text-[10px] {priorityClass(chapterPriority(row.key))}">{chapterPriority(row.key) ?? SUBJECTS[row.subject].shortLabel}</span></a>
											<span class="shrink-0 text-slate-500">{Math.round(row.errorRate * 100)}% errors</span>
										</li>
									{/each}
								</ul>
							{:else}<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">No chapters in this list yet.</p>{/if}
						</div>
					{/each}
					<div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
						<h3 class="font-bold">Math plan coverage</h3>
						<p class="mt-2 text-sm">Planned accuracy: {formatPercent(insight.plannedMath.accuracy)} ({insight.plannedMath.correct}/{insight.plannedMath.attempted})</p>
						<p class="text-sm">Unplanned accuracy: {formatPercent(insight.unplannedMath.accuracy)} ({insight.unplannedMath.correct}/{insight.unplannedMath.attempted})</p>
						{#if insight.plannedMath.chaptersWithoutQuestions.length}
							<p class="mt-3 text-sm font-semibold">Planned chapters with no recorded questions</p>
							<ul class="mt-1 text-sm text-slate-600 dark:text-slate-300">{#each insight.plannedMath.chaptersWithoutQuestions as chapter}<li>{chapter.name}</li>{/each}</ul>
						{/if}
					</div>
				</div>
				<div class="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-950 dark:bg-blue-950/30">
					<h3 class="font-bold">Takeaways</h3>
					<ul class="mt-2 list-inside list-disc space-y-1 text-sm">{#each insight.takeaways as takeaway}<li>{takeaway}</li>{/each}</ul>
				</div>
				{#if insight.warnings.length}
					<div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-950 dark:bg-amber-950/30">
						<h3 class="font-bold">Consistency warnings</h3>
						<ul class="mt-2 list-inside list-disc space-y-1 text-sm">{#each insight.warnings as warning}<li>{warning.message}</li>{/each}</ul>
					</div>
				{/if}
			</section>
		{/if}
	</section>

	<Modal id="test-plan-math" title="Target math chapters">
		<div class="space-y-3">
			<input class="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" type="search" placeholder="Search math chapters" aria-label="Search math chapters" bind:value={errorsSearch.math} />
			<div class="flex gap-2">
				<button class="min-h-11 rounded-lg border px-3" onclick={selectAllMath}>Select all</button>
				<button class="min-h-11 rounded-lg border px-3" onclick={clearMath}>Clear</button>
			</div>
			<div class="space-y-2">
				{#each appStore.chapters.filter((chapter) => chapter.subject === 'math' && chapter.name.toLowerCase().includes((errorsSearch.math ?? '').toLowerCase())).sort((a, b) => a.position - b.position) as chapter (chapter.key)}
					<label class="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-3 dark:border-slate-800">
						<input type="checkbox" class="size-5 accent-blue-700" checked={mathSelection.includes(chapter.key)} onchange={() => toggleMathChapter(chapter.key)} />
						<span class="min-w-0 flex-1 text-sm font-medium">{chapter.name}</span>
						<span class="rounded-full px-2 py-1 text-xs {priorityClass(effectivePriority(chapter))}">{effectivePriority(chapter) ?? 'No priority'}</span>
					</label>
				{/each}
			</div>
		</div>
		{#snippet footer()}
			<div class="flex items-center justify-between gap-3">
				<span class="text-sm text-slate-500">{mathSelection.length} selected</span>
				<button class="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white" onclick={() => closeModal('test-plan-math')}>Done</button>
			</div>
		{/snippet}
	</Modal>

	{#each subjects as subject (subject)}
		<Modal id={`test-errors-${subject}`} title={`${SUBJECTS[subject].label} chapter results`} onclose={() => closeErrorModal(subject)}>
			<div class="space-y-3">
				<input class="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" type="search" placeholder={`Search ${SUBJECTS[subject].label} chapters`} aria-label={`Search ${SUBJECTS[subject].label} chapters`} bind:value={errorsSearch[subject]} />
				<div class="space-y-2">
					{#each appStore.chapters.filter((chapter) => chapter.subject === subject && chapter.name.toLowerCase().includes((errorsSearch[subject] ?? '').toLowerCase())).sort((a, b) => a.position - b.position) as chapter (chapter.key)}
						{@const row = results.find((result) => result.chapter_key === chapter.key)}
						<div class="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
							<div class="flex items-start justify-between gap-2">
								<p class="font-semibold">{chapter.name}</p>
								<span class="rounded-full px-2 py-1 text-[10px] {priorityClass(effectivePriority(chapter))}">{effectivePriority(chapter) ?? 'No priority'}</span>
							</div>
							<p class="mt-1 text-xs text-slate-500">Recorded: {(row?.errors ?? 0) + (row?.not_attempted ?? 0) + (row?.correct ?? 0)}</p>
							<div class="mt-2 grid grid-cols-3 gap-1">
								{#each [{ field: 'errors', label: 'Error' }, { field: 'not_attempted', label: 'Not attempted' }, { field: 'correct', label: 'Correct' }] as action}
									<div class="flex min-w-0 items-center gap-1">
										<button class="min-h-11 min-w-0 flex-1 rounded-lg border px-1 text-xs font-semibold active:bg-slate-100 dark:border-slate-700 dark:active:bg-slate-800" onclick={() => countResult(chapter.key, subject, action.field as 'errors' | 'not_attempted' | 'correct', 1)}>{action.label} · {row?.[action.field as 'errors' | 'not_attempted' | 'correct'] ?? 0}</button>
										<button class="grid size-11 shrink-0 place-items-center rounded-lg border text-sm dark:border-slate-700" aria-label={`Undo ${action.label}`} onclick={() => countResult(chapter.key, subject, action.field as 'errors' | 'not_attempted' | 'correct', -1)}>-</button>
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>
			{#snippet footer()}
				<div class="flex flex-wrap items-center justify-between gap-2 text-sm">
					<span>Errors {errorModalTotals[subject].errors} · Not attempted {errorModalTotals[subject].notAttempted} · Correct {errorModalTotals[subject].correct}</span>
					<button class="min-h-11 rounded-lg bg-blue-700 px-4 font-semibold text-white" onclick={() => { if (closeModal(`test-errors-${subject}`)) closeErrorModal(subject); }}>Done</button>
				</div>
			{/snippet}
		</Modal>
	{/each}
{/if}
