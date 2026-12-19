<script lang="ts">
	import { goto } from '$app/navigation';
	import { createTest, testsStore } from '#lib/tests.svelte.js';
	import { scoreTrend } from '#lib/insights.js';
	import { appStore } from '#lib/store.svelte.js';
	import { loadTests } from '#lib/tests.svelte.js';
	import TestTrend from '#lib/ui/TestTrend.svelte';

	let showForm = $state(false);
	let name = $state('');
	let numQuestions = $state('75');
	let timeMinutes = $state('180');
	const now = new Date();
	let date = $state(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
	let newestFirst = $derived([...testsStore.tests].reverse());
	let trend = $derived(scoreTrend(testsStore));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		const created = await createTest({
			name,
			num_questions: Number(numQuestions),
			time_minutes: Number(timeMinutes),
			test_date: date
		});
		if (!created) return;
		name = '';
		showForm = false;
		void goto(`/tests/${created.id}`);
	}
</script>

<svelte:head>
	<title>Tests | JEE Main 2027</title>
</svelte:head>

<section class="space-y-6">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<p class="text-sm font-semibold text-blue-700 dark:text-blue-300">Practice and review</p>
			<h1 class="mt-1 text-3xl font-black">Tests</h1>
			<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Plan tests, record analytics, and find what to revise next.</p>
		</div>
		<button class="min-h-11 rounded-xl bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800" onclick={() => (showForm = !showForm)}>{showForm ? 'Cancel' : 'Add test'}</button>
	</div>

	{#if testsStore.error}
		<div role="alert" class="rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
			{testsStore.error}
			<button class="ml-3 min-h-11 font-bold underline" onclick={() => void loadTests(testsStore.userId)}>Retry</button>
		</div>
	{/if}

	{#if showForm}
		<form class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2" onsubmit={submit}>
			<label class="text-sm font-medium sm:col-span-2">Test name
				<input class="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" bind:value={name} required placeholder="e.g. Full syllabus mock 1" />
			</label>
			<label class="text-sm font-medium">Number of questions
				<input class="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" bind:value={numQuestions} type="number" min="1" inputmode="numeric" required />
			</label>
			<label class="text-sm font-medium">Time (minutes)
				<input class="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" bind:value={timeMinutes} type="number" min="1" inputmode="numeric" required />
			</label>
			<label class="text-sm font-medium">Test date
				<input class="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700" bind:value={date} type="date" required />
			</label>
			<div class="flex items-end sm:justify-end">
				<button class="min-h-11 w-full rounded-xl bg-blue-700 px-4 py-2.5 font-semibold text-white sm:w-auto" type="submit">Create test</button>
			</div>
		</form>
	{/if}

	{#if trend.length >= 2}
		<div class="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
			<div>
				<h2 class="font-bold">Score trend</h2>
				<p class="text-xs text-slate-500 dark:text-slate-400">{trend.length} tests with analytics</p>
			</div>
			<TestTrend values={trend.map((item) => item.score)} />
		</div>
	{/if}

	{#if newestFirst.length}
		<div class="space-y-3">
			{#each newestFirst as test (test.id)}
				{@const analytics = testsStore.analytics.find((item) => item.test_id === test.id)}
				{@const plan = testsStore.plans.find((item) => item.test_id === test.id)}
				{@const recordedResults = testsStore.results.filter((item) => item.test_id === test.id).length}
				<a href={`/tests/${test.id}`} class="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-5">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="min-w-0 flex-1">
							<h2 class="truncate text-lg font-bold">{test.name}</h2>
							<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{test.test_date} · {test.num_questions} questions · {test.time_minutes} min</p>
						</div>
						{#if analytics}<span class="rounded-xl bg-blue-50 px-3 py-2 font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">Score {analytics.total_score}</span>{/if}
					</div>
					<div class="mt-3 flex flex-wrap gap-2 text-xs">
						<span class="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">{plan ? 'Plan' : 'No plan'}</span>
						<span class="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">{analytics ? 'Analytics' : 'No analytics'}</span>
						<span class="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">{recordedResults ? 'Errors recorded' : 'No errors recorded'}</span>
					</div>
				</a>
			{/each}
		</div>
	{:else}
		<div class="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
			<p class="text-lg font-bold">Your tests will appear here</p>
			<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Add a test to create a plan and start tracking results.</p>
			<button class="mt-5 min-h-11 rounded-xl bg-blue-700 px-4 py-2.5 font-semibold text-white" onclick={() => (showForm = true)}>Add test</button>
		</div>
	{/if}
</section>
