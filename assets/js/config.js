export const CONFIG = {
  artistName: 'Jérémy Haddad',
  brand: 'CouscousArt',
  email: 'jerem.haddad24@gmail.com',
  city: 'Marseille (Bouches-du-Rhône)',
  instagram: 'https://www.instagram.com/couscousart/',
  instagramHandle: '@couscousart',
  linkedin: 'https://www.linkedin.com/in/jeremy-haddad-42745735b/',
  portfolio: 'https://couscousman1.github.io/',

  // Envoi des demandes + fichiers (<= 10 Mo au total) par email, sans serveur.
  formEndpoint: 'https://formsubmit.co/jerem.haddad24@gmail.com',
  maxEmailAttachmentBytes: 9.5 * 1024 * 1024,
  maxFilesCount: 15,

  // Pour les fichiers plus lourds (gros .obj, .stl, vidéos de concept)
  bigFileTransferUrl: 'https://www.swisstransfer.com/fr-fr',
  altTransferUrl: 'https://wetransfer.com/',

  currency: '€',
  // Suppléments de finition indicatifs sur le prix de taille (modifiés par devis final).
  finishOptions: [
    { id: 'brut', label: 'Non peint (imprimé nettoyé)', short: 'Non peint', delta: 0 },
    { id: 'appret', label: 'Apprêt mastic lissé (prêt à peindre)', short: 'Apprêté', delta: 10 },
    { id: 'peint', label: 'Peint à la main + vernis', short: 'Peint main', delta: 25 },
  ],
  sizeOptions: [
    { id: 's', label: 'Taille S', sub: '15 à 30 €', shortLabel: 'S · 15–30 €', cartLabel: 'Taille S (15 à 30 €)' },
    { id: 'm', label: 'Taille M', sub: '35 à 45 €', shortLabel: 'M · 35–45 €', cartLabel: 'Taille M (35 à 45 €)' },
    { id: 'l', label: 'Taille L', sub: '50 à 70 €', shortLabel: 'L · 50–70 €', cartLabel: 'Taille L (50 à 70 €)' },
    { id: 'xl', label: 'Taille XL (30 à 35 cm)', sub: '75 à 85 €', shortLabel: 'XL · 30–35 cm', cartLabel: 'Taille XL — 30 à 35 cm (75 à 85 €)' },
    { id: 'sur-mesure', label: 'Sur mesure', sub: 'voir devis', shortLabel: 'Sur mesure', cartLabel: 'Taille sur mesure (voir devis)', customQuote: true },
  ],
};
