import {defineCloudflareConfig} from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';
// Sem ISR/revalidação: todas as páginas são dinâmicas (dados vêm do D1 a cada requisição).
export default defineCloudflareConfig({incrementalCache:staticAssetsIncrementalCache});
