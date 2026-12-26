# frozen_string_literal: true

require "minitest/autorun"
require "jekyll"
require_relative "../../_plugins/reading_time"

class ReadingTimeTest < Minitest::Test
  def prose(words)
    Array.new(words) { "word" }.join(" ")
  end

  def test_rounds_to_reading_minutes_with_a_one_minute_floor
    assert_equal 1, Jekyll::ReadingTime.minutes(prose(179))
    assert_equal 1, Jekyll::ReadingTime.minutes(prose(359))
    assert_equal 2, Jekyll::ReadingTime.minutes(prose(360))
    assert_equal 3, Jekyll::ReadingTime.minutes(prose(540))
  end

  def test_ignores_markup_code_diagrams_and_liquid_markup
    content = <<~MARKDOWN
      #{prose(358)}

      ```ruby
      puts "not prose"
      ```

      ~~~text
      also not prose
      ~~~

      `inline code` [label](https://example.com) ![diagram](image.png)
      {% include diagrams/example.svg %}
      <svg><text>diagram</text></svg>
      <script>ignore()</script>
      <style>.ignore { color: red; }</style>
    MARKDOWN

    assert_equal 1, Jekyll::ReadingTime.minutes(content)
    assert_equal 2, Jekyll::ReadingTime.minutes("#{prose(359)} label")
  end

  def test_markdown_and_rendered_html_count_the_same_words
    markdown = "#{prose(360)}\n\n[label](https://example.com) ![image](image.png)\n\n`code`\n"
    html = "<h1>#{prose(360)}</h1><p><a href=\"https://example.com\">label</a> <img src=\"image.png\"></p><pre>code</pre>"

    assert_equal 2, Jekyll::ReadingTime.minutes(markdown)
    assert_equal 2, Jekyll::ReadingTime.minutes(html)
  end

  def test_reading_time_filter_delegates_to_the_module
    filter = Object.new.extend(Jekyll::ReadingTimeFilter)

    assert_equal 1, filter.reading_time(prose(10))
    assert_equal 2, filter.reading_time(prose(360))
  end
end
