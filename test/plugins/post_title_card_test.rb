# frozen_string_literal: true

require "cgi"
require "minitest/autorun"
require_relative "../../_plugins/post_title_card"

class PostTitleCardTest < Minitest::Test
  DATE = Time.utc(2026, 12, 20)

  def render_card(**overrides)
    PostTitleCard.render(
      **{
        :title => "A & B",
        :description => "Description <detail>",
        :date => DATE,
        :site_label => "aallam.com",
        :read_time_minutes => 5,
      }.merge(overrides)
    )
  end

  def title_lines(svg)
    svg.scan(/<text[^>]*font-family="'Iowan Old Style'[^"]*"[^>]*>(.*?)<\/text>/m)
      .flatten
      .map { |line| CGI.unescapeHTML(line) }
  end

  def subtitle_lines(svg)
    svg.scan(/<text[^>]*font-size="21"[^>]*>(.*?)<\/text>/m)
      .flatten
      .map { |line| CGI.unescapeHTML(line) }
  end

  def test_renders_escaped_title_description_meta_and_read_time
    svg = render_card

    assert_includes svg, "<title id=\"title\">A &amp; B</title>"
    assert_includes svg, "A &amp; B. Description &lt;detail&gt;"
    assert_includes svg, "MOUAAD AALLAM · DECEMBER 2026"
    assert_includes svg, "aallam.com"
    assert_includes svg, "5 min read"
  end

  def test_long_unbroken_title_is_truncated_within_the_card_budget
    svg = render_card(
      :title => "Supercalifragilisticexpialidocious",
      :description => "",
      :read_time_minutes => nil
    )
    lines = title_lines(svg)

    refute_empty lines
    assert lines.all? { |line| line.length <= 18 }, "expected every title line to fit: #{lines.inspect}"
    assert lines.any? { |line| line.end_with?("…") }
    refute lines.any? { |line| line.length == 34 }
    refute_includes svg, "min read"
  end

  def test_three_line_fallback_omits_subtitle
    svg = render_card(
      :title => "alpha beta gamma delta epsilon zeta eta theta iota kappa",
      :description => "SECRET_SUBTITLE"
    )

    assert_equal 3, title_lines(svg).length
    assert_empty subtitle_lines(svg)
  end

  def test_long_subtitle_is_truncated_to_two_lines
    svg = render_card(
      :title => "Short Title",
      :description => Array.new(30, "description").join(" ")
    )
    lines = subtitle_lines(svg)

    assert_operator lines.length, :<=, 2
    assert lines.all? { |line| line.length <= 60 }, "expected every subtitle line to fit: #{lines.inspect}"
  end
end
