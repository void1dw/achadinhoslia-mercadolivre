import { toShowcase } from '../products';
import type { Product, ShowcaseProduct } from '../types';

// Classificar cada produto é o trecho mais caro da vitrine. O resultado só depende dos campos
// do produto, então a chave os inclui por completo: qualquer edição gera nova chave (sem dado velho).
let memo = new Map<string, ShowcaseProduct | null>();

function productKey(product: Product): string {
	return JSON.stringify(product);
}

export function memoizedShowcase(products: Product[]): ShowcaseProduct[] {
	const next = new Map<string, ShowcaseProduct | null>();
	const keys = products.map(productKey);
	const missing: Product[] = [];
	const missingKeys: string[] = [];
	keys.forEach((key, index) => {
		const hit = memo.get(key);
		if (hit !== undefined) next.set(key, hit);
		else if (!next.has(key)) {
			next.set(key, null);
			missing.push(products[index]);
			missingKeys.push(key);
		}
	});
	missing.forEach((product, index) => {
		next.set(missingKeys[index], toShowcase([product])[0] ?? null);
	});
	memo = next;
	return keys.flatMap((key) => next.get(key) ?? []);
}
