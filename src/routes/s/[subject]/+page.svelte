<script lang="ts">
	import { page } from '$app/state';
	import { isPriority, PRIORITY_OPTIONS, SUBJECTS, SUBJECT_ORDER, type Priority } from '#lib/constants.js';
	import { addChapter, appStore, chapterProgress, effectivePriority } from '#lib/store.svelte.js';

	let filter = $state<'all' | Priority>('all');
	let sort = $state<'syllabus' | 'priority' | 'progress'>('syllabus');
	let newName = $state('');
	let subject = $derived(SUBJECT_ORDER.find((item) => item === page.params.subject) ?? null);
	let chapters = $derived.by(() => {
		if (!subject) return [];
		const result = appStore.chapters.filter((chapter) => chapter.subject === subject);
		const filtered = filter === 'all' ? result : result.filter((chapter) => effectivePriority(chapter) === filter);
		return [...filtered].sort((a, b) => {
			if (sort === 'priority') {
				const rank = (value: Priority | null) => PRIORITY_OPTIONS.findIndex((option) => option.value === value);
				return rank(effectivePriority(a)) - rank(effectivePriority(b)) || a.position - b.position;
			}
			if (sort === 'progress') return chapterProgress(a.key).percent - chapterProgress(b.key).percent;
			return a.position - b.position;
		});
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!subject) return;
		if (await addChapter(subject, newName)) newName = '';
	}
</script>

<svelte:head>
	<title>{subject ? SUBJECTS[subject].label : 'Subject not found'} | JEE Main 2027</title>
</svelte:head>

{#if !subject}
	<section class="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
		<h1 class="text-2xl font-bold">Subject not found</h1>
		<a class="mt-4 inline-block text-blue-700 underline dark:text-blue-300" href="/">Return to dashboard</a>
	</section>
{:else}
	<section class="space-y-6">
		<div>
			<p class="text-sm font-semibold text-blue-700 dark:text-blue-300">Subject</p>
			<h1 class="mt-1 text-3xl font-black">{SUBJECTS[subject].label}</h1>
			<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">{chapters.length} chapters</p>
		</div>
		<div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex flex-wrap gap-2">
				<button class:font-bold={filter === 'all'} class="rounded-full border px-3 py-1.5 text-sm" onclick={() => (filter = 'all')}>All</button>
				{#each PRIORITY_OPTIONS as option}
					<button class:font-bold={filter === option.value} class="rounded-full border px-3 py-1.5 text-sm" onclick={() => (filter = option.value)}>{option.label}</button>
				{/each}
			</div>
			<label class="flex items-center gap-2 text-sm">
				Sort
				<select class="rounded-lg border border-slate-300 bg-white px-2 py-2 dark:border-slate-700 dark:bg-slate-900" bind:value={sort}>
					<option value="syllabus">Syllabus order</option>
					<option value="priority">Priority</option>
					<option value="progress">Progress</option>
				</select>
			</label>
		</div>
		<div class="space-y-3">
			{#each chapters as chapter (chapter.key)}
				{@const progress = chapterProgress(chapter.key)}
				<a href={`/c/${chapter.key}`} class="block rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-5">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="font-semibold">{chapter.name}</p>
							<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{progress.done} / {progress.total} subtopics complete</p>
						</div>
						<span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold {effectivePriority(chapter) === 'high' ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200' : effectivePriority(chapter) === 'medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}">{effectivePriority(chapter) ?? 'No priority'}</span>
					</div>
					<div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
						<div class="h-full rounded-full bg-blue-600" style={`width:${progress.percent}%`}></div>
					</div>
				</a>
			{:else}
				<p class="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">No chapters match this filter.</p>
			{/each}
		</div>
		<form class="flex flex-col gap-2 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-700 sm:flex-row" onsubmit={submit}>
			<input class="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900" bind:value={newName} placeholder="New chapter name" aria-label="New chapter name" required />
			<button class="rounded-xl bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800" type="submit">Add chapter</button>
		</form>
	</section>
{/if}
