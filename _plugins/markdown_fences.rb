# frozen_string_literal: true

module MarkdownFences
  OPENING_PATTERN = /\A {0,3}(`{3,}|~{3,})/

  # Return the fence character and length for an opening fence line, or nil.
  def self.opening(line)
    match = line.match(OPENING_PATTERN)
    return nil unless match

    marker = match[1]
    [marker[0], marker.length]
  end

  # Return true when a line closes a fence opened with the same character and length.
  def self.closing?(line, character, length)
    line.chomp.match?(/\A {0,3}#{Regexp.escape(character)}{#{length},}[ \t]*\z/)
  end

  # Replace fenced code blocks, including their fence lines, with blank lines.
  def self.strip_fenced_blocks(text)
    fence = nil
    lines = text.lines.map do |line|
      if fence
        fence = nil if closing?(line, *fence)
        "\n"
      elsif (opening = opening(line))
        fence = opening
        "\n"
      else
        line
      end
    end

    lines.join
  end
end
