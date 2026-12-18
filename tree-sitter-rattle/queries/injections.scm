; AnTT inside contracts, ghost items and `prove!`. The `antt` grammar reads a single term.
((antt) @injection.content
 (#set! injection.language "antt"))

((macro_invocation
  (token_tree) @injection.content)
 (#set! injection.language "rattle")
 (#set! injection.include-children))

((macro_rule
  (token_tree) @injection.content)
 (#set! injection.language "rattle")
 (#set! injection.include-children))

([(line_comment) (block_comment)] @injection.content
 (#set! injection.language "comment"))
