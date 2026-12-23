import { notify } from '../lib/common.mjs';

export default {
  async formSubmitted({ data }) {
    await notify([
      `📝 NOUVEAU DEVIS ${data.reference_dossier ?? ''}`,
      `${data.nom} — ${data.email}`,
      data.instagram && `Instagram : ${data.instagram}`,
      `Projet : ${data.type_projet} | Budget : ${data.budget}`,
      data.taille_quantite && `Taille / quantité : ${data.taille_quantite}`,
      data.delai_souhaite && `Pour quand : ${data.delai_souhaite}`,
      data.lien_fichiers && `Fichiers : ${data.lien_fichiers}`,
      '',
      data.message,
      data.panier_selection && `\n${data.panier_selection}`,
    ].filter((l) => l || l === '').join('\n'));
  },
};
