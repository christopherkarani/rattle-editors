#!/usr/bin/env python3
"""Writes vscode/syntaxes/rattle.tmLanguage.json and injection.rattle.tmLanguage.json.

Rust's own grammar colors the code. The injection adds Rattle's forms, and colors the AnTT inside
contracts, ghost items and `prove!` with AnTT's grammar (antt.tmLanguage.json, from the rattle repo).
"""
import json
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "vscode" / "syntaxes"
CLAUSES = "requires|ensures|always|canceled|panics_only_if|spec|total_if"
SCHEMA = "https://raw.githubusercontent.com/martinring/tmlanguage/master/tmlanguage.json"
OPEN = {"name": "punctuation.section.braces.begin.antt.rattle"}


def braced(begin, captures, name):
    """A rule from `begin` (which ends with `{`) to the matching `}`, with AnTT inside."""
    return {
        "name": name,
        "begin": begin,
        "beginCaptures": captures,
        "end": r"\}",
        "endCaptures": {"0": {"name": "punctuation.section.braces.end.antt.rattle"}},
        "contentName": "meta.embedded.block.antt",
        "patterns": [{"include": "#antt-braces"}, {"include": "source.antt"}],
    }


main = {
    "$schema": SCHEMA,
    "name": "Rattle",
    "scopeName": "source.rattle",
    "comment": "Rattle is Rust with contracts and ghost code. Rust's own grammar colors the code; "
    "injection.rattle.tmLanguage.json adds Rattle's forms and AnTT inside contracts.",
    "patterns": [{"include": "source.rust"}],
}

inj = {
    "$schema": SCHEMA,
    "name": "Rattle contracts",
    "scopeName": "rattle.contracts.injection",
    "injectionSelector": "L:source.rattle -comment -string -meta.embedded.block.antt",
    "patterns": [
        {"include": "#clause"},
        {"include": "#target-clause"},
        {"include": "#ghost-use"},
        {"include": "#ghost-item"},
        {"include": "#ghost-field"},
        {"include": "#prove"},
        {"include": "#keywords"},
    ],
    "repository": {
        "antt-braces": {
            "begin": r"\{(?!-)",
            "end": r"\}",
            "beginCaptures": {"0": {"name": "punctuation.section.braces.begin.antt"}},
            "endCaptures": {"0": {"name": "punctuation.section.braces.end.antt"}},
            "patterns": [{"include": "#antt-braces"}, {"include": "source.antt"}],
        },
        # requires { P }, ensures name { Q }, ensures* { Q }, panics_only_if { … }, …
        "clause": braced(
            r"\b(" + CLAUSES + r")\b\s*(\*)?\s*([a-z_][A-Za-z0-9_]*)?\s*(\{)",
            {
                "1": {"name": "keyword.other.contract.rattle"},
                "2": {"name": "keyword.operator.star.rattle"},
                "3": {"name": "entity.name.label.contract.rattle"},
                "4": OPEN,
            },
            "meta.contract.rattle",
        ),
        # for "x86-64-v3" { … } on an asm fn
        "target-clause": braced(
            r"(?<=\)|\s)\b(for)\s+(\"[^\"]*\")\s*(\{)",
            {
                "1": {"name": "keyword.other.contract.rattle"},
                "2": {"name": "string.quoted.double.rattle"},
                "3": OPEN,
            },
            "meta.contract.target.rattle",
        ),
        # ghost { from A use b };
        "ghost-use": braced(
            r"\b(ghost)\s*(\{)",
            {"1": {"name": "keyword.other.ghost.rattle"}, "2": OPEN},
            "meta.ghost.use.rattle",
        ),
        # ghost NAME = { value }, and the `= {` half of `ghost NAME: { type } = { value }`
        "ghost-item": {
            "patterns": [
                braced(
                    r"\b(ghost)\s+([A-Za-z_][A-Za-z0-9_]*)\s*(=)\s*(\{)",
                    {
                        "1": {"name": "keyword.other.ghost.rattle"},
                        "2": {"name": "variable.other.ghost.rattle"},
                        "3": {"name": "keyword.operator.assignment.rattle"},
                        "4": OPEN,
                    },
                    "meta.ghost.item.rattle",
                ),
                braced(
                    r"(?<=\})\s*(=)\s*(\{)",
                    {"1": {"name": "keyword.operator.assignment.rattle"}, "2": OPEN},
                    "meta.ghost.item.rattle",
                ),
            ]
        },
        # ghost even: { n % 2 ≡ 0 } as a field, a ghost parameter or a ghost item's type
        "ghost-field": braced(
            r"\b(ghost)\s+([A-Za-z_][A-Za-z0-9_]*)\s*(:)\s*(\{)",
            {
                "1": {"name": "keyword.other.ghost.rattle"},
                "2": {"name": "variable.other.ghost.rattle"},
                "3": {"name": "punctuation.separator.colon.rattle"},
                "4": OPEN,
            },
            "meta.ghost.field.rattle",
        ),
        "prove": braced(
            r"\b(prove!)\s*(\{)",
            {"1": {"name": "entity.name.function.macro.rattle"}, "2": OPEN},
            "meta.prove.rattle",
        ),
        "keywords": {
            "patterns": [
                {
                    "match": r"\b(logic|level)\s+([a-z_][A-Za-z0-9_]*)",
                    "captures": {
                        "1": {"name": "keyword.other.level.rattle"},
                        "2": {"name": "entity.name.type.level.rattle"},
                    },
                },
                {"match": r"\b(asm|safe)(?=\s+fn\b)", "name": "storage.modifier.rattle"},
                {"match": r"\bfinal(?=\s+(fn|async|unsafe|const)\b)", "name": "storage.modifier.rattle"},
                {"match": r"\b(do)(?=\s*\{)", "name": "keyword.control.rattle"},
                {"match": r"(?<=\})\s*\b(finally)\b", "captures": {"1": {"name": "keyword.control.rattle"}}},
                {"match": r"\bpin(?=\s+(mut|const|self)\b)", "name": "storage.modifier.pin.rattle"},
                {"match": r"\b(ghost)\b", "name": "keyword.other.ghost.rattle"},
                {
                    "match": r"(?<=\s)(as)\s+([A-Z][A-Za-z0-9_]*)(?=\s*(\{|where\b))",
                    "captures": {
                        "1": {"name": "keyword.operator.as.rattle"},
                        "2": {"name": "entity.name.label.impl.rattle"},
                    },
                },
            ]
        },
    },
}

for name, grammar in [("rattle.tmLanguage.json", main), ("injection.rattle.tmLanguage.json", inj)]:
    (OUT / name).write_text(json.dumps(grammar, indent=2, ensure_ascii=False) + "\n")
