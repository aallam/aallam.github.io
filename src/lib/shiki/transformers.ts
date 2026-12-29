import type { ShikiTransformer } from "shiki";

interface TokenLike {
  content: string;
  offset?: number;
  color?: string;
  fontStyle?: number;
}

const IDENTIFIER = /[A-Za-z_$][A-Za-z0-9_$]*/g;
const JAVA_LONG_HEX = /^(\s*0[xX][0-9a-fA-F]+)([lL])$/;
const JS_LANGUAGES = new Set(["js", "jsx", "ts", "tsx", "javascript", "typescript"]);
const PYTHON_LANGUAGES = new Set(["python", "py"]);
const SHELL_LANGUAGES = new Set(["sh", "bash", "shell", "shellscript", "zsh"]);
const SHELL_BUILTINS = new Set([
  "cd",
  "echo",
  "exit",
  "install",
  "mkdir",
  "mktemp",
  "rm",
  "set",
  "sudo",
  "true",
  ".",
]);
const FONT_STYLE_BOLD = 2;

function makeToken(
  token: TokenLike,
  content: string,
  offset: number,
  color: string,
  fontStyle: number,
): TokenLike {
  return { ...token, content, offset, color, fontStyle };
}

function splitIdentifiers(token: TokenLike, pattern: RegExp, color: string): TokenLike[] | null {
  if (
    token.color !== "inherit" ||
    (token.fontStyle ?? 0) !== 0 ||
    !/[A-Za-z_$]/.test(token.content)
  ) {
    return null;
  }

  const parts: TokenLike[] = [];
  let lastIndex = 0;

  for (const match of token.content.matchAll(pattern)) {
    const index = match.index ?? 0;
    const value = match[0];
    if (index > lastIndex) {
      parts.push({
        ...token,
        content: token.content.slice(lastIndex, index),
        offset: (token.offset ?? 0) + lastIndex,
      });
    }
    parts.push({
      ...token,
      content: value,
      offset: (token.offset ?? 0) + index,
      color,
    });
    lastIndex = index + value.length;
  }

  if (lastIndex < token.content.length) {
    parts.push({
      ...token,
      content: token.content.slice(lastIndex),
      offset: (token.offset ?? 0) + lastIndex,
    });
  }

  return parts.length > 0 ? parts : null;
}

function splitJavaToken(token: TokenLike): TokenLike[] | null {
  if (token.color === "var(--code-number)") {
    const match = JAVA_LONG_HEX.exec(token.content);
    if (match) {
      return [
        { ...token, content: match[1], offset: token.offset },
        makeToken(
          token,
          match[2],
          (token.offset ?? 0) + match[1].length,
          "var(--code-name-accent)",
          0,
        ),
      ];
    }
  }

  return splitIdentifiers(token, IDENTIFIER, "var(--code-name)");
}

function transformJavaLine(line: TokenLike[]): TokenLike[] {
  let hasCodeBefore = false;

  for (let index = 0; index < line.length; index += 1) {
    const token = line[index];
    const trimmed = token.content.trim();
    const isAtLineStart = !hasCodeBefore;

    if (
      token.color === "var(--code-function)" &&
      (token.fontStyle ?? 0) === FONT_STYLE_BOLD &&
      isAtLineStart &&
      line[index + 1]?.content.trimStart().startsWith("(")
    ) {
      token.color = "var(--code-type)";
    }

    if (
      token.color === "var(--code-name)" &&
      /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(trimmed) &&
      line[index + 1]?.content.trim() === "." &&
      line[index + 2]?.content.trim() === "class"
    ) {
      token.color = "var(--code-type)";
      token.fontStyle = FONT_STYLE_BOLD;
    }

    if (trimmed.length > 0) {
      hasCodeBefore = true;
    }
  }

  return line;
}

function transformJava(tokens: TokenLike[][]): TokenLike[][] {
  return tokens.map((line) =>
    transformJavaLine(line.flatMap((token) => splitJavaToken(token) ?? [token])),
  );
}

function transformJs(tokens: TokenLike[][]): TokenLike[][] {
  let previousMeaningful = "";

  for (const line of tokens) {
    for (const token of line) {
      const trimmed = token.content.trim();
      if (
        token.color === "var(--code-function)" &&
        previousMeaningful === "new" &&
        /^[A-Z]/.test(trimmed)
      ) {
        token.color = "var(--code-type)";
      }

      if (trimmed.length > 0) {
        previousMeaningful = trimmed;
      }
    }
  }

  return tokens;
}

function transformPython(tokens: TokenLike[][]): TokenLike[][] {
  return tokens.map((line) => {
    const isImportLine = line.some(
      (token) =>
        token.content.trim() === "import" &&
        token.color === "inherit" &&
        (token.fontStyle ?? 0) === FONT_STYLE_BOLD,
    );

    return line.flatMap((token) => {
      const trimmed = token.content.trim();
      if (token.color === "var(--code-function)" && (token.fontStyle ?? 0) === FONT_STYLE_BOLD) {
        if (trimmed === "print") {
          return [{ ...token, color: "inherit" }];
        }
        if (/^[A-Z][A-Z0-9_]*$/.test(trimmed)) {
          return [{ ...token, color: "var(--code-type)" }];
        }
        return [token];
      }

      const parts = splitIdentifiers(token, IDENTIFIER, "var(--code-name)") ?? [token];
      if (isImportLine) {
        return parts.map((part) =>
          part.color === "inherit" && (part.fontStyle ?? 0) === 0 && part.content.trim() === "."
            ? { ...part, color: "var(--code-name)" }
            : part,
        );
      }
      return parts;
    });
  });
}

function splitShellPlainToken(token: TokenLike): TokenLike[] | null {
  const segments = token.content.match(/&&|\|\||[|><=[\]]|\s+|[^\s|><=[\]]+/g);
  if (!segments || segments.length === 0) {
    return null;
  }

  const parts: TokenLike[] = [];
  let offset = token.offset ?? 0;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const next = segments[index + 1];
    let color = "inherit";
    let fontStyle = 0;

    if (/^\s+$/.test(segment)) {
      // Whitespace keeps the inherited style.
    } else if (["&&", "||", ">", "<", "=", "[", "]"].includes(segment)) {
      fontStyle = FONT_STYLE_BOLD;
    } else if (segment === "|") {
      // Single pipes in case patterns stay unstyled.
    } else if (SHELL_BUILTINS.has(segment)) {
      color = "var(--code-name-builtins)";
    } else if (next === "=") {
      color = "var(--code-name-accent)";
    }

    parts.push(makeToken(token, segment, offset, color, fontStyle));
    offset += segment.length;
  }

  return parts;
}

function normalizeShellPromptToken(token: TokenLike, index: number): TokenLike | null {
  if (
    index !== 0 ||
    token.color !== "inherit" ||
    (token.fontStyle ?? 0) !== 0 ||
    !/^\$\s*$/.test(token.content)
  ) {
    return null;
  }

  token.color = "var(--code-name-accent)";
  return token;
}

function normalizeShellOptionToken(token: TokenLike): TokenLike | null {
  const trimmed = token.content.trim();
  if (
    token.color === "var(--code-comment)" ||
    token.color?.startsWith("var(--code-string") ||
    !/^-[A-Za-z][\w-]*$/.test(trimmed)
  ) {
    return null;
  }

  token.color = "var(--code-tag)";
  token.fontStyle = 0;
  return token;
}

function splitShellCaseDefault(token: TokenLike): TokenLike[] | null {
  const trimmed = token.content.trim();
  if (trimmed !== "*)" || (token.fontStyle ?? 0) !== FONT_STYLE_BOLD) {
    return null;
  }

  const parts: TokenLike[] = [];
  const leading = token.content.slice(0, token.content.indexOf("*"));
  let offset = token.offset ?? 0;
  if (leading.length > 0) {
    parts.push(makeToken(token, leading, offset, "inherit", 0));
    offset += leading.length;
  }
  parts.push(
    makeToken(token, "*", offset, "inherit", FONT_STYLE_BOLD),
    makeToken(token, ")", offset + 1, "inherit", 0),
  );
  return parts;
}

function normalizeShellPipeToken(token: TokenLike): TokenLike | null {
  if (token.content.trim() !== "|" || token.color !== "inherit") {
    return null;
  }

  token.fontStyle = 0;
  return token;
}

function splitShellRedirect(token: TokenLike): TokenLike[] | null {
  const redirectIndex = token.content.indexOf(">&");
  if (
    redirectIndex < 0 ||
    token.color !== "inherit" ||
    (token.fontStyle ?? 0) !== FONT_STYLE_BOLD
  ) {
    return null;
  }

  const splitIndex = redirectIndex + 1;
  const left = token.content.slice(0, splitIndex);
  const right = token.content.slice(splitIndex);
  const offset = token.offset ?? 0;
  return [
    makeToken(token, left, offset, "inherit", FONT_STYLE_BOLD),
    makeToken(token, right, offset + left.length, "inherit", 0),
  ];
}

type ShellTokenTransform = (token: TokenLike, index: number) => TokenLike[] | null;

const SHELL_TOKEN_TRANSFORMS: readonly ShellTokenTransform[] = [
  (token, index) => {
    const promptToken = normalizeShellPromptToken(token, index);
    return promptToken ? [promptToken] : null;
  },
  (token) => {
    const optionToken = normalizeShellOptionToken(token);
    return optionToken ? [optionToken] : null;
  },
  (token) => splitShellCaseDefault(token),
  (token) => {
    const pipeToken = normalizeShellPipeToken(token);
    return pipeToken ? [pipeToken] : null;
  },
  (token) => splitShellRedirect(token),
  (token) =>
    token.color === "inherit" && (token.fontStyle ?? 0) === 0 ? splitShellPlainToken(token) : null,
];

function transformShellToken(token: TokenLike, index: number): TokenLike[] {
  for (const transform of SHELL_TOKEN_TRANSFORMS) {
    const transformed = transform(token, index);
    if (transformed) {
      return transformed;
    }
  }

  return [token];
}

function transformShellLine(line: TokenLike[]): TokenLike[] {
  return line.flatMap((token, index) => transformShellToken({ ...token }, index));
}

function transformShell(tokens: TokenLike[][]): TokenLike[][] {
  return tokens.map(transformShellLine);
}

/**
 * Apply token-level adjustments that keep Shiki output aligned with the site's syntax palette.
 *
 * It handles variable and function coloring, class literals, and shell highlighting without
 * changing the source text or markup.
 */
export const siteSyntaxTransformer: ShikiTransformer = {
  name: "site-syntax",
  tokens(tokens) {
    const lang = this.options.lang ?? "";
    if (lang === "java") {
      return transformJava(tokens as TokenLike[][]) as typeof tokens;
    }
    if (JS_LANGUAGES.has(lang)) {
      return transformJs(tokens as TokenLike[][]) as typeof tokens;
    }
    if (PYTHON_LANGUAGES.has(lang)) {
      return transformPython(tokens as TokenLike[][]) as typeof tokens;
    }
    if (SHELL_LANGUAGES.has(lang)) {
      return transformShell(tokens as TokenLike[][]) as typeof tokens;
    }
    return tokens;
  },
};
