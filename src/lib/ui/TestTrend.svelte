<script lang="ts">
	let { values, label = 'Score trend' }: { values: number[]; label?: string } = $props();
	let points = $derived.by(() => {
		if (!values.length) return '';
		const min = Math.min(...values);
		const span = Math.max(...values) - min || 1;
		return values.map((value, index) => {
			const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
			const y = 34 - ((value - min) / span) * 28;
			return `${x},${y}`;
		}).join(' ');
	});
</script>

<svg viewBox="0 0 100 40" role="img" aria-label={label} class="h-12 w-28 overflow-visible text-blue-600">
	<polyline points={points} fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
	{#each values as value, index}
		{@const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100}
		{@const min = Math.min(...values)}
		{@const span = Math.max(...values) - min || 1}
		{@const y = 34 - ((value - min) / span) * 28}
		<circle cx={x} cy={y} r="2" fill="currentColor" />
	{/each}
</svg>
