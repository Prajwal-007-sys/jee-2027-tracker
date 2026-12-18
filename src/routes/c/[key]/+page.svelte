<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { isPriority, isStatus, PRIORITY_OPTIONS, priorityLabel, STATUS_OPTIONS, SUBJECTS, type Priority } from '#lib/constants.js';
	import {
		addSubtopic,
		addTopic,
		appStore,
		chapterProgress,
		deleteChapter,
		deleteSubtopic,
		deleteTopic,
		descendantCounts,
		effectivePriority,
		topicProgress,
		updateChapter,
		updateSubtopic,
		updateTopic
	} from '#lib/store.svelte.js';

	let chapterKey = $derived(page.params.key ?? '');
	let chapter = $derived(appStore.chapters.find((item) => item.key === chapterKey));
	let topics = $derived(appStore.topics.filter((topic) => topic.chapter_key === chapterKey).sort((a, b) => a.position - b.position));
	let counts = $derived(descendantCounts(chapterKey));
	let progress = $derived(chapterProgress(chapterKey));
	let accuracy = $derived(chapter?.questions_attempted ? Math.round(((chapter.questions_attempted - chapter.mistakes) / chapter.questions_attempted) * 100) : 0);
	let confirmChapterDelete = $state(false);
	let confirmTopicDelete = $state('');
	let confirmSubtopicDelete = $state('');
	let newTopicName = $state('');
	let newSubtopicNames = $state<Record<string, string>>({});

	function renameChapter(value: string) {
		if (chapter && value.trim()) updateChapter(chapter.key, { name: value }, true);
	}

	function renameTopic(key: string, value: string) {
		if (value.trim()) updateTopic(key, { name: value }, true);
	}

	function renameSubtopic(key: string, value: string) {
		if (value.trim()) updateSubtopic(key, { name: value }, true);
	}

	function changeChapterPriority(value: string) {
		if (!chapter) return;
		updateChapter(chapter.key, { priority_override: isPriority(value) ? value : null });
	}

	function changeTopicPriority(key: string, value: string) {
		updateTopic(key, { priority_override: isPriority(value) ? value : null });
	}

	function changeChapterStatus(field: 'formulae_status' | 'pyq_practice_status' | 'errors_status', value: string) {
		if (chapter && isStatus(value)) updateChapter(chapter.key, { [field]: value });
	}

	function changeTopicStatus(key: string, value: string) {
		if (isStatus(value)) updateTopic(key, { practice_status: value });
	}

	function changeMetric(field: 'questions_given' | 'questions_attempted' | 'mistakes', raw: string) {
		if (!chapter) return;
		const value = Math.max(0, Number.parseInt(raw, 10) || 0);
		if (field === 'questions_given') {
			const attempted = Math.min(chapter.questions_attempted, value);
			updateChapter(chapter.key, {
				questions_given: value,
				questions_attempted: attempted,
				mistakes: Math.min(chapter.mistakes, attempted)
			}, true);
		} else if (field === 'questions_attempted') {
			const attempted = Math.min(chapter.questions_given, value);
			updateChapter(chapter.key, {
				questions_attempted: attempted,
				mistakes: Math.min(chapter.mistakes, attempted)
			}, true);
		} else {
			updateChapter(chapter.key, { mistakes: Math.min(chapter.questions_attempted, value) }, true);
		}
	}

	async function submitTopic(event: SubmitEvent) {
		event.preventDefault();
		if (await addTopic(chapterKey, newTopicName)) newTopicName = '';
	}

	async function submitSubtopic(event: SubmitEvent, topicKey: string) {
		event.preventDefault();
		const name = newSubtopicNames[topicKey] ?? '';
		if (await addSubtopic(topicKey, name)) newSubtopicNames[topicKey] = '';
	}

	async function confirmDeleteChapter() {
		if (!chapter) return;
		if (await deleteChapter(chapter.key)) void goto(`/s/${chapter.subject}`);
	}
</script>

<svelte:head>
	<title>{chapter?.name ?? 'Chapter not found'} | JEE Main 2027</title>
</svelte:head>

{#if !chapter}
	<section class="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
		<h1 class="text-2xl font-bold">Chapter not found</h1>
		<p class="mt-2 text-slate-500 dark:text-slate-400">This chapter may have been deleted or the link is invalid.</p>
		<a class="mt-4 inline-block text-blue-700 underline dark:text-blue-300" href="/">Return to dashboard</a>
	</section>
{:else}
	<section class="space-y-6">
		<a class="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300" href={`/s/${chapter.subject}`}>← {SUBJECTS[chapter.subject].label}</a>
		<div class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div class="min-w-[min(100%,18rem)] flex-1">
					<label class="sr-only" for="chapter-name">Chapter name</label>
					<input id="chapter-name" class="w-full border-b border-transparent bg-transparent text-2xl font-black focus:border-blue-500 focus:outline-none sm:text-3xl" value={chapter.name} oninput={(event) => renameChapter(event.currentTarget.value)} onblur={(event) => { if (!event.currentTarget.value.trim()) event.currentTarget.value = chapter.name; }} />
					<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">{progress.done} / {progress.total} subtopics · {progress.percent}% complete</p>
					<div class="mt-3 h-2 max-w-xl overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
						<div class="h-full rounded-full bg-blue-600" style={`width:${progress.percent}%`}></div>
					</div>
				</div>
				{#if !confirmChapterDelete}
					<button class="rounded-xl border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40" onclick={() => (confirmChapterDelete = true)}>Delete chapter</button>
				{:else}
					<div class="w-full rounded-xl bg-red-50 p-3 text-sm dark:bg-red-950/40 sm:w-auto">
						<p class="font-semibold text-red-800 dark:text-red-200">Delete this chapter and {counts.topics} topics / {counts.subtopics} subtopics?</p>
						<div class="mt-2 flex gap-2">
							<button class="rounded-lg bg-red-700 px-3 py-2 font-semibold text-white" onclick={confirmDeleteChapter}>Delete all</button>
							<button class="rounded-lg border px-3 py-2" onclick={() => (confirmChapterDelete = false)}>Cancel</button>
						</div>
					</div>
				{/if}
			</div>

			<div class="mt-6 grid gap-4 sm:grid-cols-2">
				<div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
					<p class="text-sm font-semibold">Priority</p>
					<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Default: {priorityLabel(chapter.default_priority)}</p>
					<div class="mt-2 flex flex-wrap items-center gap-2">
						<select aria-label="Chapter priority override" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" value={chapter.priority_override ?? ''} onchange={(event) => changeChapterPriority(event.currentTarget.value)}>
							<option value="">Use default</option>
							{#each PRIORITY_OPTIONS as option}<option value={option.value}>{option.label}</option>{/each}
						</select>
						<button class="text-sm text-blue-700 underline dark:text-blue-300" onclick={() => updateChapter(chapter.key, { priority_override: null })}>Reset to default</button>
						<span class="text-xs text-slate-500 dark:text-slate-400">Effective: {priorityLabel(effectivePriority(chapter))}</span>
					</div>
				</div>
				<div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
					<p class="text-sm font-semibold">Practice status</p>
					<div class="mt-2 grid gap-2">
						{#each [{ field: 'formulae_status', label: 'Formulae' }, { field: 'pyq_practice_status', label: 'PYQ practice' }, { field: 'errors_status', label: 'Errors' }] as item}
							<label class="flex items-center justify-between gap-3 text-sm">
								{item.label}
								<select class="rounded-lg border border-slate-300 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" value={chapter[item.field as 'formulae_status' | 'pyq_practice_status' | 'errors_status']} onchange={(event) => changeChapterStatus(item.field as 'formulae_status' | 'pyq_practice_status' | 'errors_status', event.currentTarget.value)}>
									{#each STATUS_OPTIONS as option}<option value={option.value}>{option.label}</option>{/each}
								</select>
							</label>
						{/each}
					</div>
				</div>
			</div>

			<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<label class="text-sm font-medium">Questions given
					<input class="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700" type="number" min="0" value={chapter.questions_given} oninput={(event) => changeMetric('questions_given', event.currentTarget.value)} />
				</label>
				<label class="text-sm font-medium">Attempted
					<input class="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700" type="number" min="0" max={chapter.questions_given} value={chapter.questions_attempted} oninput={(event) => changeMetric('questions_attempted', event.currentTarget.value)} />
				</label>
				<label class="text-sm font-medium">Mistakes
					<input class="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700" type="number" min="0" max={chapter.questions_attempted} value={chapter.mistakes} oninput={(event) => changeMetric('mistakes', event.currentTarget.value)} />
				</label>
				<div class="rounded-lg bg-blue-50 p-3 dark:bg-blue-950/40">
					<p class="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
					<p class="mt-1 text-xl font-bold">{accuracy}%</p>
				</div>
			</div>
			<label class="mt-4 block text-sm font-medium">Chapter notes
				<textarea class="mt-1.5 min-h-24 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" value={chapter.notes ?? ''} oninput={(event) => updateChapter(chapter.key, { notes: event.currentTarget.value || null }, true)} placeholder="Add reminders, formulas, or revision notes…"></textarea>
			</label>
		</div>

		<div class="space-y-3">
			<div class="flex items-center justify-between gap-3">
				<h2 class="text-xl font-bold">Topics <span class="text-sm font-normal text-slate-500">({topics.length})</span></h2>
			</div>
			{#each topics as topic (topic.key)}
				{@const topicResult = topicProgress(topic.key)}
				<details class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
					<summary class="flex cursor-pointer list-none items-center gap-3 p-4">
						<span class="min-w-0 flex-1 font-semibold">{topic.name}</span>
						<span class="text-xs text-slate-500">{topicResult.percent}%</span>
						<span class="rounded-full bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">{effectivePriority(topic) ?? 'No priority'}</span>
					</summary>
					<div class="space-y-4 border-t border-slate-200 p-4 dark:border-slate-800">
						<div class="grid gap-3 sm:grid-cols-2">
							<label class="text-xs font-semibold">Topic name
								<input class="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700" value={topic.name} oninput={(event) => renameTopic(topic.key, event.currentTarget.value)} onblur={(event) => { if (!event.currentTarget.value.trim()) event.currentTarget.value = topic.name; }} />
							</label>
							<label class="text-xs font-semibold">Practice status
								<select class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" value={topic.practice_status} onchange={(event) => changeTopicStatus(topic.key, event.currentTarget.value)}>
									{#each STATUS_OPTIONS as option}<option value={option.value}>{option.label}</option>{/each}
								</select>
							</label>
						</div>
						<div class="flex flex-wrap items-center gap-2 text-sm">
							<span class="text-slate-500 dark:text-slate-400">Default: {priorityLabel(topic.default_priority)}</span>
							<select aria-label="Topic priority override" class="rounded-lg border border-slate-300 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" value={topic.priority_override ?? ''} onchange={(event) => changeTopicPriority(topic.key, event.currentTarget.value)}>
								<option value="">Use default</option>
								{#each PRIORITY_OPTIONS as option}<option value={option.value}>{option.label}</option>{/each}
							</select>
							<button class="text-blue-700 underline dark:text-blue-300" onclick={() => updateTopic(topic.key, { priority_override: null })}>Reset to default</button>
						</div>
						<label class="block text-xs font-semibold">Topic notes
							<textarea class="mt-1 min-h-16 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700" value={topic.notes ?? ''} oninput={(event) => updateTopic(topic.key, { notes: event.currentTarget.value || null }, true)} placeholder="Optional notes"></textarea>
						</label>
						<div class="space-y-2">
							{#each appStore.subtopics.filter((item) => item.topic_key === topic.key).sort((a, b) => a.position - b.position) as subtopic (subtopic.key)}
								<div class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
									<input type="checkbox" class="size-4 accent-blue-700" aria-label={`Mark ${subtopic.name} done`} checked={subtopic.is_done} onchange={(event) => updateSubtopic(subtopic.key, { is_done: event.currentTarget.checked })} />
									<input class="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" value={subtopic.name} oninput={(event) => renameSubtopic(subtopic.key, event.currentTarget.value)} onblur={(event) => { if (!event.currentTarget.value.trim()) event.currentTarget.value = subtopic.name; }} />
									{#if subtopic.added}<span class="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">added</span>{/if}
									{#if confirmSubtopicDelete === subtopic.key}
										<button class="text-xs font-bold text-red-700 dark:text-red-300" onclick={() => void deleteSubtopic(subtopic.key).then((ok) => { if (ok) confirmSubtopicDelete = ''; })}>Confirm</button>
										<button class="text-xs" onclick={() => (confirmSubtopicDelete = '')}>Cancel</button>
									{:else}
										<button aria-label={`Delete ${subtopic.name}`} class="px-1 text-lg leading-none text-slate-400 hover:text-red-600" onclick={() => (confirmSubtopicDelete = subtopic.key)}>×</button>
									{/if}
								</div>
							{/each}
						</div>
						<form class="flex flex-col gap-2 sm:flex-row" onsubmit={(event) => submitSubtopic(event, topic.key)}>
							<input class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700" bind:value={newSubtopicNames[topic.key]} placeholder="New subtopic" aria-label="New subtopic name" required />
							<button class="rounded-lg border px-3 py-2 text-sm font-semibold" type="submit">Add subtopic</button>
						</form>
						<div class="flex justify-end">
							{#if confirmTopicDelete === topic.key}
								<div class="flex items-center gap-2 text-sm">
									<span>Delete topic and {appStore.subtopics.filter((item) => item.topic_key === topic.key).length} subtopics?</span>
									<button class="font-bold text-red-700 dark:text-red-300" onclick={() => void deleteTopic(topic.key).then((ok) => { if (ok) confirmTopicDelete = ''; })}>Confirm</button>
									<button onclick={() => (confirmTopicDelete = '')}>Cancel</button>
								</div>
							{:else}
								<button class="text-sm text-red-700 underline dark:text-red-300" onclick={() => (confirmTopicDelete = topic.key)}>Delete topic</button>
							{/if}
						</div>
					</div>
				</details>
			{/each}
			<form class="flex flex-col gap-2 rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-700 sm:flex-row" onsubmit={submitTopic}>
				<input class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" bind:value={newTopicName} placeholder="New topic name" aria-label="New topic name" required />
				<button class="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white" type="submit">Add topic</button>
			</form>
		</div>
	</section>
{/if}
