package main

import "testing"

func TestParseMacroKey(t *testing.T) {
	cases := []struct {
		in   string
		mods int
		key  uint16
		ok   bool
	}{{"Q", 0, 'Q', true}, {"Shift+RMB", 1, 0x02, true}, {"Ctrl+Shift+F2", 2, 0x71, true}, {"Num+", 0, 0x6B, true},
		{"Shift+Num+", 1, 0x6B, true}, {"MB5", 0, 0x06, true}, {"", 0, 0, false}, {"Boh", 0, 0, false}}
	for _, c := range cases {
		m, k, ok := parseMacroKey(c.in)
		if ok != c.ok || (ok && (k != c.key || len(m) != c.mods)) {
			t.Errorf("%q → %v %x %v", c.in, m, k, ok)
		}
	}
}
