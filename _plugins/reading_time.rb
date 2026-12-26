# frozen_string_literal: true

require "jekyll"
require_relative "markdown_fences"

module Jekyll
  module ReadingTime
    WORDS_PER_MINUTE = 180
    WORD_PATTERN = /\b[\p{L}\p{N}_'-]+\b/u
    NON_PROSE_BLOCK_PATTERN = %r{<(script|style|pre|code|svg)\b[^>]*>.*?</\1>}im
    COMMENT_PATTERN = /<!--.*?-->/m
    INLINE_CODE_PATTERN = /(`+)(.*?)\1/m
    LIQUID_TAG_PATTERN = /\{%.*?%\}/m
    LIQUID_OUTPUT_PATTERN = /\{\{.*?\}\}/m
    MARKDOWN_IMAGE_PATTERN = /!\[[^\]]*\]\([^)]+\)/
    MARKDOWN_LINK_PATTERN = /\[([^\]]+)\]\([^)]+\)/
    HTML_TAG_PATTERN = /<[^>]+>/

    # Estimate reading time from Markdown or rendered HTML.
    # Code, diagrams, Liquid markup, and HTML tags do not count as prose.
    def self.minutes(content)
      words = word_count(content)
      [words / WORDS_PER_MINUTE, 1].max
    end

    def self.word_count(content)
      text = content.to_s.gsub("\r\n", "\n").gsub("\r", "\n")
      text = MarkdownFences.strip_fenced_blocks(text)
      text = text.gsub(INLINE_CODE_PATTERN, " ")
      text = text.gsub(NON_PROSE_BLOCK_PATTERN, " ")
      text = text.gsub(COMMENT_PATTERN, " ")
      text = text.gsub(LIQUID_TAG_PATTERN, " ")
      text = text.gsub(LIQUID_OUTPUT_PATTERN, " ")
      text = text.gsub(MARKDOWN_IMAGE_PATTERN, " ")
      text = text.gsub(MARKDOWN_LINK_PATTERN, '\1')
      text = text.gsub(HTML_TAG_PATTERN, " ")
      text.scan(WORD_PATTERN).count
    end
  end

  module ReadingTimeFilter
    # Liquid filter used by templates when reading_time_minutes is unavailable.
    def reading_time(content)
      Jekyll::ReadingTime.minutes(content)
    end
  end

  class ReadingTimeGenerator < Generator
    safe true
    priority :highest

    def generate(site)
      (site.posts.docs + site.pages).each do |item|
        next unless item.respond_to?(:content) && item.respond_to?(:data)

        item.data["reading_time_minutes"] = ReadingTime.minutes(item.content.to_s)
      end
    end
  end
end

Liquid::Template.register_filter(Jekyll::ReadingTimeFilter)
