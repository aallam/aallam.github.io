# frozen_string_literal: true

require "fileutils"
require "open3"
require "uri"
require_relative "post_title_card"
require_relative "reading_time"

module Jekyll
  class GeneratedPostCardFile < StaticFile
    def initialize(site, base, dir, name, destination_dir)
      super(site, base, dir, name)
      @destination_dir = destination_dir
    end

    def url
      File.join("/", @destination_dir, @name)
    end
  end

  class AutoPostTitleCardsGenerator < Generator
    safe true
    priority :highest

    CACHE_DIR = ".jekyll-cache/auto-post-title-cards"
    DESTINATION_DIR = "assets/images/generated/posts"

    def generate(site)
      cache_dir = site.in_source_dir(CACHE_DIR)
      FileUtils.mkdir_p(cache_dir)
      site_label = site_url_label(site)
      rasterizer = nil

      site.posts.docs.each do |post|
        next if explicit_front_matter_image?(post.path)

        filename = "#{File.basename(post.path, File.extname(post.path))}.png"
        png_path = File.join(cache_dir, filename)
        svg_path = File.join(cache_dir, "#{File.basename(filename, ".png")}.svg")
        read_time_minutes = site.config["read-time"] ? Jekyll::ReadingTime.minutes(post.content.to_s) : nil
        svg = PostTitleCard.render(
          :title => post.data["title"].to_s,
          :description => post.data["description"].to_s,
          :date => post.date.to_time,
          :site_label => site_label,
          :read_time_minutes => read_time_minutes
        )

        svg_changed = !File.exist?(svg_path) || File.read(svg_path, encoding: "UTF-8") != svg
        File.write(svg_path, svg) if svg_changed

        if svg_changed || !File.exist?(png_path)
          rasterizer ||= find_rasterizer!
          generate_png(rasterizer, svg_path, png_path)
        end

        site.static_files << GeneratedPostCardFile.new(
          site,
          site.source,
          CACHE_DIR,
          filename,
          DESTINATION_DIR
        )
        post.data["image"] = "/#{DESTINATION_DIR}/#{filename}"
      end
    end

    private

    def explicit_front_matter_image?(post_path)
      front_matter = File.read(post_path, encoding: "UTF-8")[/\A---\s*\n(.*?)\n---\s*\n/m, 1]
      front_matter&.match?(/^\s*image\s*:/)
    end

    def find_rasterizer!
      executable = ENV.fetch("PATH", "").split(File::PATH_SEPARATOR).find do |dir|
        File.executable?(File.join(dir, "rsvg-convert"))
      end

      return File.join(executable, "rsvg-convert") if executable

      raise Errors::FatalException, "rsvg-convert is required to generate default post social cards"
    end

    def generate_png(rasterizer, svg_path, png_path)
      _stdout, stderr, status = Open3.capture3(
        rasterizer,
        svg_path,
        "-w", PostTitleCard::CARD_WIDTH.to_s,
        "-h", PostTitleCard::CARD_HEIGHT.to_s,
        "-o", png_path
      )

      return if status.success?

      raise Errors::FatalException, "failed to generate social card for #{svg_path}: #{stderr}"
    end

    def site_url_label(site)
      url = site.config["url"].to_s
      URI(url).host || url
    rescue URI::InvalidURIError
      url.sub(%r!\Ahttps?://!, "")
    end
  end
end
