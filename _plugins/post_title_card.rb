# frozen_string_literal: true

require "cgi"

module PostTitleCard
  CARD_WIDTH = 1200
  CARD_HEIGHT = 630
  BRAND_LABEL = "MOUAAD AALLAM"
  SERIF_FONT_FAMILY = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif"
  SANS_FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  TITLE_COLOR = "#111111"
  META_COLOR = "#8E8E8E"
  SUBTITLE_COLOR = "#5A5A5A"
  HAIRLINE_COLOR = "#E6E3DC"
  META_X = 100
  META_Y = 112
  ORNAMENT_Y = 144
  FOOTER_LINE_Y = 560
  FOOTER_Y = 594
  SUBTITLE_FONT_SIZE = 21
  SUBTITLE_LINE_HEIGHT = 32
  SUBTITLE_MAX_LINES = 2
  SUBTITLE_MAX_CHARS = 60
  TITLE_LAYOUTS = [
    { :max_lines => 1, :max_chars => 13, :font_size => 112, :line_height => 112, :first_line_y => 340, :subtitle_gap => 108 },
    { :max_lines => 2, :max_chars => 16, :font_size => 98, :line_height => 96, :first_line_y => 300, :subtitle_gap => 74 },
    { :max_lines => 3, :max_chars => 18, :font_size => 80, :line_height => 78, :first_line_y => 250, :subtitle_gap => 58 },
  ].freeze
  MONTH_NAMES = %w[
    JANUARY FEBRUARY MARCH APRIL MAY JUNE
    JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER
  ].freeze

  # Render the complete social card SVG for one post.
  def self.render(title:, description:, date:, site_label:, read_time_minutes: nil)
    title_lines, layout = wrapped_title_lines(title.to_s)
    title_markup = title_lines.each_with_index.map do |line, index|
      y = layout[:first_line_y] + (index * layout[:line_height])
      %(<text x="100" y="#{y}" font-family="#{SERIF_FONT_FAMILY}" font-size="#{layout[:font_size]}" font-weight="500" fill="#{TITLE_COLOR}" letter-spacing="-0.028em">#{escape(line)}</text>)
    end.join("\n      ")
    subtitle_markup = subtitle_block(description.to_s, layout, title_lines.length)
    read_time_markup = read_time_block(read_time_minutes)
    accessibility_description = [title, description].map { |value| value.to_s.strip }.reject(&:empty?).join(". ")

    <<~SVG
      <svg xmlns="http://www.w3.org/2000/svg" width="#{CARD_WIDTH}" height="#{CARD_HEIGHT}" viewBox="0 0 #{CARD_WIDTH} #{CARD_HEIGHT}" role="img" aria-labelledby="title desc">
        <title id="title">#{escape(title)}</title>
        <desc id="desc">#{escape(accessibility_description)}</desc>
        <rect width="#{CARD_WIDTH}" height="#{CARD_HEIGHT}" fill="#FFFFFF" />
        <text x="#{META_X}" y="#{META_Y}" font-family="#{SANS_FONT_FAMILY}" font-size="12" fill="#{META_COLOR}" letter-spacing="0.28em" font-weight="500">
          #{escape(meta_label(date))}
        </text>
        <rect x="#{META_X}" y="#{ORNAMENT_Y}" width="28" height="2" fill="#{TITLE_COLOR}" />
        #{title_markup}
        #{subtitle_markup}
        <line x1="#{META_X}" y1="#{FOOTER_LINE_Y}" x2="1100" y2="#{FOOTER_LINE_Y}" stroke="#{HAIRLINE_COLOR}" stroke-width="1" />
        <text x="#{META_X}" y="#{FOOTER_Y}" font-family="#{SANS_FONT_FAMILY}" font-size="15" fill="#{TITLE_COLOR}" font-weight="500">
          #{escape(site_label)}
        </text>
        #{read_time_markup}
      </svg>
    SVG
  end

  def self.wrapped_title_lines(title)
    normalized = title.gsub(/\s+/, " ").strip
    TITLE_LAYOUTS.each do |layout|
      lines = wrap_words(normalized, layout[:max_lines], layout[:max_chars])
      return [lines, layout] if lines
    end

    [
      wrap_words(normalized, 3, 18, :truncate => true),
      { :font_size => 76, :line_height => 74, :first_line_y => 252, :subtitle_gap => 54 }
    ]
  end
  private_class_method :wrapped_title_lines

  def self.subtitle_block(description, layout, title_line_count)
    normalized = description.gsub(/\s+/, " ").strip
    return "" if normalized.empty? || title_line_count > 2

    lines = wrap_words(normalized, SUBTITLE_MAX_LINES, SUBTITLE_MAX_CHARS, :truncate => true)
    start_y = layout[:first_line_y] + ((title_line_count - 1) * layout[:line_height]) + layout[:subtitle_gap]

    lines.each_with_index.map do |line, index|
      y = start_y + (index * SUBTITLE_LINE_HEIGHT)
      %(<text x="100" y="#{y}" font-family="#{SANS_FONT_FAMILY}" font-size="#{SUBTITLE_FONT_SIZE}" fill="#{SUBTITLE_COLOR}" font-weight="400">#{escape(line)}</text>)
    end.join("\n      ")
  end
  private_class_method :subtitle_block

  def self.meta_label(date)
    "#{BRAND_LABEL} · #{date_label(date)}"
  end
  private_class_method :meta_label

  def self.date_label(date)
    "#{MONTH_NAMES[date.month - 1]} #{date.year}"
  end
  private_class_method :date_label

  def self.read_time_block(minutes)
    return "" if minutes.nil?

    <<~SVG.chomp
      <text x="1100" y="#{FOOTER_Y}" font-family="#{SANS_FONT_FAMILY}" font-size="14" fill="#{META_COLOR}" font-weight="400" text-anchor="end">
        #{escape("#{minutes} min read")}
      </text>
    SVG
  end
  private_class_method :read_time_block

  def self.wrap_words(text, max_lines, max_chars, truncate: false)
    words = text.split(" ")
    return [] if words.empty?
    return nil unless truncate || words.all? { |word| word.length <= max_chars }

    lines = []
    current = +""

    words.each do |word|
      display_word = truncate ? ellipsize(word, max_chars) : word
      candidate = current.empty? ? display_word : "#{current} #{display_word}"

      if candidate.length <= max_chars
        current = candidate
      else
        lines << current unless current.empty?
        current = display_word
      end
    end

    lines << current unless current.empty?
    return lines if lines.length <= max_lines
    return nil unless truncate

    overflow = lines[max_lines - 1..].join(" ")
    lines = lines.first(max_lines)
    lines[-1] = ellipsize(overflow, max_chars)
    lines
  end
  private_class_method :wrap_words

  def self.ellipsize(text, max_chars)
    return text if text.length <= max_chars
    return text[0, max_chars] if max_chars <= 1

    "#{text[0, max_chars - 1].rstrip}…"
  end
  private_class_method :ellipsize

  def self.escape(text)
    CGI.escapeHTML(text.to_s)
  end
  private_class_method :escape
end
