# kaayezi-phone

Valider, normaliser et classer un numéro de téléphone hors ligne, avec le
référentiel ouvert de Kaayezi. · Validate, normalize and classify a phone
number offline, with the Kaayezi open referential.

Python 3.9 ou plus, bibliothèque standard seulement. · Python 3.9+,
standard library only.

```python
from kaayezi_phone import Referential, embedded_versions, lookup

# Les versions embarquées dans le paquet · The versions embedded in the package
embedded_versions()  # [{"country": …, "version": …, "sha256": …, "published_at": …}, …]
lookup("<numéro · number>", "<ISO>")

# Ou vos propres exports (format 1) · Or your own exports (format 1)
referential = Referential.from_files(["/path/to/XA.json"])
answer = referential.lookup("+990 70 00 00 00")
answer["valid"]                # True
answer["e164"]                 # "+99070000000"
answer["mobile_money"]         # {"rail": "ALPHA_MONEY_XA", "basis": "prefix"}
answer["ported"]               # None, toujours hors ligne · always offline
answer["referential_version"]  # "XA 2026.11.1"
```

La réponse est un dictionnaire aux clés de `POST /v1/numbers/lookup`, dans
le même ordre. Branchez-vous sur `reason` et `warnings` (codes stables,
jamais traduits). · The answer is a dict with the keys of
`POST /v1/numbers/lookup`, in the same order. Branch on `reason` and
`warnings` (stable codes, never translated).

Un export invalide lève `InvalidExportError` (une `ValueError`) : rien n'est
chargé. · An invalid export raises `InvalidExportError` (a `ValueError`):
nothing is loaded.

Tests : `python3 -m unittest discover -s tests`.

Code : MIT. Données embarquées (`kaayezi_phone/donnees/`) : CC BY 4.0. ·
Code: MIT. Embedded data (`kaayezi_phone/donnees/`): CC BY 4.0.
