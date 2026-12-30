package tree_sitter_rattle_test

import (
	"testing"

	tree_sitter_rattle "github.com/christopherkarani/rattle-editors/tree-sitter-rattle/bindings/go"
	tree_sitter "github.com/tree-sitter/go-tree-sitter"
)

func TestCanParseAContract(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_rattle.Language())
	if language == nil {
		t.Fatal("Error loading Rattle grammar")
	}

	parser := tree_sitter.NewParser()
	defer parser.Close()
	if err := parser.SetLanguage(language); err != nil {
		t.Fatal(err)
	}

	tree := parser.Parse([]byte("fn half(n: usize) -> usize\n    requires { 0 < n }\n{\n    n / 2\n}\n"), nil)
	defer tree.Close()
	if root := tree.RootNode(); root.HasError() {
		t.Errorf("unexpected syntax error: %s", root.ToSexp())
	}
}
