# frozen_string_literal: true

require "minitest/autorun"
require "jekyll"
require_relative "../../_plugins/markdown_alerts"

class MarkdownAlertsTest < Minitest::Test
  def test_alert_inside_four_backtick_fence_stays_literal
    content = <<~MARKDOWN
      ````md
      ```
      > [!NOTE]
      > example
      ```
      ````
    MARKDOWN

    assert_equal content, Jekyll::MarkdownAlerts.transform(content)
  end

  def test_other_fence_characters_and_shorter_closers_do_not_close_a_fence
    content = <<~'MARKDOWN'
      ```text
      ~~~
      > [!TIP]
      > still code
      ```
      ````text
      ```
      > [!WARNING]
      > still code
      ````
    MARKDOWN

    assert_equal content, Jekyll::MarkdownAlerts.transform(content)
  end

  def test_alert_after_matching_closing_fence_is_transformed
    content = <<~MARKDOWN
      ````md
      > [!NOTE]
      > inside code
      ````

      > [!TIP]
      > real body
    MARKDOWN
    result = Jekyll::MarkdownAlerts.transform(content)

    assert_includes result, "> [!NOTE]\n> inside code"
    assert_includes result, "octicon-light-bulb"
    assert_includes result, "> real body"
    assert_includes result, "{: .markdown-alert .markdown-alert-tip}"
  end

  def test_alert_replaces_marker_and_keeps_quoted_body
    result = Jekyll::MarkdownAlerts.transform("> [!IMPORTANT]\n> First line\n> Second line\n")

    assert_includes result, "markdown-alert-title"
    assert_includes result, "> First line\n> Second line"
    assert_includes result, "{: .markdown-alert .markdown-alert-important}"
    refute_includes result, "[!IMPORTANT]"
  end

  def test_each_alert_type_has_its_expected_icon_and_class
    expected_icons = {
      "NOTE" => "info",
      "TIP" => "light-bulb",
      "IMPORTANT" => "report",
      "WARNING" => "alert",
      "CAUTION" => "stop",
    }

    expected_icons.each do |type, icon|
      markup = Jekyll::MarkdownAlerts.title_markup(type)
      result = Jekyll::MarkdownAlerts.transform("> [!#{type}]\n> Body\n")

      assert_includes markup, "octicon-#{icon}"
      assert_includes markup, type.capitalize
      assert_includes result, ".markdown-alert-#{type.downcase}"
    end
  end
end
