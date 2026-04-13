// ─── Categories ──────────────────────────────────────────────────────────────

const CATEGORIES: Array<{ title: string; props: Set<string> }> = [
	{
		title: 'Layout',
		props: new Set([
			'width',
			'height',
			'min-width',
			'max-width',
			'min-height',
			'max-height',
			'display',
			'position',
			'top',
			'right',
			'bottom',
			'left',
			'flex',
			'flex-direction',
			'flex-wrap',
			'flex-grow',
			'flex-shrink',
			'flex-basis',
			'align-items',
			'align-content',
			'align-self',
			'justify-content',
			'justify-items',
			'justify-self',
			'gap',
			'row-gap',
			'column-gap',
			'padding',
			'padding-top',
			'padding-right',
			'padding-bottom',
			'padding-left',
			'margin',
			'margin-top',
			'margin-right',
			'margin-bottom',
			'margin-left',
			'overflow',
			'overflow-x',
			'overflow-y',
		]),
	},
	{
		title: 'Typography',
		props: new Set([
			'font-family',
			'font-size',
			'font-weight',
			'font-style',
			'font-variant',
			'line-height',
			'letter-spacing',
			'text-align',
			'text-decoration',
			'text-transform',
			'text-indent',
			'text-overflow',
			'white-space',
			'word-break',
			'word-spacing',
			'color',
		]),
	},
	{
		title: 'Fill',
		props: new Set([
			'background',
			'background-color',
			'background-image',
			'background-size',
			'background-position',
			'background-repeat',
			'background-blend-mode',
		]),
	},
	{
		title: 'Stroke',
		props: new Set([
			'border',
			'border-top',
			'border-right',
			'border-bottom',
			'border-left',
			'border-width',
			'border-top-width',
			'border-right-width',
			'border-bottom-width',
			'border-left-width',
			'border-style',
			'border-color',
			'outline',
			'outline-width',
			'outline-style',
			'outline-color',
		]),
	},
	{
		title: 'Effects',
		props: new Set([
			'box-shadow',
			'filter',
			'backdrop-filter',
			'transform',
			'mix-blend-mode',
			'isolation',
		]),
	},
	{
		title: 'Style',
		props: new Set([
			'border-radius',
			'border-top-left-radius',
			'border-top-right-radius',
			'border-bottom-left-radius',
			'border-bottom-right-radius',
			'opacity',
			'visibility',
			'cursor',
			'pointer-events',
		]),
	},
];

// ─── Unit conversion ─────────────────────────────────────────────────────────

function convertToRem(value: string, scaleFactor: number): string {
	return value.replace(/(-?\d*\.?\d+)px/g, (_, num) => {
		const n = parseFloat(num);
		if (n === 0) return '0';
		return `${parseFloat((n / scaleFactor).toFixed(4))}rem`;
	});
}

function applyUnit(
	entries: [string, string][],
	unit: 'PIXEL' | 'SCALED',
	scaleFactor: number,
): [string, string][] {
	if (unit === 'PIXEL') return entries;
	return entries.map(([prop, value]) => [
		prop,
		convertToRem(value, scaleFactor),
	]);
}

// ─── Branch 1: Figma code panel ──────────────────────────────────────────────

function buildCodegenResults(entries: [string, string][]): CodegenResult[] {
	const categorized = new Set<string>();
	const results: CodegenResult[] = [];

	for (const category of CATEGORIES) {
		const matched = entries.filter(([prop]) => category.props.has(prop));
		if (matched.length === 0) continue;

		matched.forEach(([prop]) => categorized.add(prop));

		results.push({
			language: 'CSS',
			code: matched
				.map(([prop, value]) => `${prop}: ${value};`)
				.join('\n'),
			title: category.title,
		});
	}

	const uncategorized = entries.filter(([prop]) => !categorized.has(prop));
	if (uncategorized.length > 0) {
		results.push({
			language: 'CSS',
			code: uncategorized
				.map(([prop, value]) => `${prop}: ${value};`)
				.join('\n'),
			title: 'Other',
		});
	}

	return results;
}

// ─── Branch 2: localhost streaming ───────────────────────────────────────────

const SERVER_URL = 'http://localhost:9456/figma/selection';

async function sendSelection(css: string): Promise<void> {
	let response: Response;
	try {
		response = await fetch(SERVER_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'text/plain' },
			body: css,
		});
	} catch (err) {
		figma.notify(
			`Selection stream failed: ${(err as Error).message} — switch to CSS mode`,
			{
				error: true,
			},
		);
		return;
	}

	if (!response.ok) {
		figma.notify(
			`Selection stream error: ${response.status} ${response.statusText}`,
			{ error: true },
		);
	}
}

// ─── Main ────────────────────────────────────────────────────────────────────

figma.codegen.on('generate', async event => {
	const node = event.node;
	const { unit, scaleFactor = 16 } = figma.codegen.preferences;

	let css: Record<string, string>;

	try {
		css = await node.getCSSAsync();
	} catch (err) {
		const msg = `getCSSAsync failed: ${String(err)}`;
		figma.notify(msg, { error: true });
		sendSelection('');
		return [{ language: 'CSS', code: `/* ${msg} */`, title: 'CSS' }];
	}

	const rawEntries = Object.entries(css);

	if (rawEntries.length === 0) {
		sendSelection('');
		return [
			{
				language: 'CSS',
				code: '/* No CSS properties for this node */',
				title: 'CSS',
			},
		];
	}

	const entries = applyUnit(rawEntries, unit, scaleFactor);
	const flatCSS = entries
		.map(([prop, value]) => `${prop}: ${value};`)
		.join('\n');

	sendSelection(flatCSS);

	return buildCodegenResults(entries);
});
