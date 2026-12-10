package main

import (
	"encoding/json"
	"os"
	"testing"
	"time"
)

func TestBuildView(t *testing.T) {
	raw := `{"season":16,"maxroll":[{"slug":"whirlwind-barbarian-guide","title":"Whirlwind Barbarian Endgame Build Guide","cls":"barbarian","type":"Endgame","profile":"qeyb7t0x","url":"https://maxroll.gg/d4/build-guides/whirlwind-barbarian-guide"}],
	"d4builds":[{"slug":"flay-barbarian-endgame","name":"Flay Barbarian","cls":"barbarian","type":"Endgame","url":"https://d4builds.gg/builds/flay-barbarian-endgame/"}],
	"rob":{"tier":[{"tier":"S","build":"Flay Barb","info":"150","url":"https://d4builds.gg/builds/flay-barbarian-endgame","cls":"barbarian","rank":1},{"tier":"A","build":"Whirlwind Barb","info":"147","url":"https://d4builds.gg/builds/1ea6e10e-05a9-4231-b178-c0b1cb98ad37/?var=1","cls":"barbarian","rank":2}],"leveling":[{"tier":"S","build":"Whirlwind Barb","url":"https://d4builds.gg/builds/whirlwind-barbarian-leveling","cls":"barbarian"}]},
	"loot":{"source":"d4builds.gg","bosses":[{"boss":"All Bosses","name":"All Bosses","all":["Azurewrath"]},{"boss":"Varshan","name":"Echo of Varshan","location":"Malignant Burrow","all":["Shard of Verathiel"],"byClass":{"barbarian":["Overkill"]}}]},
	"lootMaxroll":{"sections":[{"name":"Echo of Varshan","items":[{"id":1210594,"name":"100,000 Steps"}]},{"name":"Mythics","items":[{"id":241930,"name":"Andariel's Visage"}]}]},
	"bossInfo":{"bosses":[{"name":"Echo of Varshan","lines":["Material Required: 1 Lair Key."]}]}}`
	var s seasonRaw
	if err := json.Unmarshal([]byte(raw), &s); err != nil {
		t.Fatal(err)
	}
	v := buildView(&s)
	for _, b := range v.Builds {
		t.Logf("%s | %s | tier=%s", b.Src, b.Title, b.Tier)
	}
	if v.Builds[0].Tier != "A" || v.Builds[1].Tier != "S" {
		t.Fatalf("tier non trovati")
	}
	for _, b := range v.Bosses {
		t.Logf("boss %s (%s) items=%v info=%v", b.Name, b.ID, b.Items, b.Info)
	}
	for _, it := range v.Items {
		t.Logf("item %s %+v", it.Name, it.Sources)
	}
}

func TestEvents(t *testing.T) {
	for _, e := range upcomingEvents(time.Now(), 3) {
		t.Logf("%s %d-%d %s", e.Kind, e.Start, e.End, e.Title)
	}
}

func TestRotateGrid(t *testing.T) {
	if rotateGrid("abcd", 2, 1) != "cadb" {
		t.Fatalf("rotazione: %s", rotateGrid("abcd", 2, 1))
	}
}

func TestRealSeason(t *testing.T) {
	b, err := os.ReadFile("testdata/s15.json")
	if err != nil {
		t.Skip()
	}
	var s seasonRaw
	if err := json.Unmarshal(b, &s); err != nil {
		t.Fatal(err)
	}
	v := buildView(&s)
	tiers := 0
	for _, x := range v.Builds {
		if x.Tier != "" {
			tiers++
		}
	}
	t.Logf("build %d (con tier %d), oggetti %d, boss %d", len(v.Builds), tiers, len(v.Items), len(v.Bosses))
	if len(v.Builds) < 50 || len(v.Items) < 50 {
		t.Fatal("troppo pochi dati")
	}
}
