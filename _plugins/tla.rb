# frozen_string_literal: true

require 'rouge'

module Rouge
  module Lexers
    # TLA+ specifications and the directives in accompanying TLC config files.
    class TLA < RegexLexer
      title 'TLA+'
      tag 'tla'
      aliases 'tla+', 'tlaplus'
      filenames '*.tla'

      state :root do
        rule /\s+/, Text
        rule /\\\*.*/, Comment::Single
        rule /\(\*/, Comment::Multiline, :comment
        rule /"(?:\\.|[^"\\\n])*"/, Str
        rule /\b(?:MODULE|EXTENDS|CONSTANTS?|VARIABLES?|ASSUME|THEOREM|INSTANCE|LOCAL|RECURSIVE)\b/, Keyword::Declaration
        rule /\b(?:INIT|NEXT|SPECIFICATION|INVARIANTS?|PROPERT(?:Y|IES)|CHECK_DEADLOCK|CONSTRAINTS?)\b/, Keyword
        rule /\b(?:IF|THEN|ELSE|CASE|OTHER|LET|IN|EXCEPT|UNCHANGED|CHOOSE|DOMAIN|SUBSET|UNION|ENABLED)\b/, Keyword
        rule /\b(?:TRUE|FALSE)\b/, Keyword::Constant
        rule /\b(?:BOOLEAN|STRING|Nat|Int|Real)\b/, Keyword::Type
        rule /[A-Za-z_]\w*(?=\s*(?:\([^()\n]*\)\s*)?==)/, Name::Function
        rule /[A-Z]\w*/, Name::Constant
        rule /[a-z_]\w*/, Name
        rule /\d+/, Num::Integer
        rule %r{\\[A-Za-z]+|/\\|\\/|[-+*/=<>~#'!@^|:.]+}, Operator
        rule /./, Punctuation
      end

      state :comment do
        rule /\(\*/, Comment::Multiline, :push
        rule /\*\)/, Comment::Multiline, :pop!
        rule /[^(*]+|./, Comment::Multiline
      end
    end
  end
end
