import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * Grava os secrets de leitura do GA4 no Worker a partir da chave JSON da conta
 * de serviço, sem imprimir nenhum valor.
 *
 * Uso:
 *   node scripts/configurar-ga4.mjs --chave caminho/da-chave.json --propriedade 123456789
 *   node scripts/configurar-ga4.mjs --chave chave.json --propriedade 123456789 --rotacionar-token
 *
 * Pré-requisitos (docs/ga4-reporting.md): Data API ativada no Google Cloud,
 * conta de serviço com chave JSON e o e-mail dela como Leitor na propriedade GA4.
 */

const args = process.argv.slice(2);
function option(name) {
	const index = args.indexOf(name);
	return index >= 0 ? args[index + 1] : undefined;
}

const keyPath = option('--chave');
const propertyId = option('--propriedade');
const rotateToken = args.includes('--rotacionar-token');

if (!keyPath || !propertyId || !/^\d+$/.test(propertyId)) {
	console.error(
		'Uso: node scripts/configurar-ga4.mjs --chave caminho/da-chave.json --propriedade ID_NUMERICO [--rotacionar-token]'
	);
	console.error(
		'O ID numérico fica no GA4 em Admin → Configurações da propriedade (não é o G-...).'
	);
	process.exit(2);
}

let key;
try {
	key = JSON.parse(readFileSync(keyPath, 'utf8'));
} catch {
	console.error(`Não consegui ler a chave JSON em: ${keyPath}`);
	process.exit(2);
}
if (key.type !== 'service_account' || !key.client_email || !key.private_key) {
	console.error('O arquivo não parece uma chave JSON de conta de serviço do Google Cloud.');
	process.exit(2);
}

function putSecret(name, value) {
	const result = spawnSync('npx', ['wrangler', 'secret', 'put', name], {
		input: value,
		encoding: 'utf8',
		shell: true
	});
	if (result.status !== 0) {
		console.error(`Falha ao gravar ${name}. Confira o login: npx wrangler whoami`);
		process.exit(1);
	}
	console.log(`OK  ${name} gravado (valor não exibido)`);
}

putSecret('GA4_PROPERTY_ID', propertyId);
putSecret('GA4_SERVICE_ACCOUNT_EMAIL', key.client_email);
putSecret('GA4_SERVICE_ACCOUNT_PRIVATE_KEY', key.private_key);
if (rotateToken) {
	putSecret('GA4_DASHBOARD_TOKEN', randomBytes(32).toString('hex'));
} else {
	console.log('—   GA4_DASHBOARD_TOKEN mantido (use --rotacionar-token para gerar um novo)');
}
console.log('\nPronto. Abra /admin: o tempo real e os relatórios devem carregar.');
console.log(
	'Se der erro de permissão, confira se o e-mail da conta de serviço é Leitor na propriedade.'
);
