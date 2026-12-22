// Les tests du paquet, bibliothèque standard seulement (`go test ./...`) :
// chaque cas de conformite/cas/*.json, l'ordre des clés, la neutralité du
// code et les données embarquées.
//
// KAAYEZI_CONFORMITE désigne un autre dossier de conformité (un jeu plus
// complet tenu par les mainteneurs, ou celui du dépôt quand on rejoue le
// module tel que le proxy Go le livre) ; un jeu dont un export manque est
// sauté, et dit. Hors du dépôt et sans cette variable, les cas ne sont pas
// là (le module ne les emporte pas) : ces tests se sautent, et le disent.
package phone

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"strings"
	"testing"
)

func dossier() string {
	if d := os.Getenv("KAAYEZI_CONFORMITE"); d != "" {
		return d
	}
	return filepath.Join("..", "..", "conformite")
}

// Chez qui installe le module (`go test all`), le dossier du dépôt n'existe
// pas. Un dossier désigné mais absent reste, lui, un échec.
func exigeLesCas(t *testing.T) {
	t.Helper()
	if os.Getenv("KAAYEZI_CONFORMITE") != "" {
		return
	}
	if _, err := os.Stat(dossier()); errors.Is(err, os.ErrNotExist) {
		t.Skip("hors du dépôt : KAAYEZI_CONFORMITE désigne le dossier des cas")
	}
}

func decode(t *testing.T, content []byte) any {
	t.Helper()
	decoder := json.NewDecoder(bytes.NewReader(content))
	decoder.UseNumber()
	var v any
	if err := decoder.Decode(&v); err != nil {
		t.Fatal(err)
	}
	return v
}

func lire(t *testing.T, chemin string) any {
	t.Helper()
	content, err := os.ReadFile(chemin)
	if err != nil {
		t.Fatal(err)
	}
	return decode(t, content)
}

func TestChaqueCasRendLaReponseAttendue(t *testing.T) {
	exigeLesCas(t)
	jeux, _ := filepath.Glob(filepath.Join(dossier(), "cas", "*.json"))
	joues := 0
	for _, fichier := range jeux {
		jeu := lire(t, fichier).(map[string]any)
		nom := strings.TrimSuffix(filepath.Base(fichier), ".json")
		var chemins, manquants []string
		for _, p := range jeu["exports"].([]any) {
			chemin := filepath.Join(dossier(), "exports", p.(string)+".json")
			if _, err := os.Stat(chemin); err != nil {
				manquants = append(manquants, p.(string)+".json")
			}
			chemins = append(chemins, chemin)
		}
		if len(manquants) > 0 {
			t.Logf("sauté : %s.json (export absent : %s)", nom, strings.Join(manquants, ", "))
			continue
		}
		referentiel, err := FromFiles(chemins...)
		if err != nil {
			t.Fatal(err)
		}
		for _, c := range jeu["cases"].([]any) {
			cas := c.(map[string]any)
			joues++
			pays, _ := cas["country"].(string)
			texte, err := json.Marshal(referentiel.Lookup(cas["input"].(string), pays))
			if err != nil {
				t.Fatal(err)
			}
			reponse := decode(t, texte).(map[string]any)
			if reponse["input"] != cas["input"] {
				t.Errorf("%s · %s : input", nom, cas["id"])
			}
			for cle, attendu := range cas["expect"].(map[string]any) {
				obtenu, present := reponse[cle]
				if !present || !reflect.DeepEqual(obtenu, attendu) {
					t.Errorf("%s · %s : clé « %s », attendu %#v, obtenu %#v", nom, cas["id"], cle, attendu, obtenu)
				}
			}
		}
	}
	if joues == 0 {
		t.Fatal("aucun cas de conformité rejoué")
	}
	t.Logf("%d cas de conformité rejoués", joues)
}

func TestLaReponseAToujoursLesMemesCles(t *testing.T) {
	exigeLesCas(t)
	xa, err := FromFiles(filepath.Join(dossier(), "exports", "XA.json"))
	if err != nil {
		t.Fatal(err)
	}
	cles := []string{"input", "valid", "reason", "country", "flag", "e164", "national", "display", "type", "range",
		"operator", "mobile_money", "ported", "suggestion", "warnings", "referential_version"}
	for _, saisie := range []string{"70000000", "", "30000000", "abc", "+1"} {
		texte, _ := json.Marshal(xa.Lookup(saisie, "XA"))
		decoder := json.NewDecoder(bytes.NewReader(texte))
		decoder.Token()
		var obtenues []string
		for decoder.More() {
			cle, _ := decoder.Token()
			obtenues = append(obtenues, cle.(string))
			var ignore json.RawMessage
			decoder.Decode(&ignore)
		}
		if !reflect.DeepEqual(obtenues, cles) {
			t.Errorf("%q : %v", saisie, obtenues)
		}
	}
}

func TestUnExportInvalideEstRefuse(t *testing.T) {
	for _, document := range []string{`{"format": 2}`, "[]", "pas du json"} {
		_, err := New([]byte(document))
		var invalide *InvalidExportError
		if !errors.As(err, &invalide) {
			t.Errorf("%s : %v", document, err)
		}
	}
}

func TestLeCodeNeNommeAucunPays(t *testing.T) {
	interdits := regexp.MustCompile(`(?i)\b(CM|237|camtel|mtn|orange|nexttel|viettel|MOMO|cameroun|cameroon)\b`)
	fichiers, _ := filepath.Glob("*.go")
	for _, fichier := range fichiers {
		if strings.HasSuffix(fichier, "_test.go") {
			continue // les tests nomment ce qu'ils refusent
		}
		texte, _ := os.ReadFile(fichier)
		if trouve := interdits.Find(texte); trouve != nil {
			t.Errorf("%s contient « %s »", fichier, trouve)
		}
	}
}

func TestLePaquetPorteSaDocEtSesLicences(t *testing.T) {
	for _, nom := range []string{"../llms.txt", "../README.md", "../LICENSE", "donnees/manifest.json", "donnees/LICENSE"} {
		if _, err := os.Stat(nom); err != nil {
			t.Error(nom)
		}
	}
}

func TestLesDonneesEmbarqueesOntLeurEmpreinteEtSeChargent(t *testing.T) {
	entrees := readManifest().Exports
	for _, entree := range entrees {
		contenu, err := donnees.ReadFile("donnees/" + entree.File)
		if err != nil {
			t.Fatal(err)
		}
		somme := sha256.Sum256(contenu)
		if hex.EncodeToString(somme[:]) != entree.SHA256 {
			t.Errorf("%s : empreinte", entree.File)
		}
	}
	if len(Embedded().Countries()) != len(entrees) {
		t.Error("pays embarqués")
	}
	for i, v := range EmbeddedVersions() {
		if v.Version != entrees[i].Version || v.Origin == "" {
			t.Errorf("version embarquée %d", i)
		}
	}
}
