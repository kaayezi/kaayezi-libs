//! Les tests de kaayezi-phone, sans dépendance (`cargo test`) : chaque cas de
//! conformite/cas/*.json, l'ordre des clés, la neutralité du code et les
//! données embarquées.
//!
//! KAAYEZI_CONFORMITE désigne un autre dossier de conformité (un jeu plus
//! complet tenu par les mainteneurs, ou celui du dépôt quand on rejoue le
//! paquet tel que crates.io le livre) ; un jeu dont un export manque est
//! sauté, et dit.

#[path = "../src/json.rs"]
mod json;

use std::fs;
use std::path::{Path, PathBuf};

use json::Value;
use kaayezi_phone::{embedded, embedded_versions, Referential};

fn racine() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
}

fn dossier() -> PathBuf {
    std::env::var_os("KAAYEZI_CONFORMITE")
        .map(PathBuf::from)
        .unwrap_or_else(|| racine().join("..").join("conformite"))
}

fn lire(chemin: &Path) -> Value {
    let texte = fs::read_to_string(chemin)
        .unwrap_or_else(|e| panic!("{} illisible : {e}", chemin.display()));
    json::parse(&texte).unwrap_or_else(|e| panic!("{} : {e}", chemin.display()))
}

/// Deux valeurs JSON égales, l'ordre des clés d'un objet mis à part ; l'entier n'égale jamais le booléen.
fn egales(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Object(x), Value::Object(y)) => {
            x.len() == y.len()
                && x.iter()
                    .all(|(k, v)| b.get(k).is_some_and(|w| egales(v, w)))
        }
        (Value::Array(x), Value::Array(y)) => {
            x.len() == y.len() && x.iter().zip(y).all(|(v, w)| egales(v, w))
        }
        _ => a == b,
    }
}

#[test]
fn chaque_cas_rend_la_reponse_attendue() {
    let dossier = dossier();
    let mut jeux: Vec<PathBuf> = fs::read_dir(dossier.join("cas"))
        .unwrap_or_else(|e| panic!("{} : {e}", dossier.display()))
        .map(|f| f.unwrap().path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    jeux.sort();
    let mut joues = 0;
    let mut echecs = Vec::new();
    for fichier in jeux {
        let jeu = lire(&fichier);
        let nom = fichier.file_stem().unwrap().to_string_lossy().to_string();
        let chemins: Vec<PathBuf> = jeu
            .get("exports")
            .and_then(Value::as_array)
            .unwrap()
            .iter()
            .map(|p| {
                dossier
                    .join("exports")
                    .join(format!("{}.json", p.as_str().unwrap()))
            })
            .collect();
        let manquants: Vec<String> = chemins
            .iter()
            .filter(|c| !c.is_file())
            .map(|c| c.file_name().unwrap().to_string_lossy().to_string())
            .collect();
        if !manquants.is_empty() {
            eprintln!(
                "  sauté : {nom}.json (export absent : {})",
                manquants.join(", ")
            );
            continue;
        }
        let referentiel = Referential::from_files(&chemins).unwrap();
        for cas in jeu.get("cases").and_then(Value::as_array).unwrap() {
            joues += 1;
            let id = cas.get("id").and_then(Value::as_str).unwrap();
            let saisie = cas.get("input").and_then(Value::as_str).unwrap();
            let pays = cas.get("country").and_then(Value::as_str);
            let reponse = json::parse(&referentiel.lookup(saisie, pays).to_json()).unwrap();
            if reponse.get("input") != Some(&Value::Str(saisie.to_string())) {
                echecs.push(format!("{nom} · {id} : input"));
            }
            for (cle, attendu) in cas.get("expect").and_then(Value::as_object).unwrap() {
                match reponse.get(cle) {
                    Some(obtenu) if egales(obtenu, attendu) => {}
                    obtenu => echecs.push(format!(
                        "{nom} · {id} : clé « {cle} », attendu {attendu:?}, obtenu {obtenu:?}"
                    )),
                }
            }
        }
    }
    assert!(
        echecs.is_empty(),
        "{} écart(s) :\n{}",
        echecs.len(),
        echecs.join("\n")
    );
    assert!(joues > 0, "aucun cas de conformité rejoué");
    eprintln!("  {joues} cas de conformité rejoués");
}

#[test]
fn la_reponse_a_toujours_les_memes_cles() {
    let xa = Referential::from_files([dossier().join("exports").join("XA.json")]).unwrap();
    let cles = [
        "input",
        "valid",
        "reason",
        "country",
        "flag",
        "e164",
        "national",
        "display",
        "type",
        "range",
        "operator",
        "mobile_money",
        "ported",
        "suggestion",
        "warnings",
        "referential_version",
    ];
    for saisie in ["70000000", "", "30000000", "abc", "+1"] {
        let reponse = json::parse(&xa.lookup(saisie, Some("XA")).to_json()).unwrap();
        let obtenues: Vec<&str> = reponse
            .as_object()
            .unwrap()
            .iter()
            .map(|(k, _)| k.as_str())
            .collect();
        assert_eq!(obtenues, cles, "{saisie:?}");
    }
}

#[test]
fn un_export_invalide_est_refuse() {
    for document in [r#"{"format": 2}"#, "[]", "pas du json"] {
        assert!(Referential::from_json([document]).is_err(), "{document}");
    }
}

#[test]
fn le_code_ne_nomme_aucun_pays() {
    let interdits = [
        "cm", "237", "camtel", "mtn", "orange", "nexttel", "viettel", "momo", "cameroun",
        "cameroon",
    ];
    for entree in fs::read_dir(racine().join("src")).unwrap() {
        let chemin = entree.unwrap().path();
        let texte = fs::read_to_string(&chemin).unwrap();
        // Comme \b…\b de Python : un mot est une suite de lettres, de chiffres et de soulignés.
        for mot in texte.split(|c: char| !(c.is_alphanumeric() || c == '_')) {
            assert!(
                !interdits.contains(&mot.to_lowercase().as_str()),
                "{} contient « {mot} »",
                chemin.display()
            );
        }
    }
}

#[test]
fn le_paquet_porte_sa_doc_et_ses_licences() {
    for nom in [
        "llms.txt",
        "README.md",
        "LICENSE",
        "donnees/manifest.json",
        "donnees/LICENSE",
        "donnees/embarque.rs",
    ] {
        assert!(racine().join(nom).is_file(), "{nom}");
    }
}

#[test]
fn les_donnees_embarquees_ont_leur_empreinte_et_se_chargent() {
    let manifeste = lire(&racine().join("donnees").join("manifest.json"));
    let entrees = manifeste.get("exports").and_then(Value::as_array).unwrap();
    for entree in entrees {
        let fichier = entree.get("file").and_then(Value::as_str).unwrap();
        let contenu = fs::read(racine().join("donnees").join(fichier)).unwrap();
        assert_eq!(
            Some(sha256(&contenu).as_str()),
            entree.get("sha256").and_then(Value::as_str),
            "{fichier}"
        );
    }
    assert_eq!(embedded().countries().len(), entrees.len());
    let versions: Vec<String> = embedded_versions().into_iter().map(|v| v.version).collect();
    let attendues: Vec<String> = entrees
        .iter()
        .map(|e| {
            e.get("version")
                .and_then(Value::as_str)
                .unwrap()
                .to_string()
        })
        .collect();
    assert_eq!(versions, attendues);
}

/// SHA-256 (FIPS 180-4), en hexadécimal : la bibliothèque standard n'en a pas.
fn sha256(message: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];
    let mut donnees = message.to_vec();
    donnees.push(0x80);
    while donnees.len() % 64 != 56 {
        donnees.push(0);
    }
    donnees.extend_from_slice(&((message.len() as u64) * 8).to_be_bytes());
    for bloc in donnees.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                bloc[4 * i],
                bloc[4 * i + 1],
                bloc[4 * i + 2],
                bloc[4 * i + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7]
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [
                t1.wrapping_add(t2),
                v[0],
                v[1],
                v[2],
                v[3].wrapping_add(t1),
                v[4],
                v[5],
                v[6],
            ];
        }
        for (a, b) in h.iter_mut().zip(v) {
            *a = a.wrapping_add(b);
        }
    }
    h.iter().map(|x| format!("{x:08x}")).collect()
}
