import { CATEGORY_BY_ID, categoryChain, resolveCategory } from '../categories';
import { parsePrice as parsePriceText } from '../format';
import { FEATURED_LIMIT, priceRangeError } from '../products';
import type { Product } from '../types';

/**
 * Planilha de produtos (CSV) — o formato de manutenção em massa do /admin.
 *
 * Exportação: separador `;`, BOM UTF-8 e preços com vírgula decimal, para abrir
 * direto no Excel pt-BR. Importação aceita `;` ou `,` como separador e preços
 * com vírgula ou ponto decimal.
 *
 * Colunas (cabeçalho da exportação; a importação aceita também os nomes em inglês):
 *   id; nome; categoria_id; categoria; preco; preco_maximo; preco_anterior;
 *   preco_anterior_maximo; imagem; link; publicado_em; destaque_top10
 *
 * Semântica da importação (ver upsertProducts):
 *   - linha com id existente  -> atualiza o produto;
 *   - linha com id novo       -> cria com esse id;
 *   - linha sem id            -> cria produto novo (id gerado);
 *   - produto ausente na planilha -> nunca é apagado nem alterado, exceto perder
 *     a posição do top 10 se uma linha importada pedir aquela posição;
 *   - destaque_top10: 1..10 ou vazio (fora do top 10);
 *   - categoria: vale `categoria_id` se preenchido; senão o texto de `categoria`
 *     precisa resolver na taxonomia (nome, alias ou caminho "Moda > Calças").
 */

export const CSV_COLUMNS = [
	'id',
	'nome',
	'categoria_id',
	'categoria',
	'preco',
	'preco_maximo',
	'preco_anterior',
	'preco_anterior_maximo',
	'imagem',
	'link',
	'publicado_em',
	'destaque_top10'
] as const;

const HEADER_ALIASES: Record<string, (typeof CSV_COLUMNS)[number]> = {
	id: 'id',
	nome: 'nome',
	name: 'nome',
	titulo: 'nome',
	categoria_id: 'categoria_id',
	category_id: 'categoria_id',
	categoria: 'categoria',
	category: 'categoria',
	preco: 'preco',
	price: 'preco',
	preco_maximo: 'preco_maximo',
	price_max: 'preco_maximo',
	preco_anterior: 'preco_anterior',
	previous_price: 'preco_anterior',
	preco_anterior_maximo: 'preco_anterior_maximo',
	previous_price_max: 'preco_anterior_maximo',
	imagem: 'imagem',
	image: 'imagem',
	link: 'link',
	url: 'link',
	publicado_em: 'publicado_em',
	published_at: 'publicado_em',
	destaque_top10: 'destaque_top10',
	featured_rank: 'destaque_top10',
	top10: 'destaque_top10'
};

function formatPrice(value: number | undefined): string {
	return value === undefined ? '' : value.toFixed(2).replace('.', ',');
}

/** Neutraliza fórmula de planilha (=, +, -, @ no início) sem perder o texto. */
function guardFormula(value: string): string {
	return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function escapeCell(value: string): string {
	const guarded = guardFormula(value);
	return /[";\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

/** CSV completo do catálogo, pronto para baixar e abrir no Excel. */
export function productsToCsv(products: Product[]): string {
	const lines = [CSV_COLUMNS.join(';')];
	for (const product of products) {
		const categoryName = product.categoryId
			? (CATEGORY_BY_ID.get(product.categoryId)?.name ?? product.category)
			: product.category;
		lines.push(
			[
				product.id,
				product.name,
				product.categoryId ?? '',
				categoryName,
				formatPrice(product.price),
				formatPrice(product.priceMax),
				formatPrice(product.previousPrice),
				formatPrice(product.previousPriceMax),
				product.image,
				product.url,
				product.publishedAt ?? '',
				product.featuredRank === undefined ? '' : String(product.featuredRank)
			]
				.map(escapeCell)
				.join(';')
		);
	}
	// BOM + CRLF: o Excel pt-BR reconhece acentos e separador sem assistente de importação.
	return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export type CsvRowError = { line: number; reason: string };

export type CsvImportParse = {
	/** Produtos válidos com a linha de origem, prontos para upsert (ids já resolvidos/gerados). */
	entries: { line: number; product: Product }[];
	errors: CsvRowError[];
	/** Linhas de dados lidas (sem o cabeçalho e sem linhas vazias). */
	totalRows: number;
};

/** Divide o texto em registros respeitando aspas, quebras dentro de aspas e BOM. */
function splitRecords(text: string, delimiter: string): { cells: string[]; line: number }[] {
	const records: { cells: string[]; line: number }[] = [];
	let record: string[] = [];
	let cell = '';
	let quoted = false;
	let physicalLine = 1;
	let recordLine = 1;
	const source = text.replace(/^\uFEFF/, '');
	for (let index = 0; index < source.length; index += 1) {
		const char = source[index];
		if (quoted) {
			if (char === '"') {
				if (source[index + 1] === '"') {
					cell += '"';
					index += 1;
				} else {
					quoted = false;
				}
			} else {
				if (char === '\n') physicalLine += 1;
				cell += char;
			}
		} else if (char === '"' && cell === '') {
			quoted = true;
		} else if (char === delimiter) {
			record.push(cell);
			cell = '';
		} else if (char === '\n' || char === '\r') {
			if (char === '\r' && source[index + 1] === '\n') index += 1;
			record.push(cell);
			cell = '';
			records.push({ cells: record, line: recordLine });
			record = [];
			physicalLine += 1;
			recordLine = physicalLine;
		} else {
			cell += char;
		}
	}
	if (cell !== '' || record.length > 0) {
		record.push(cell);
		records.push({ cells: record, line: recordLine });
	}
	return records;
}

function detectDelimiter(headerLine: string): string {
	const semicolons = (headerLine.match(/;/g) ?? []).length;
	const commas = (headerLine.match(/,/g) ?? []).length;
	return semicolons >= commas ? ';' : ',';
}

function parsePrice(raw: string, label: string, required: boolean): number | undefined {
	const text = raw.trim().replace(/^R\$\s*/i, '');
	if (!text) {
		if (required) throw new Error(`${label} é obrigatório.`);
		return undefined;
	}
	const value = parsePriceText(text);
	if (value === undefined || value <= 0 || value > 1_000_000)
		throw new Error(`${label} inválido: "${raw.trim()}".`);
	return Math.round(value * 100) / 100;
}

function parseHttpsUrl(raw: string, label: string): string {
	let parsed: URL;
	try {
		parsed = new URL(raw.trim());
	} catch {
		throw new Error(`${label} inválido: "${raw.trim()}".`);
	}
	if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
		throw new Error(`${label} deve começar com https://.`);
	return parsed.toString();
}

function unguardFormula(value: string): string {
	return value.startsWith("'") && /^[=+\-@]/.test(value.slice(1)) ? value.slice(1) : value;
}

/** Resolve a categoria da linha para um id aprovado da taxonomia. */
function resolveRowCategory(
	categoryId: string,
	categoryName: string
): { id: string; name: string } {
	if (categoryId) {
		const node = CATEGORY_BY_ID.get(categoryId);
		if (!node) throw new Error(`categoria_id desconhecido: "${categoryId}".`);
		if (!categoryChain(node.id).every((item) => item.status === 'approved'))
			throw new Error(`categoria ainda não aprovada: "${categoryId}".`);
		return { id: node.id, name: node.name };
	}
	if (!categoryName)
		throw new Error('categoria é obrigatória (preencha categoria_id ou categoria).');
	const resolution = resolveCategory(categoryName);
	if (resolution.status === 'unknown')
		throw new Error(
			`categoria desconhecida: "${categoryName}". Use um nome da taxonomia ou o categoria_id.`
		);
	if (resolution.status === 'ambiguous')
		throw new Error(
			`categoria ambígua: "${categoryName}". Use o caminho completo ou o categoria_id.`
		);
	if (resolution.status === 'pending')
		throw new Error(`categoria ainda não aprovada: "${categoryName}".`);
	return { id: resolution.category.id, name: resolution.category.name };
}

const REQUIRED_COLUMNS = ['nome', 'preco', 'imagem', 'link'] as const;

/**
 * Lê e valida a planilha linha a linha. Linhas inválidas não abortam a importação:
 * voltam em `errors` com número da linha e motivo, e as válidas seguem para o upsert.
 */
export function parseProductsCsv(
	text: string,
	options: { generateId?: () => string } = {}
): CsvImportParse {
	const generateId = options.generateId ?? (() => `manual-${crypto.randomUUID()}`);
	const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? '';
	const records = splitRecords(text, detectDelimiter(firstLine));
	const [headerRecord, ...rowRecords] = records;
	const header = headerRecord?.cells;
	if (!header) throw new Error('Planilha vazia: nenhum cabeçalho encontrado.');

	const columnIndex = new Map<string, number>();
	header.forEach((cell, index) => {
		const key = HEADER_ALIASES[cell.trim().toLowerCase()];
		if (key && !columnIndex.has(key)) columnIndex.set(key, index);
	});
	const missing = REQUIRED_COLUMNS.filter((column) => !columnIndex.has(column));
	if (missing.length > 0)
		throw new Error(
			`Cabeçalho sem as colunas obrigatórias: ${missing.join(', ')}. Exporte a planilha atual no /admin para usar como modelo.`
		);
	if (!columnIndex.has('categoria_id') && !columnIndex.has('categoria'))
		throw new Error('Cabeçalho sem categoria_id nem categoria.');

	const cell = (row: string[], column: (typeof CSV_COLUMNS)[number]): string => {
		const index = columnIndex.get(column);
		return index === undefined ? '' : unguardFormula((row[index] ?? '').trim());
	};

	const entries: { line: number; product: Product }[] = [];
	const errors: CsvRowError[] = [];
	const seenIds = new Set<string>();
	const seenUrls = new Set<string>();
	const seenRanks = new Map<number, number>();
	let totalRows = 0;

	rowRecords.forEach(({ cells: row, line }) => {
		if (row.every((value) => value.trim() === '')) return;
		totalRows += 1;
		try {
			const name = cell(row, 'nome').replace(/\s+/g, ' ');
			if (name.length < 2 || name.length > 200)
				throw new Error('nome deve ter entre 2 e 200 caracteres.');
			const category = resolveRowCategory(cell(row, 'categoria_id'), cell(row, 'categoria'));
			const price = parsePrice(cell(row, 'preco'), 'preco', true)!;
			const priceMax = parsePrice(cell(row, 'preco_maximo'), 'preco_maximo', false);
			const previousPrice = parsePrice(cell(row, 'preco_anterior'), 'preco_anterior', false);
			const previousPriceMax = parsePrice(
				cell(row, 'preco_anterior_maximo'),
				'preco_anterior_maximo',
				false
			);
			const rangeError = priceRangeError({ price, priceMax, previousPrice, previousPriceMax });
			if (rangeError) throw new Error(rangeError);
			const image = parseHttpsUrl(cell(row, 'imagem'), 'imagem');
			const url = parseHttpsUrl(cell(row, 'link'), 'link');

			const publishedRaw = cell(row, 'publicado_em');
			let publishedAt: string | undefined;
			if (publishedRaw) {
				const parsedDate = new Date(`${publishedRaw}T00:00:00Z`);
				if (
					!/^\d{4}-\d{2}-\d{2}$/.test(publishedRaw) ||
					Number.isNaN(parsedDate.getTime()) ||
					parsedDate.toISOString().slice(0, 10) !== publishedRaw
				)
					throw new Error(`publicado_em deve ser uma data válida AAAA-MM-DD: "${publishedRaw}".`);
				publishedAt = publishedRaw;
			}

			const rankRaw = cell(row, 'destaque_top10');
			let featuredRank: number | undefined;
			if (rankRaw) {
				const rank = Number(rankRaw);
				if (!Number.isInteger(rank) || rank < 1 || rank > FEATURED_LIMIT)
					throw new Error(`destaque_top10 deve ser de 1 a ${FEATURED_LIMIT} ou vazio.`);
				const firstLineWithRank = seenRanks.get(rank);
				if (firstLineWithRank !== undefined)
					throw new Error(
						`destaque_top10 ${rank} repetido (já usado na linha ${firstLineWithRank}).`
					);
				featuredRank = rank;
			}

			const id = cell(row, 'id') || generateId();
			if (id.length > 200) throw new Error('id muito longo (máximo 200 caracteres).');
			if (seenIds.has(id)) throw new Error(`id repetido na planilha: "${id}".`);
			if (seenUrls.has(url)) throw new Error('link repetido na planilha.');
			// Só consome id/link/posição depois de todas as validações da linha.
			seenIds.add(id);
			seenUrls.add(url);
			if (featuredRank !== undefined) seenRanks.set(featuredRank, line);

			entries.push({
				line,
				product: {
					id,
					name,
					category: category.name,
					categoryId: category.id,
					price,
					...(priceMax !== undefined ? { priceMax } : {}),
					...(previousPrice !== undefined ? { previousPrice } : {}),
					...(previousPriceMax !== undefined ? { previousPriceMax } : {}),
					image,
					url,
					// Sem publicado_em, a importação mantém a data do produto existente
					// (ou usa hoje para produto novo): ver importProductsCsv.
					...(publishedAt !== undefined ? { publishedAt } : {}),
					...(featuredRank !== undefined ? { featuredRank } : {})
				}
			});
		} catch (error) {
			errors.push({ line, reason: error instanceof Error ? error.message : 'linha inválida.' });
		}
	});

	return { entries, errors, totalRows };
}
