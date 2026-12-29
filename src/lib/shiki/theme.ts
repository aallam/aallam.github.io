/**
 * Shiki theme that maps TextMate scopes onto the existing `--code-*` design tokens.
 *
 * All colors are CSS custom properties defined in `src/styles/base/theme.css`, so light, dark,
 * and print palettes stay in the existing token source.
 */
export const aallamShikiTheme = {
  name: "aallam",
  type: "dark" as const,
  colors: {
    "editor.background": "var(--color-code-surface)",
    "editor.foreground": "inherit",
  },
  tokenColors: [
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: "var(--code-comment)", fontStyle: "italic" },
    },
    {
      scope: [
        "comment.block.documentation",
        "comment.block.documentation punctuation.definition.comment",
      ],
      settings: { foreground: "var(--code-heading)", fontStyle: "bold italic" },
    },
    {
      scope: [
        "string",
        "string.quoted",
        "string.quoted.single",
        "string.quoted.double",
        "string.quoted.single.shell",
        "string.quoted.double.shell",
        "string.quoted.other",
        "string.template",
        "string.interpolated",
        "string.other",
        "punctuation.definition.string",
        "constant.character.escape",
        "variable.string-escape",
        "string.quoted.other.lt-gt.include",
      ],
      settings: { foreground: "var(--code-string)" },
    },
    {
      scope: ["string.regexp"],
      settings: { foreground: "var(--code-regex)" },
    },
    {
      scope: ["string.regexp.unquoted.shell", "string.unquoted.pattern.shell"],
      settings: { foreground: "inherit" },
    },
    {
      scope: [
        "string.unquoted",
        "string.unquoted.argument",
        "string.unquoted.argument.shell",
        "string.unquoted.plain.out",
      ],
      settings: { foreground: "inherit" },
    },
    {
      scope: ["constant.numeric"],
      settings: { foreground: "var(--code-number)" },
    },
    {
      scope: ["constant.language"],
      settings: { foreground: "inherit", fontStyle: "bold" },
    },
    {
      scope: ["constant.other", "variable.other.constant.tla"],
      settings: { foreground: "var(--code-name-accent)" },
    },
    {
      scope: ["constant.other.option", "constant.other.option.dash.shell"],
      settings: { foreground: "var(--code-tag)" },
    },
    {
      scope: ["variable.other.constant", "variable.other.constant.property"],
      settings: { foreground: "inherit" },
    },
    {
      scope: ["variable.other.tla", "variable.other.python"],
      settings: { foreground: "var(--code-name)" },
    },
    {
      scope: [
        "variable.other.normal.shell",
        "variable.other.assignment.shell",
        "variable.parameter.positional.shell",
        "punctuation.definition.variable.shell",
      ],
      settings: { foreground: "var(--code-name-accent)" },
    },
    {
      scope: [
        "keyword",
        "keyword.control",
        "keyword.hard",
        "keyword.soft",
        "keyword.declaration",
        "keyword.other",
        "storage.modifier",
        "storage.type",
        "storage.type.function",
        "storage.type.function.arrow",
        "keyword.operator",
        "keyword.operator.assignment",
        "keyword.operator.arithmetic",
        "keyword.operator.comparison",
        "keyword.operator.logical",
        "keyword.operator.new",
        "keyword.operator.range",
      ],
      settings: { foreground: "inherit", fontStyle: "bold" },
    },
    {
      scope: [
        "storage.type.primitive",
        "storage.type.primitive.array",
        "storage.type.built-in.primitive",
        "storage.type.tla",
        "source.java storage.type.java",
      ],
      settings: { foreground: "var(--code-type)", fontStyle: "bold" },
    },
    {
      scope: [
        "entity.name.type",
        "entity.name.type.class",
        "entity.name.type.class.extension",
        "entity.other.inherited-class",
        "support.type",
        "support.class",
      ],
      settings: { foreground: "var(--code-type)", fontStyle: "bold" },
    },
    {
      scope: [
        "entity.name.function",
        "entity.name.function.call",
        "entity.name.function.declaration",
        "entity.name.function.reference",
      ],
      settings: { foreground: "var(--code-function)", fontStyle: "bold" },
    },
    {
      scope: ["support.class.promise"],
      settings: { foreground: "var(--code-name-builtins)", fontStyle: "normal" },
    },
    {
      scope: ["support.function.builtin", "support.function"],
      settings: { foreground: "var(--code-name-builtins)", fontStyle: "normal" },
    },
    {
      scope: ["support.function.builtin.shell"],
      settings: { foreground: "var(--code-name-builtins)" },
    },
    {
      scope: ["entity.name.tag"],
      settings: { foreground: "var(--code-tag)" },
    },
    {
      scope: ["entity.name.tag.yaml"],
      settings: { foreground: "var(--code-name-accent)" },
    },
    {
      scope: ["entity.other.attribute-name"],
      settings: { foreground: "var(--code-name-accent)" },
    },
    {
      scope: ["entity.name.command.shell", "entity.name.function.call.shell"],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: [
        "meta.preprocessor",
        "keyword.control.directive.include",
        "punctuation.definition.directive",
      ],
      settings: { foreground: "var(--code-heading)", fontStyle: "bold" },
    },
    {
      scope: ["string.quoted.other.lt-gt.include"],
      settings: { foreground: "inherit" },
    },
    {
      scope: ["invalid", "invalid.illegal"],
      settings: {
        foreground: "var(--code-error-text)",
        background: "var(--code-error-bg)",
      },
    },
    {
      scope: ["markup.inserted", "meta.diff.header.to-file", "punctuation.definition.inserted"],
      settings: {
        foreground: "var(--code-diff-text)",
        background: "var(--code-diff-insert-bg)",
      },
    },
    {
      scope: ["markup.deleted", "meta.diff.header.from-file", "punctuation.definition.deleted"],
      settings: {
        foreground: "var(--code-diff-text)",
        background: "var(--code-diff-delete-bg)",
      },
    },
    {
      scope: ["markup.changed", "punctuation.definition.changed"],
      settings: { foreground: "var(--code-heading)" },
    },
    {
      scope: ["emphasis"],
      settings: { fontStyle: "italic" },
    },
    {
      scope: ["strong"],
      settings: { fontStyle: "bold" },
    },
    {
      scope: ["meta.object-literal.key"],
      settings: { foreground: "var(--code-name-accent)" },
    },
    {
      scope: ["punctuation.separator.key-value"],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: [
        "variable.other.object.ts",
        "variable.other.property.ts",
        "variable.other.object.js",
        "variable.other.property.js",
        "variable.other.object.tsx",
        "variable.other.property.tsx",
        "variable.other.object.jsx",
        "variable.other.property.jsx",
        "punctuation.definition.template-expression.begin.ts",
        "punctuation.definition.template-expression.end.ts",
        "punctuation.definition.template-expression.begin.js",
        "punctuation.definition.template-expression.end.js",
        "punctuation.definition.template-expression.begin.tsx",
        "punctuation.definition.template-expression.end.tsx",
        "punctuation.definition.template-expression.begin.jsx",
        "punctuation.definition.template-expression.end.jsx",
        "meta.template.expression punctuation.accessor",
      ],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: ["meta.parameters entity.name.function"],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: [
        "punctuation.definition.string.begin.ts",
        "punctuation.definition.string.end.ts",
        "punctuation.definition.string.begin.tsx",
        "punctuation.definition.string.end.tsx",
        "punctuation.definition.string.begin.js",
        "punctuation.definition.string.end.js",
        "punctuation.definition.string.begin.jsx",
        "punctuation.definition.string.end.jsx",
      ],
      settings: { foreground: "inherit" },
    },
    {
      scope: [
        "source.java punctuation.section",
        "source.java punctuation.terminator",
        "source.java punctuation.definition.parameters",
        "source.java punctuation.definition.arguments",
        "source.java punctuation.definition.block",
        "source.java punctuation.definition.array",
        "source.java punctuation.separator",
        "source.java punctuation.bracket",
        "source.java punctuation.accessor",
      ],
      settings: { foreground: "inherit", fontStyle: "bold" },
    },
    {
      scope: ["source.java variable.language"],
      settings: { foreground: "inherit", fontStyle: "bold" },
    },
    {
      scope: ["source.java variable.other.definition", "source.java variable.other"],
      settings: { foreground: "var(--code-name)", fontStyle: "normal" },
    },
    {
      scope: [
        "source.java variable.other.property",
        "source.java variable.other.object.property",
        "source.java variable.other.constant.property",
      ],
      settings: { foreground: "var(--code-name-accent)", fontStyle: "normal" },
    },
    {
      scope: ["source.java meta.method-call.java entity.name.function.java"],
      settings: { foreground: "var(--code-name-accent)", fontStyle: "normal" },
    },
    {
      scope: ["source.java meta.function-call.java entity.name.function.java"],
      settings: { foreground: "var(--code-type)", fontStyle: "bold" },
    },
    {
      scope: ["source.shell constant.numeric"],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: ["source.shell keyword.operator.pattern.case.shell"],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: ["source.python constant.language.python"],
      settings: { foreground: "var(--code-heading)", fontStyle: "normal" },
    },
    {
      scope: ["source.python support.function.builtin.python"],
      settings: { foreground: "var(--code-function)", fontStyle: "bold" },
    },
    {
      scope: ["source.python meta.function-call.python meta.function-call.generic.python"],
      settings: { foreground: "var(--code-function)", fontStyle: "bold" },
    },
    {
      scope: ["source.python meta.function-call.python support.type.python"],
      settings: { foreground: "var(--code-function)", fontStyle: "bold" },
    },
    {
      scope: [
        "source.c meta.preprocessor.include string.quoted.other.lt-gt.include",
        "source.c meta.preprocessor.include punctuation.definition.string.begin.c",
        "source.c meta.preprocessor.include punctuation.definition.string.end.c",
      ],
      settings: { foreground: "inherit", fontStyle: "normal" },
    },
    {
      scope: ["source.c meta.function-call entity.name.function"],
      settings: { foreground: "var(--code-name)", fontStyle: "normal" },
    },
  ],
};
