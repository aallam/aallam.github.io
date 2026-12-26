# frozen_string_literal: true

require "minitest/autorun"
require_relative "../../_plugins/markdown_fences"

class MarkdownFencesTest < Minitest::Test
  def test_recognizes_backtick_and_tilde_opening_fences
    assert_equal ["`", 3], MarkdownFences.opening("```ruby\n")
    assert_equal ["`", 4], MarkdownFences.opening("  ````\n")
    assert_equal ["~", 3], MarkdownFences.opening("~~~\n")
    assert_nil MarkdownFences.opening("    ```")
  end

  def test_closes_only_with_same_character_and_at_least_the_opening_length
    assert MarkdownFences.closing?("````\n", "`", 3)
    assert MarkdownFences.closing?("~~~~\n", "~", 4)
    refute MarkdownFences.closing?("```\n", "`", 4)
    refute MarkdownFences.closing?("~~~\n", "`", 3)
    refute MarkdownFences.closing?("```ruby\n", "`", 3)
  end

  def test_strip_fenced_blocks_removes_fence_lines_and_content
    content = "before\n\n````md\n```\n> [!NOTE]\nalert\n```\n````\n\nafter\n"

    assert_equal "before\n\n\n\n\n\n\n\n\nafter\n", MarkdownFences.strip_fenced_blocks(content)
  end
end
