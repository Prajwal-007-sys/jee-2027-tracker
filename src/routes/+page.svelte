<script lang="ts">
	import { SUBJECT_ORDER, SUBJECTS } from '#lib/constants.js';
	import { analyzeTest, scoreTrend, type InsightsData } from '#lib/insights.js';
	import { appStore, chapterProgress, effectivePriority, overallProgress, subjectProgress } from '#lib/store.svelte.js';
	import { testsStore } from '#lib/tests.svelte.js';
	import TestTrend from '#lib/ui/TestTrend.svelte';

	let overall = $derived(overallProgress());
	let latestTest = $derived([...testsStore.tests].reverse()[0]);
	let insightData = $derived<InsightsData>({
		tests: testsStore.tests,
		plans: testsStore.plans,
		analytics: testsStore.analytics,
		results: testsStore.results,
		chapters: appStore.chapters,
		topics: appStore.topics,
		subtopics: appStore.subtopics
	});
	let testInsight = $derived(latestTest ? analyzeTest(insightData, latestTest.id) : null);
	let trend = $derived(scoreTrend(testsStore));
	let priorityChapters = $derived(
		appStore.chapters
			.filter((chapter) => effectivePriority(chapter) === 'high')
			.map((chapter) => ({ chapter, progress: chapterProgress(chapter.key) }))
			.sort((a, b) => a.progress.percent - b.progress.percent)
			.slice(0, 10)
	);
</script>

<svelte:head>
	<title>Dashboard | JEE Main 2027</title>
	<meta name="description" content="Track your JEE Main 2027 syllabus preparation." />
</svelte:head>

<section class="space-y-8">
	<section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div>
				<p class="text-sm font-semibold text-blue-700 dark:text-blue-300">Test planning & analytics</p>
				<h2 class="mt-1 text-xl font-bold">Latest test</h2>
			</div>
			<a href="/tests" class="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold">All tests</a>
		</div>
		{#if latestTest}
			{@const latestAnalytics = testsStore.analytics.find((item) => item.test_id === latestTest.id)}
			<div class="mt-4 flex flex-wrap items-center justify-between gap-4">
				<a href={`/tests/${latestTest.id}`} class="min-w-0 flex-1">
					<p class="truncate text-lg font-bold">{latestTest.name}</p>
					<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{latestTest.test_date}</p>
				</a>
				<div class="flex items-center gap-4">
					{#if latestAnalytics}<p class="text-2xl font-black">Score {latestAnalytics.total_score}</p>{/if}
					{#if trend.length >= 2}<TestTrend values={trend.map((item) => item.score)} />{/if}
				</div>
			</div>
			{#if testInsight}
				<div class="mt-4 grid gap-2 sm:grid-cols-3">
					{#each SUBJECT_ORDER as subject}
						<div class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
							<span class="text-slate-500 dark:text-slate-400">{SUBJECTS[subject].shortLabel} accuracy</span>
							<strong class="float-right">{testInsight.subjects[subject].accuracy === null ? '—' : `${testInsight.subjects[subject].accuracy!.toFixed(1)}%`}</strong>
							{#if testInsight.comparisonPrevious?.subjects[subject].accuracy}
								<p class="mt-1 text-xs">{testInsight.comparisonPrevious.subjects[subject].accuracy!.value >= 0 ? '↑' : '↓'} {Math.abs(testInsight.comparisonPrevious.subjects[subject].accuracy!.value).toFixed(1)} percentage points vs previous</p>
							{/if}
						</div>
					{/each}
				</div>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<div>
						<h3 class="text-sm font-bold">Takeaways</h3>
						<ul class="mt-2 list-inside list-disc space-y-1 text-sm">{#each testInsight.takeaways.slice(0, 3) as takeaway}<li>{takeaway}</li>{/each}</ul>
					</div>
					<div>
						<h3 class="text-sm font-bold">Revise first</h3>
						{#if testInsight.reviseFirst.length}
							<ul class="mt-2 space-y-1 text-sm">{#each testInsight.reviseFirst.slice(0, 3) as chapter}<li><a class="font-medium text-blue-700 underline dark:text-blue-300" href={`/c/${chapter.key}`}>{chapter.name}</a> · {Math.round(chapter.errorRate * 100)}% errors</li>{/each}</ul>
						{:else}<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">No high-priority weak chapters right now.</p>{/if}
					</div>
				</div>
				<a href={`/tests/${latestTest.id}`} class="mt-4 inline-flex min-h-11 items-center font-semibold text-blue-700 underline dark:text-blue-300">Review latest test</a>
			{/if}
		{:else}
			<div class="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
				<p class="font-semibold">No test results yet</p>
				<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Create a test to plan targets and track your performance.</p>
				<a href="/tests" class="mt-3 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white">Add your first test</a>
			</div>
		{/if}
	</section>

	<div class="rounded-3xl bg-gradient-to-br from-blue-700 to-indigo-800 p-6 text-white shadow-lg sm:p-8">
		<p class="text-sm font-semibold uppercase tracking-[0.18em] text-blue-100">Your preparation</p>
		<h1 class="mt-2 text-3xl font-black sm:text-4xl">JEE Main 2027</h1>
		<p class="mt-5 text-5xl font-bold">{overall.percent}%</p>
		<p class="mt-1 text-sm text-blue-100">{overall.done} of {overall.total} subtopics completed</p>
		<div class="mt-5 h-2 overflow-hidden rounded-full bg-white/25">
			<div class="h-full rounded-full bg-white transition-all" style={`width:${overall.percent}%`}></div>
		</div>
	</div>

	<section>
		<div class="mb-4 flex items-end justify-between gap-3">
			<div>
				<h2 class="text-xl font-bold">Subjects</h2>
				<p class="text-sm text-slate-500 dark:text-slate-400">Choose a subject to continue</p>
			</div>
		</div>
		<div class="grid gap-3 sm:grid-cols-3">
			{#each SUBJECT_ORDER as subject}
				{@const result = subjectProgress(subject)}
				<a href={`/s/${subject}`} class="rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
					<div class="flex items-start justify-between gap-3">
						<h3 class="font-bold">{SUBJECTS[subject].label}</h3>
						<span class="text-sm font-semibold text-blue-700 dark:text-blue-300">{result.percent}%</span>
					</div>
					<div class="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
						<div class="h-full rounded-full bg-blue-600" style={`width:${result.percent}%`}></div>
					</div>
					<p class="mt-2 text-xs text-slate-500 dark:text-slate-400">{result.done}/{result.total} subtopics</p>
				</a>
			{/each}
		</div>
	</section>

	<section>
		<div class="mb-4">
			<h2 class="text-xl font-bold">High priority, least progress</h2>
			<p class="text-sm text-slate-500 dark:text-slate-400">A focused list of chapters to work on next</p>
		</div>
		{#if priorityChapters.length}
			<div class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
				{#each priorityChapters as item}
					<a href={`/c/${item.chapter.key}`} class="flex items-center gap-4 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60">
						<div class="min-w-0 flex-1">
							<p class="truncate font-semibold">{item.chapter.name}</p>
							<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{SUBJECTS[item.chapter.subject].label}</p>
							<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
								<div class="h-full rounded-full bg-blue-600" style={`width:${item.progress.percent}%`}></div>
							</div>
						</div>
						<span class="text-sm font-semibold tabular-nums">{item.progress.percent}%</span>
					</a>
				{/each}
			</div>
		{:else}
			<p class="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">No high-priority chapters yet.</p>
		{/if}
	</section>
</section>
