// Règles de prix et de livraison, partagées par le site et par le serveur de paiement.
import { CONFIG } from './config.js';

export const MAX_QTY = 10;

export const pricesOf = (p) => ({
  s: Number(p.price_s) || 15,
  m: Number(p.price_m) || 35,
  l: Number(p.price_l) || 50,
  xl: Number(p.price_xl) || 75,
});

// Prix unitaire en euros, ou null si la pièce doit passer par un devis.
export function computePrice(product, sizeId, finishId) {
  if (sizeId === 'sur-mesure') return null;
  const base = pricesOf(product)[sizeId];
  const finish = CONFIG.finishOptions.find((f) => f.id === finishId);
  if (typeof base !== 'number' || !finish) return null;
  return Math.max(1, Math.round(base + finish.delta));
}

// items : [{ size, qty }]. Renvoie des centimes, ou null si le colis est trop lourd pour Colissimo.
export function shippingCents(items) {
  const { packagingGrams, sizeGrams, colissimo } = CONFIG.shipping;
  const grams = items.reduce((sum, it) => sum + sizeGrams[it.size] * it.qty, packagingGrams);
  const bracket = colissimo.find(([maxGrams]) => grams <= maxGrams);
  return bracket ? bracket[1] : null;
}
