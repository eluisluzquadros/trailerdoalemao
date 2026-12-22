// Imagens ilustrativas (geradas por IA, ver ASSETS.md) para produtos ainda sem foto no painel.
// A foto enviada pela equipe sempre tem prioridade. Só entram itens cuja imagem corresponde ao lanche.
import type {Product} from './types';

const illustrations:Record<string,string>={
 'xis-salada':'xis-salada',
 'xis-calabresa':'xis-calabresa',
 'xis-frango-catupiry':'xis-frango-catupiry',
 'xis-coracao':'xis-coracao',
 'xis-2-sabores':'xis-2-sabores',
 'xis-4-sabores-frango-bacon-coracao-calabresa':'xis-4-sabores',
 'combo-hamburguer-somente-carne':'combo-hamburguer',
 'fritas-500g-cheddar-catupiry-bacon-ou-calabresa':'fritas-cheddar-bacon',
};

// Vitrine inicial do cardápio, na ordem em que aparece.
export const featuredIds=['xis-salada','xis-calabresa','xis-frango-catupiry','xis-coracao','combo-hamburguer-somente-carne','fritas-500g-cheddar-catupiry-bacon-ou-calabresa'];

export const photoFor=(p:Pick<Product,'id'|'image'>)=>p.image||(illustrations[p.id]?`/images/menu/${illustrations[p.id]}.webp`:'');
export const isIllustrative=(p:Pick<Product,'image'|'illustrative'>)=>p.illustrative||!p.image;
