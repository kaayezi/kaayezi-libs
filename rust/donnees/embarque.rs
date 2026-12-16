// Généré par outils/embarquer.py depuis donnees/ : ne pas modifier à la main.
// Données sous CC BY 4.0 (LICENSE de ce dossier) ; empreintes : celles des fichiers de donnees/.

/// Le manifeste des versions embarquées.
pub(crate) const MANIFEST: &str = include_str!("manifest.json");

/// Les exports embarqués, dans l'ordre du manifeste.
pub(crate) const EXPORTS: &[&str] = &[
    include_str!("CM.json"),
];
