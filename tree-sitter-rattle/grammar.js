/**
 * @file Rattle grammar for tree-sitter
 * @license MIT
 *
 * Rattle is Rust plus contracts, ghost code and a few new forms. This grammar
 * extends tree-sitter-rust and adds those forms. The text inside a contract's
 * braces is AnTT; it is kept as one `antt` node so that editors can inject
 * AnTT's own grammar into it.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const rust = require('tree-sitter-rust/grammar');

// Words that start a contract clause (see rattle/compiler/syntax/src/parser/types.rt).
const CLAUSE_WORDS = [
  'requires',
  'ensures',
  'always',
  'canceled',
  'panics_only_if',
  'spec',
  'total_if',
];

module.exports = grammar(rust, {
  name: 'rattle',

  externals: $ => [
    $.string_content,
    $._raw_string_literal_start,
    $.raw_string_literal_content,
    $._raw_string_literal_end,
    $.float_literal,
    $._outer_block_doc_comment_marker,
    $._inner_block_doc_comment_marker,
    $._block_comment_content,
    $._line_doc_content,
    $.antt,
    $._error_sentinel,
  ],

  conflicts: ($, original) => original.concat([
    [$.foreign_mod_item, $.function_modifiers],
  ]),

  rules: {
    // ---------------------------------------------------------------- AnTT

    // `{ … }` holding AnTT text, which the scanner reads with its braces balanced.
    antt_block: $ => seq('{', optional($.antt), '}'),

    // ---------------------------------------------------------------- items

    _declaration_statement: ($, original) => choice(
      original,
      $.ghost_item,
      $.ghost_use,
    ),

    // `ghost { from A use b };`
    ghost_use: $ => seq('ghost', field('body', $.antt_block), ';'),

    // `ghost NAME: { type } = { value };`
    ghost_item: $ => seq(
      optional($.visibility_modifier),
      'ghost',
      field('name', $.identifier),
      optional(seq(':', field('type', $.antt_block))),
      optional(seq('=', field('value', $.antt_block))),
      ';',
    ),

    function_modifiers: $ => repeat1(choice(
      'async',
      'default',
      'const',
      'unsafe',
      'final',
      $.extern_modifier,
    )),

    function_item: $ => seq(
      optional($.visibility_modifier),
      optional($.function_modifiers),
      $._fn,
      field('name', choice($.identifier, $.metavariable)),
      field('type_parameters', optional($.type_parameters)),
      field('parameters', $.parameters),
      optional(seq('->', field('return_type', $._type))),
      optional($.where_clause),
      optional($.contract),
      field('body', $.block),
    ),

    function_signature_item: $ => seq(
      optional($.visibility_modifier),
      optional($.function_modifiers),
      $._fn,
      field('name', choice($.identifier, $.metavariable)),
      field('type_parameters', optional($.type_parameters)),
      field('parameters', $.parameters),
      optional(seq('->', field('return_type', $._type))),
      optional($.where_clause),
      optional($.contract),
      ';',
    ),

    // `asm fn` and `safe fn` are read as one token, so `asm` and `safe` stay plain names elsewhere.
    _fn: $ => choice(
      'fn',
      alias(token(seq('asm', /\s+/, 'fn')), $.asm_fn),
      alias(token(seq('safe', /\s+/, 'fn')), $.safe_fn),
    ),

    contract: $ => repeat1($.contract_clause),

    contract_clause: $ => choice(
      seq(
        field('kind', alias(choice(...CLAUSE_WORDS), $.clause_keyword)),
        optional('*'),
        optional(field('name', $.identifier)),
        field('body', $.antt_block),
      ),
      seq(
        field('kind', alias('ghost', $.clause_keyword)),
        field('name', $.identifier),
        ':',
        field('body', $.antt_block),
      ),
      seq(
        field('kind', alias('for', $.clause_keyword)),
        field('target', $.string_literal),
        field('body', $.antt_block),
      ),
    ),

    // `where` predicates, or `logic l` with no `where`.
    where_clause: $ => prec.right(choice(
      seq(
        'where',
        optional(seq(
          sepBy1(',', choice($.where_predicate, $.logic_predicate, $.level_bound)),
          optional(','),
        )),
      ),
      seq(
        $.logic_predicate,
        repeat(seq(',', choice($.where_predicate, $.logic_predicate, $.level_bound))),
        optional(','),
      ),
    )),

    logic_predicate: $ => seq('logic', field('level', $.identifier)),

    level_bound: $ => seq(
      field('left', $.identifier),
      '>=',
      field('right', $.level_expression),
    ),

    // `m + 16`, `max(a, b) + 1`
    level_expression: $ => prec.left(sepBy1('+', choice(
      $.integer_literal,
      $.identifier,
      seq($.identifier, '(', sepBy(',', $.level_expression), ')'),
      seq('{', $.level_expression, '}'),
    ))),

    type_parameters: $ => prec(1, seq(
      '<',
      sepBy1(',', seq(
        repeat($.attribute_item),
        choice(
          $.metavariable,
          $.type_parameter,
          $.lifetime_parameter,
          $.const_parameter,
          $.level_parameter,
        ),
      )),
      optional(','),
      '>',
    )),

    // `<level l>`
    level_parameter: $ => seq('level', field('name', $.identifier)),

    // `impl Ord for Point as ByX`
    impl_item: $ => seq(
      optional($.visibility_modifier),
      optional('unsafe'),
      'impl',
      field('type_parameters', optional($.type_parameters)),
      optional(seq(
        optional('!'),
        field('trait', choice(
          $._type_identifier,
          $.scoped_type_identifier,
          $.generic_type,
        )),
        'for',
      )),
      field('type', $._type),
      optional(seq('as', field('impl_name', $._type_identifier))),
      optional($.where_clause),
      choice(field('body', $.declaration_list), ';'),
    ),

    foreign_mod_item: $ => seq(
      optional($.visibility_modifier),
      optional('unsafe'),
      $.extern_modifier,
      choice(
        ';',
        field('body', $.declaration_list),
      ),
    ),

    struct_item: $ => seq(
      optional($.visibility_modifier),
      'struct',
      field('name', $._type_identifier),
      field('type_parameters', optional($.type_parameters)),
      choice(
        seq(
          optional($.where_clause),
          field('body', $.field_declaration_list),
        ),
        seq(
          field('body', $.ordered_field_declaration_list),
          optional($.where_clause),
          ';',
        ),
        seq(optional($.where_clause), ';'),
      ),
    ),

    // `Fn<0>(&T) -> U` names the level of a closure's trait.
    function_type: $ => seq(
      optional($.for_lifetimes),
      prec(15, seq(
        choice(
          seq(
            field('trait', choice(
              $._type_identifier,
              $.scoped_type_identifier,
            )),
            optional(field('type_arguments', $.type_arguments)),
          ),
          seq(
            optional($.function_modifiers),
            'fn',
            optional(field('type_arguments', $.type_arguments)),
          ),
        ),
        field('parameters', $.parameters),
      )),
      optional(seq('->', field('return_type', $._type))),
    ),

    let_declaration: $ => seq(
      'let',
      optional(choice($.mutable_specifier, $.pin_specifier)),
      field('pattern', $._pattern),
      optional(seq(':', field('type', $._type))),
      optional(seq('=', field('value', $._expression))),
      optional(seq('else', field('alternative', $.block))),
      ';',
    ),

    parameter: $ => seq(
      optional(choice($.mutable_specifier, $.pin_specifier)),
      field('pattern', choice(
        $._pattern,
        $.self,
      )),
      ':',
      field('type', $._type),
    ),

    // `pub type Token;` in an extern block
    associated_type: $ => seq(
      optional($.visibility_modifier),
      'type',
      field('name', $._type_identifier),
      field('type_parameters', optional($.type_parameters)),
      field('bounds', optional($.trait_bounds)),
      optional($.where_clause),
      ';',
    ),

    // Symbols like `≡` and `→` show up in macros that write contracts.
    _non_special_token: ($, original) => choice(
      original,
      alias(/[^\s\x00-\x7F\p{XID_Continue}]+/, $.antt_symbol),
    ),

    ref_pattern: $ => seq('ref', optional($.pin_specifier), $._pattern),

    // ---------------------------------------------------------------- fields

    ordered_field_declaration_list: $ => seq(
      '(',
      sepBy(',', seq(
        repeat($.attribute_item),
        optional($.visibility_modifier),
        optional('pin'),
        field('type', $._type),
      )),
      optional(','),
      ')',
    ),

    field_declaration_list: $ => seq(
      '{',
      sepBy(',', seq(repeat($.attribute_item), choice($.field_declaration, $.ghost_field))),
      optional(','),
      '}',
    ),

    field_declaration: $ => seq(
      optional($.visibility_modifier),
      optional('pin'),
      field('name', $._field_identifier),
      ':',
      field('type', $._type),
    ),

    // `ghost even: { n % 2 ≡ 0 }`
    ghost_field: $ => seq(
      optional($.visibility_modifier),
      'ghost',
      field('name', $._field_identifier),
      ':',
      field('type', $.antt_block),
    ),

    // ---------------------------------------------------------------- references

    // `pin mut` and `pin const`, as in `&pin mut T`. One token, so that `pin` stays a plain
    // name everywhere else.
    pin_specifier: _ => token(seq('pin', /\s+/, choice('mut', 'const'))),

    reference_type: $ => seq(
      '&',
      optional($.lifetime),
      optional(choice($.pin_specifier, $.mutable_specifier)),
      field('type', $._type),
    ),

    reference_expression: $ => prec(12, seq(
      '&',
      choice(
        seq('raw', choice('const', $.mutable_specifier)),
        $.pin_specifier,
        optional($.mutable_specifier),
      ),
      field('value', $._expression),
    )),

    self_parameter: $ => choice(
      alias(token(seq('pin', /\s+/, 'self')), $.pinned_self),
      $._plain_self_parameter,
    ),

    _plain_self_parameter: $ => seq(
      optional('&'),
      optional($.lifetime),
      optional(choice($.pin_specifier, $.mutable_specifier)),
      $.self,
    ),

    // ---------------------------------------------------------------- expressions

    _expression_ending_with_block: ($, original) => choice(
      original,
      $.do_finally_expression,
    ),

    // `do { … } finally { … }`
    do_finally_expression: $ => seq(
      'do',
      field('body', $.block),
      'finally',
      field('finally', $.block),
    ),

    async_block: $ => seq(
      'async',
      optional('move'),
      optional($.contract),
      $.block,
    ),

    closure_expression: $ => prec(-1, seq(
      optional('static'),
      optional('async'),
      optional('move'),
      field('parameters', $.closure_parameters),
      choice(
        seq(
          optional(seq('->', field('return_type', $._type))),
          optional($.contract),
          field('body', $.block),
        ),
        field('body', choice($._expression, '_')),
      ),
    )),

    // `prove! { P }` holds AnTT, not Rust tokens.
    macro_invocation: ($, original) => choice(
      original,
      prec(1, seq(
        field('macro', alias(token(seq('prove', '!')), $.prove_keyword)),
        field('body', $.antt_block),
      )),
    ),
  },
});

/**
 * @param {RuleOrLiteral} sep
 * @param {RuleOrLiteral} rule
 * @returns {SeqRule}
 */
function sepBy1(sep, rule) {
  return seq(rule, repeat(seq(sep, rule)));
}

/**
 * @param {RuleOrLiteral} sep
 * @param {RuleOrLiteral} rule
 * @returns {ChoiceRule}
 */
function sepBy(sep, rule) {
  return optional(sepBy1(sep, rule));
}
